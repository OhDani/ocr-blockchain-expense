/**
 * expense.routes.js — Upload hóa đơn, OCR, Policy, approve/reject.
 * 
 * Core flow: Upload ảnh → AI OCR đọc → Policy Engine đối chiếu → Lưu DB
 * 
 * Schema mới: Expense + Image + OcrResult + PolicyCheck + FraudAnalysis + BlockchainTx + ExpenseReview
 */

import { Router } from 'express';
import multer from 'multer';
import { PrismaClient } from '@prisma/client';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { createNotification } from './notification.routes.js';
import { extractInvoice } from '../services/ocr/ocrService.js';
import { parseOcrResult } from '../services/ocr/ocrParser.js';
import { evaluatePolicy } from '../services/policy/policyEngine.js';
import { analyzeFraud } from '../services/policy/fraudEngine.js';
import { hashBuffer } from '../utils/hash.js';
import { normalizeCategory } from '../utils/categoryHelper.js';
import { classifyRisk, normalizeFraudFlags } from '../utils/riskHelper.js';
import {
    submitExpenseOnChain,
    validateExpenseOnChain,
    getTransactionOnChainProof,
    isBlockchainReady,
} from '../services/blockchain/blockchainService.js';

const router = Router();
const prisma = new PrismaClient();

async function canAccessExpense(expense, reqUser) {
    if (!expense || !reqUser) return false;
    if (expense.userId === reqUser.id || reqUser.role === 'ADMIN') return true;
    if (reqUser.role === 'MANAGER') {
        const [manager, owner] = await Promise.all([
            prisma.user.findUnique({ where: { id: reqUser.id }, select: { departmentId: true } }),
            prisma.user.findUnique({ where: { id: expense.userId }, select: { departmentId: true } }),
        ]);
        return Boolean(manager?.departmentId && manager.departmentId === owner?.departmentId);
    }
    return false;
}

async function executeExpenseOnChain(amount, invoiceHash, employeeWallet) {
    const bcAmount = Math.floor(amount);
    const submitResult = await submitExpenseOnChain(bcAmount, invoiceHash, employeeWallet);
    let txHash = submitResult.txHash;
    let gasUsed = submitResult.gasUsed;
    let blockNumber = submitResult.blockNumber ?? null;

    if (submitResult.expenseId !== null) {
        const validateResult = await validateExpenseOnChain(submitResult.expenseId, true);
        txHash = validateResult.txHash || submitResult.txHash;
        gasUsed = validateResult.gasUsed || submitResult.gasUsed;
        blockNumber = validateResult.blockNumber ?? blockNumber;
    }

    return {
        txHash,
        submitTxHash: submitResult.txHash || null,
        blockNumber,
        expenseId: submitResult.expenseId,
        gasUsed,
    };
}

function attachRiskAssessment(expense) {
    if (!expense) return expense;
    const normalizedExpense = expense.fraudAnalysis?.fraudFlags
        ? {
            ...expense,
            fraudAnalysis: {
                ...expense.fraudAnalysis,
                fraudFlags: normalizeFraudFlags(expense.fraudAnalysis.fraudFlags),
            },
        }
        : expense;
    return {
        ...normalizedExpense,
        riskAssessment: classifyRisk(normalizedExpense.fraudAnalysis?.fraudScore ?? 0),
    };
}

// ──────── Multer config (memory storage — lưu vào DB thay vì disk) ────────
const upload = multer({
    storage: multer.memoryStorage(), // Lưu buffer trong RAM, sau đó chuyển base64 vào DB
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Chỉ hỗ trợ ảnh JPG, PNG, WEBP'));
        }
    },
});

// Tất cả route cần đăng nhập
router.use(authenticate);

/**
 * POST /api/expenses/upload — Upload ảnh hóa đơn → OCR → Policy → Lưu DB
 * Body (multipart/form-data): invoice (file), tripId (optional)
 */
router.post('/upload', upload.single('invoice'), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'Thiếu file ảnh hóa đơn' });
        }

        const { tripId, userNote } = req.body;

        // Bắt buộc phải chọn chuyến công tác
        if (!tripId) {
            return res.status(400).json({ success: false, error: 'Vui lòng chọn chuyến công tác' });
        }

        // Lấy thông tin user + trip
        const user = await prisma.user.findUnique({ where: { id: req.user.id } });
        let trip = null;
        let expenseUserId = req.user.id;
        let targetUser = user;

        if (tripId) {
            trip = await prisma.trip.findUnique({
                where: { id: tripId },
                include: { user: true },
            });

            const isOwner = trip && trip.userId === req.user.id;
            const isManagerOfDept = trip && req.user.role === 'MANAGER' && trip.user?.departmentId === user?.departmentId;
            const isAdmin = req.user.role === 'ADMIN';

            if (!trip || (!isOwner && !isManagerOfDept && !isAdmin)) {
                return res.status(404).json({ success: false, error: 'Không tìm thấy chuyến công tác hoặc không có quyền truy cập' });
            }

            // Gán chi phí đúng cho chủ sở hữu chuyến công tác
            expenseUserId = trip.userId;
            targetUser = trip.user || user;

            // Auto chuyển trạng thái: PLANNED → ONGOING khi có chi phí mới
            if (trip.status === 'PLANNED') {
                await prisma.trip.update({
                    where: { id: tripId },
                    data: { status: 'ONGOING' },
                });
                console.log(`📌 Trip ${trip.destination}: PLANNED → ONGOING (auto)`);
            }
        }

        // ① Lưu ảnh vào bảng Image (Base64)
        const base64Data = req.file.buffer.toString('base64');
        const image = await prisma.image.create({
            data: {
                fileName: req.file.originalname,
                mimeType: req.file.mimetype,
                size: req.file.size,
                data: base64Data,
            },
        });

        // ② AI OCR — Đọc hóa đơn
        console.log(`📸 OCR processing: ${req.file.originalname}`);
        const { rawText, processingTime } = await extractInvoice(req.file.buffer, req.file.mimetype);

        // ③ Parse OCR result → structured JSON
        const parseResult = parseOcrResult(rawText);
        if (!parseResult.success) {
            return res.status(422).json({
                success: false,
                error: 'Không thể đọc hóa đơn',
                details: parseResult.errors,
            });
        }

        // ④ Tạo invoice hash (SHA-256)
        const invoiceHash = hashBuffer(req.file.buffer);

        // ⑤ AI Fraud Detection — Phân tích rủi ro & Check trùng lặp đa tầng
        const fraudResult = await analyzeFraud({
            ocrData: parseResult.data,
            trip: trip,
            invoiceHash,
        });

        // ⑥ Policy Engine — Đối chiếu ngân sách & chính sách
        const policyResult = await evaluatePolicy({
            ocrData: parseResult.data,
            employeeRole: targetUser.role,
            approvedBudget: trip?.budget,
            userId: expenseUserId,
            tripId: tripId || null,
            duplicateInfo: fraudResult.duplicateInfo,
        });

        // ⑦ Xác định status dựa trên policy & fraud
        let status = 'PENDING';
        if (policyResult.status === 'VALID' && fraudResult.fraudScore === 0) {
            status = 'APPROVED';
        }

        // ⑧ Tạo Expense + các bảng con trong 1 transaction
        const amount = parseResult.data.grand_total ?? parseResult.data.total ?? 0;

        const expense = await prisma.expense.create({
            data: {
                userId: expenseUserId,
                tripId: tripId || null,
                amount,
                invoiceType: normalizeCategory(parseResult.data.invoice_type).code,
                invoiceHash,
                status,
                userNote: userNote || null,
                imageId: image.id,
                // Tạo các bảng con
                ocrResult: {
                    create: {
                        rawText,
                        parsedData: parseResult.data,
                        processingTime,
                        warnings: parseResult.warnings,
                    },
                },
                policyCheck: {
                    create: {
                        status: policyResult.status,
                        checks: policyResult.checks,
                        details: policyResult.details,
                        message: policyResult.message,
                    },
                },
                fraudAnalysis: {
                    create: {
                        fraudScore: fraudResult.fraudScore,
                        fraudFlags: fraudResult.fraudFlags,
                    },
                },
            },
            include: {
                image: true,
                ocrResult: true,
                policyCheck: true,
                fraudAnalysis: true,
            },
        });

        // ⑨ Nếu approved + blockchain ready + đã có ví Web3 → ghi on-chain + auto hoàn ứng
        let blockchainResult = null;
        let blockchainError = null;
        if (status === 'APPROVED' && isBlockchainReady()) {
            if (!targetUser.walletAddress) {
                console.log(`ℹ️ Nhân viên ${targetUser.name} chưa liên kết ví Web3. Đơn giữ trạng thái APPROVED, chờ liên kết ví để giải ngân on-chain.`);
            } else {
                try {
                    console.log(`🔗 Blockchain: submitting ${Math.floor(amount)}đ | employee: ${targetUser.walletAddress}`);
                    blockchainResult = await executeExpenseOnChain(amount, invoiceHash, targetUser.walletAddress);

                    // Lưu BlockchainTx + cập nhật status REIMBURSED
                    await prisma.$transaction([
                        prisma.blockchainTx.create({
                            data: {
                                expenseId: expense.id,
                                txHash: blockchainResult.txHash,
                                submitTxHash: blockchainResult.submitTxHash,
                                blockNumber: blockchainResult.blockNumber,
                                blockchainId: blockchainResult.expenseId,
                                gasUsed: blockchainResult.gasUsed,
                                status: 'SUCCESS',
                            },
                        }),
                        prisma.expense.update({
                            where: { id: expense.id },
                            data: { status: 'REIMBURSED' },
                        }),
                    ]);

                    expense.status = 'REIMBURSED';
                    console.log(`✅ Blockchain: REIMBURSED | TX: ${blockchainResult.txHash} | Block: ${blockchainResult.blockNumber}`);
                } catch (err) {
                    console.error('❌ Lỗi ghi nhận lên Blockchain:', err.message);
                    blockchainError = err.message;
                    await prisma.blockchainTx.create({
                        data: {
                            expenseId: expense.id,
                            txHash: 'FAILED',
                            status: 'FAILED',
                            errorMessage: err.message,
                        },
                    }).catch(() => {});
                }
            }
        } else if (status === 'APPROVED' && !isBlockchainReady()) {
            console.log('⚠️ Blockchain not ready — expense APPROVED nhưng chưa hoàn ứng on-chain');
        }

        console.log(`✅ Expense created: ${expense.id} | ${amount.toLocaleString()}đ | ${expense.status}`);

        // Tạo thông báo thật theo trạng thái thực tế
        if (expense.status === 'PENDING') {
            const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } });
            for (const admin of admins) {
                createNotification({
                    userId: admin.id,
                    type: 'expense_pending',
                    title: 'Hóa đơn mới cần duyệt',
                    message: `${targetUser.name || 'Nhân viên'} có hóa đơn ${expense.invoiceType || ''} ${amount.toLocaleString('vi-VN')}đ cần kiểm duyệt.`,
                    expenseId: expense.id,
                }).catch(() => { });
            }
        } else if (expense.status === 'REIMBURSED') {
            createNotification({
                userId: expenseUserId,
                type: 'expense_reimbursed',
                title: 'Tự động hoàn ứng thành công',
                message: `Hóa đơn ${amount.toLocaleString('vi-VN')}đ hợp lệ đã được giải ngân ${Math.floor(amount).toLocaleString('vi-VN')} vVND về ví của bạn.`,
                expenseId: expense.id,
            }).catch(() => { });
        }

        res.status(201).json({
            success: true,
            data: {
                expense: attachRiskAssessment(expense),
                ocr: {
                    data: parseResult.data,
                    warnings: parseResult.warnings,
                    processingTime,
                },
                policy: policyResult,
                blockchain: blockchainResult,
                blockchainError: blockchainError || null,
            },
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/expenses/manual — Nhập tay hóa đơn (không qua OCR)
 * Body (JSON): tripId, amount, invoiceType, storeName, taxId, invoiceDate, userNote
 */
router.post('/manual', async (req, res, next) => {
    try {
        const { tripId, amount, invoiceType, storeName, taxId, invoiceDate, userNote } = req.body;

        if (!tripId || !amount || !invoiceType) {
            return res.status(400).json({
                success: false,
                error: 'Thiếu thông tin: chuyến công tác, số tiền, loại hóa đơn',
            });
        }

        // Validate trip
        const trip = await prisma.trip.findUnique({
            where: { id: tripId },
            include: { user: true },
        });

        // Lấy thông tin user
        const user = await prisma.user.findUnique({ where: { id: req.user.id } });

        const isOwner = trip && trip.userId === req.user.id;
        const isManagerOfDept = trip && req.user.role === 'MANAGER' && trip.user?.departmentId === user?.departmentId;
        const isAdmin = req.user.role === 'ADMIN';

        if (!trip || (!isOwner && !isManagerOfDept && !isAdmin)) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy chuyến công tác hoặc không có quyền truy cập' });
        }

        const expenseUserId = trip.userId;
        const targetUser = trip.user || user;

        // Auto chuyển trạng thái trip
        if (trip.status === 'PLANNED') {
            await prisma.trip.update({
                where: { id: tripId },
                data: { status: 'ONGOING' },
            });
        }

        // Dữ liệu hóa đơn nhập tay
        const parsedData = {
            store_name: storeName || 'Nhập tay',
            tax_id: taxId || null,
            grand_total: parseFloat(amount),
            total: parseFloat(amount),
            invoice_type: invoiceType,
            date: invoiceDate || new Date().toISOString().slice(0, 10),
            items: [],
        };

        // Tạo invoice hash từ data
        const invoiceHash = hashBuffer(Buffer.from(JSON.stringify({
            tripId, amount, invoiceType, storeName, taxId, invoiceDate, userId: expenseUserId, ts: Date.now()
        })));

        // AI Fraud Detection & Check trùng lặp cho hóa đơn nhập tay
        const fraudResult = await analyzeFraud({
            ocrData: parsedData,
            trip: trip,
            invoiceHash,
        });

        if (!fraudResult.fraudFlags.includes('manual_entry')) {
            fraudResult.fraudFlags.push('manual_entry');
        }

        // Policy Engine
        const policyResult = await evaluatePolicy({
            ocrData: parsedData,
            employeeRole: targetUser.role,
            approvedBudget: trip?.budget,
            userId: expenseUserId,
            tripId,
            duplicateInfo: fraudResult.duplicateInfo,
        });

        let status = 'PENDING';
        if (policyResult.status === 'VALID' && fraudResult.fraudScore === 0) {
            status = 'APPROVED';
        }

        const expense = await prisma.expense.create({
            data: {
                userId: expenseUserId,
                tripId,
                amount: parseFloat(amount),
                invoiceType: normalizeCategory(invoiceType).code,
                invoiceHash,
                status,
                userNote: userNote || 'Nhập tay (không có ảnh hóa đơn)',
                ocrResult: {
                    create: {
                        rawText: `[Nhập tay] ${storeName || ''} - ${parseFloat(amount).toLocaleString('vi-VN')}đ`,
                        parsedData,
                        processingTime: 0,
                        warnings: ['manual_entry'],
                    },
                },
                policyCheck: {
                    create: {
                        status: policyResult.status,
                        checks: policyResult.checks,
                        details: policyResult.details,
                        message: policyResult.message,
                    },
                },
                fraudAnalysis: {
                    create: {
                        fraudScore: fraudResult.fraudScore,
                        fraudFlags: fraudResult.fraudFlags,
                    },
                },
            },
            include: {
                ocrResult: true,
                policyCheck: true,
                fraudAnalysis: true,
            },
        });

        // Blockchain nếu approved
        let blockchainResult = null;
        if (status === 'APPROVED' && isBlockchainReady() && targetUser.walletAddress) {
            try {
                blockchainResult = await executeExpenseOnChain(parseFloat(amount), invoiceHash, targetUser.walletAddress);
                await prisma.$transaction([
                    prisma.blockchainTx.create({
                        data: {
                            expenseId: expense.id,
                            txHash: blockchainResult.txHash,
                            submitTxHash: blockchainResult.submitTxHash,
                            blockNumber: blockchainResult.blockNumber,
                            blockchainId: blockchainResult.expenseId,
                            gasUsed: blockchainResult.gasUsed,
                            status: 'SUCCESS',
                        },
                    }),
                    prisma.expense.update({
                        where: { id: expense.id },
                        data: { status: 'REIMBURSED' },
                    }),
                ]);
                expense.status = 'REIMBURSED';
            } catch (bcErr) {
                console.error('[Manual] Blockchain error:', bcErr.message);
            }
        }

        // Thông báo thật theo trạng thái thực tế
        if (expense.status === 'PENDING') {
            const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } });
            for (const admin of admins) {
                createNotification({
                    userId: admin.id,
                    type: 'expense_pending',
                    title: 'Hóa đơn mới cần duyệt',
                    message: `${targetUser.name || 'Nhân viên'} có hóa đơn ${invoiceType} ${parseFloat(amount).toLocaleString('vi-VN')}đ cần kiểm duyệt.`,
                    expenseId: expense.id,
                }).catch(() => {});
            }
        } else if (expense.status === 'REIMBURSED') {
            createNotification({
                userId: expenseUserId,
                type: 'expense_reimbursed',
                title: 'Tự động hoàn ứng thành công',
                message: `Hóa đơn ${parseFloat(amount).toLocaleString('vi-VN')}đ hợp lệ đã được giải ngân ${Math.floor(parseFloat(amount)).toLocaleString('vi-VN')} vVND về ví của bạn.`,
                expenseId: expense.id,
            }).catch(() => {});
        }

        res.status(201).json({
            success: true,
            data: {
                expense: attachRiskAssessment(expense),
                policy: policyResult,
                blockchain: blockchainResult,
            },
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/expenses — Danh sách expenses của user
 */
router.get('/', async (req, res, next) => {
    try {
        const expenses = await prisma.expense.findMany({
            where: { userId: req.user.id },
            include: {
                trip: { select: { id: true, destination: true } },
                image: { select: { id: true, mimeType: true } },
                policyCheck: { select: { status: true, checks: true, details: true, message: true } },
                fraudAnalysis: { select: { fraudScore: true } },
                blockchainTx: {
                    select: {
                        txHash: true,
                        submitTxHash: true,
                        blockNumber: true,
                        batchNumber: true,
                        blockchainId: true,
                        gasUsed: true,
                        status: true,
                        createdAt: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        res.json({ success: true, data: expenses.map(attachRiskAssessment) });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/expenses/:id — Chi tiết expense (full sub-tables)
 */
router.get('/:id', async (req, res, next) => {
    try {
        const expense = await prisma.expense.findUnique({
            where: { id: req.params.id },
            include: {
                trip: true,
                user: {
                    select: { id: true, name: true, email: true, role: true, department: { select: { name: true } }, walletAddress: true },
                },
                image: true,
                ocrResult: true,
                policyCheck: true,
                fraudAnalysis: true,
                blockchainTx: true,
                reviews: { orderBy: { createdAt: 'desc' } },
            },
        });

        if (!expense) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy expense' });
        }

        if (!(await canAccessExpense(expense, req.user))) {
            return res.status(403).json({ success: false, error: 'Không có quyền xem' });
        }

        res.json({ success: true, data: attachRiskAssessment(expense) });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/expenses/:id/blockchain-verify — Đối soát trực tiếp giao dịch, Block L2 & trạng thái Batch L1 trên Blockchain
 */
router.get('/:id/blockchain-verify', async (req, res, next) => {
    try {
        const expense = await prisma.expense.findUnique({
            where: { id: req.params.id },
            include: {
                user: { select: { id: true, name: true, walletAddress: true } },
                blockchainTx: true,
            },
        });

        if (!expense) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy chi phí' });
        }
        if (!(await canAccessExpense(expense, req.user))) {
            return res.status(403).json({ success: false, error: 'Không có quyền kiểm tra giao dịch này' });
        }
        if (!expense.blockchainTx || !expense.blockchainTx.txHash || expense.blockchainTx.txHash === 'FAILED') {
            return res.json({
                success: true,
                data: {
                    verified: false,
                    reason: 'Chưa có giao dịch hợp lệ trên Blockchain cho khoản chi phí này.',
                },
            });
        }

        const proof = await getTransactionOnChainProof(expense.blockchainTx.txHash);
        if (!proof) {
            return res.json({
                success: true,
                data: {
                    verified: false,
                    txHash: expense.blockchainTx.txHash,
                    reason: 'Không truy vấn được biên lai từ mạng Linea Sepolia lúc này.',
                },
            });
        }

        // Bổ sung blockNumber thật vào DB cho các giao dịch cũ chưa lưu blockNumber
        if (proof.l2BlockNumber && expense.blockchainTx.blockNumber == null) {
            await prisma.blockchainTx.update({
                where: { id: expense.blockchainTx.id },
                data: { blockNumber: proof.l2BlockNumber },
            }).catch(() => {});
        }

        const walletAddr = expense.user?.walletAddress || null;
        res.json({
            success: true,
            data: {
                verified: proof.status === 'CONFIRMED',
                ...proof,
                submitTxHash: expense.blockchainTx.submitTxHash || null,
                submitTxUrl: expense.blockchainTx.submitTxHash
                    ? `https://sepolia.lineascan.build/tx/${expense.blockchainTx.submitTxHash}`
                    : null,
                blockchainId: expense.blockchainTx.blockchainId ?? null,
                recipientWallet: walletAddr,
                recipientTokenUrl: walletAddr ? `https://sepolia.lineascan.build/address/${walletAddr}#tokentxns` : null,
                expenseManagerContract: process.env.EXPENSE_MANAGER_ADDRESS || proof.to || null,
                tokenContract: process.env.VVND_CONTRACT_ADDRESS || null,
                amountVND: Math.floor(expense.amount || 0),
            },
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/expenses/:id/image — Trả ảnh hóa đơn (binary)
 */
router.get('/:id/image', async (req, res, next) => {
    try {
        const expense = await prisma.expense.findUnique({
            where: { id: req.params.id },
            include: { image: true },
        });

        if (!expense || !expense.image) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy ảnh' });
        }

        if (!(await canAccessExpense(expense, req.user))) {
            return res.status(403).json({ success: false, error: 'Không có quyền xem' });
        }

        const buffer = Buffer.from(expense.image.data, 'base64');
        res.set('Content-Type', expense.image.mimeType);
        res.set('Content-Length', buffer.length);
        res.send(buffer);
    } catch (error) {
        next(error);
    }
});

/**
 * PATCH /api/expenses/:id/approve — Admin duyệt expense
 * Cho phép gọi lại nếu status = APPROVED (retry blockchain)
 */
router.patch('/:id/approve', requireAdmin, async (req, res, next) => {
    try {
        const expense = await prisma.expense.findUnique({
            where: { id: req.params.id },
            include: { user: true },
        });
        if (!expense) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy expense' });
        }
        // Cho phép PENDING (duyệt lần đầu) hoặc APPROVED (retry blockchain)
        if (expense.status !== 'PENDING' && expense.status !== 'APPROVED') {
            return res.status(400).json({ success: false, error: 'Expense đã được xử lý (hoàn ứng hoặc từ chối)' });
        }

        const wasApproved = expense.status === 'APPROVED'; // true nếu retry
        let txHash = null;
        let submitTxHash = null;
        let blockNumber = null;
        let blockchainId = null;
        let gasUsed = null;
        let newStatus = 'APPROVED';
        let blockchainError = null;

        // Ghi blockchain nếu sẵn sàng
        if (isBlockchainReady()) {
            try {
                const employeeWallet = expense.user?.walletAddress;
                if (!employeeWallet) {
                    throw new Error('Nhân viên này chưa liên kết ví blockchain. Nhân viên cần vào mục Cài đặt -> Ví Web3 để liên kết ví MetaMask (hoặc Admin gán ví trong Quản lý người dùng) trước khi giải ngân.');
                }

                console.log(`🔗 Blockchain: submitting expense ${expense.id} (${expense.amount}đ) cho ${employeeWallet}...`);
                const bcRes = await executeExpenseOnChain(expense.amount, expense.invoiceHash, employeeWallet);
                txHash = bcRes.txHash;
                submitTxHash = bcRes.submitTxHash;
                blockNumber = bcRes.blockNumber;
                gasUsed = bcRes.gasUsed;
                blockchainId = bcRes.expenseId;
                newStatus = 'REIMBURSED';
                console.log(`✅ Blockchain: REIMBURSED | TX: ${txHash} | Block: ${blockNumber}`);
            } catch (bcError) {
                console.error('⚠️ Blockchain error:', bcError.message);
                blockchainError = bcError.message;
            }
        } else {
            console.log('⚠️ Blockchain not ready, skipping on-chain submission');
        }

        // Cập nhật DB trong 1 transaction
        const updated = await prisma.$transaction(async (tx) => {
            const updatedExpense = await tx.expense.update({
                where: { id: req.params.id },
                data: { status: newStatus },
            });

            // Tạo hoặc cập nhật BlockchainTx
            if (txHash) {
                // Xóa BlockchainTx cũ (nếu retry) rồi tạo mới
                await tx.blockchainTx.deleteMany({ where: { expenseId: expense.id } });
                await tx.blockchainTx.create({
                    data: {
                        expenseId: expense.id,
                        txHash,
                        submitTxHash,
                        blockNumber,
                        blockchainId,
                        gasUsed,
                        status: 'SUCCESS',
                    },
                });
            } else if (blockchainError) {
                await tx.blockchainTx.deleteMany({ where: { expenseId: expense.id } });
                await tx.blockchainTx.create({
                    data: {
                        expenseId: expense.id,
                        status: 'FAILED',
                        errorMessage: blockchainError,
                    },
                });
            }

            // Ghi review log
            await tx.expenseReview.create({
                data: {
                    expenseId: expense.id,
                    action: wasApproved ? 'RETRY' : 'APPROVE',
                    reviewerId: req.user.id,
                },
            });

            await tx.auditLog.create({
                data: {
                    action: wasApproved ? 'RETRY_EXPENSE_BLOCKCHAIN' : 'APPROVE_EXPENSE',
                    entity: 'Expense',
                    entityId: expense.id,
                    userId: req.user.id,
                    details: { amount: expense.amount, newStatus },
                }
            });

            return updatedExpense;
        });

        res.json({
            success: true,
            data: updated,
            blockchain: {
                txHash,
                submitTxHash,
                blockNumber,
                blockchainId,
                error: blockchainError,
            },
        });

        // Thông báo cho nhân viên
        createNotification({
            userId: expense.userId,
            type: newStatus === 'REIMBURSED' ? 'expense_reimbursed' : 'expense_approved',
            title: newStatus === 'REIMBURSED' ? 'Hoàn ứng thành công' : 'Đơn được duyệt',
            message: newStatus === 'REIMBURSED'
                ? `Chi phí ${expense.amount.toLocaleString('vi-VN')}đ đã được hoàn ứng qua blockchain.`
                : `Chi phí ${expense.amount.toLocaleString('vi-VN')}đ đã được admin duyệt.`,
            expenseId: expense.id,
        }).catch(() => { });
    } catch (error) {
        next(error);
    }
});

/**
 * PATCH /api/expenses/:id/reject — Admin từ chối expense
 */
router.patch('/:id/reject', requireAdmin, async (req, res, next) => {
    try {
        const { reason } = req.body;
        const expense = await prisma.expense.findUnique({ where: { id: req.params.id } });
        if (!expense) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy expense' });
        }
        if (expense.status !== 'PENDING') {
            return res.status(400).json({ success: false, error: 'Expense đã được xử lý' });
        }

        const updated = await prisma.$transaction(async (tx) => {
            const updatedExpense = await tx.expense.update({
                where: { id: req.params.id },
                data: { status: 'REJECTED' },
            });

            // Ghi review log
            await tx.expenseReview.create({
                data: {
                    expenseId: expense.id,
                    action: 'REJECT',
                    reviewerId: req.user.id,
                    reason: reason || null,
                },
            });

            await tx.auditLog.create({
                data: {
                    action: 'REJECT_EXPENSE',
                    entity: 'Expense',
                    entityId: expense.id,
                    userId: req.user.id,
                    details: { reason: reason || null },
                }
            });

            return updatedExpense;
        });

        res.json({ success: true, data: updated });

        // Thông báo cho nhân viên
        createNotification({
            userId: expense.userId,
            type: 'expense_rejected',
            title: 'Đơn bị từ chối',
            message: `Chi phí ${expense.amount.toLocaleString('vi-VN')}đ bị từ chối.${reason ? ' Lý do: ' + reason : ''}`,
            expenseId: expense.id,
        }).catch(() => { });
    } catch (error) {
        next(error);
    }
});

/**
 * PATCH /api/expenses/:id/appeal — Nhân viên khiếu nại expense bị từ chối
 */
router.patch('/:id/appeal', async (req, res, next) => {
    try {
        const { note } = req.body;
        if (!note || !note.trim()) {
            return res.status(400).json({ success: false, error: 'Vui lòng nhập lý do khiếu nại' });
        }

        const expense = await prisma.expense.findUnique({ where: { id: req.params.id } });
        if (!expense) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy chi phí' });
        }
        if (expense.userId !== req.user.id) {
            return res.status(403).json({ success: false, error: 'Không có quyền khiếu nại' });
        }
        if (expense.status !== 'REJECTED') {
            return res.status(400).json({ success: false, error: 'Chỉ khiếu nại được đơn bị từ chối' });
        }

        const updated = await prisma.$transaction(async (tx) => {
            const updatedExpense = await tx.expense.update({
                where: { id: req.params.id },
                data: { status: 'PENDING' },
            });

            // Ghi review log
            await tx.expenseReview.create({
                data: {
                    expenseId: expense.id,
                    action: 'APPEAL',
                    reason: note.trim(),
                },
            });

            return updatedExpense;
        });

        res.json({ success: true, data: updated });

        // Thông báo cho tất cả admin
        const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } });
        for (const admin of admins) {
            createNotification({
                userId: admin.id,
                type: 'appeal_received',
                title: 'Khiếu nại mới',
                message: `Nhân viên khiếu nại chi phí ${expense.amount?.toLocaleString('vi-VN') || ''}đ: "${note.trim().substring(0, 50)}"`,
                expenseId: expense.id,
            }).catch(() => { });
        }
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/expenses/:id — Xóa expense (chỉ cho phép khi PENDING)
 */
router.delete('/:id', async (req, res, next) => {
    try {
        const expense = await prisma.expense.findUnique({ where: { id: req.params.id } });
        if (!expense) {
            return res.status(404).json({ success: false, error: 'Không tìm thấy chi phí' });
        }
        if (expense.userId !== req.user.id && req.user.role !== 'ADMIN') {
            return res.status(403).json({ success: false, error: 'Không có quyền xóa' });
        }
        if (expense.status !== 'PENDING') {
            return res.status(400).json({
                success: false,
                error: `Không thể xóa chi phí đã ${expense.status === 'APPROVED' ? 'duyệt' : expense.status === 'REIMBURSED' ? 'hoàn ứng' : 'xử lý'}. Chỉ chi phí "Chờ duyệt" mới xóa được.`,
            });
        }

        // Xóa expense + cascade xóa các bảng con
        await prisma.expense.delete({ where: { id: req.params.id } });

        // Xóa ảnh nếu có
        if (expense.imageId) {
            await prisma.image.delete({ where: { id: expense.imageId } }).catch(() => { });
        }

        res.json({ success: true, message: 'Đã xóa chi phí' });
    } catch (error) {
        next(error);
    }
});

export default router;
