/**
 * exportService.js
 * Tạo báo cáo tài chính & đối soát Blockchain dạng Excel (.xlsx định dạng đẹp) và CSV (UTF-8 BOM).
 */

import ExcelJS from 'exceljs';
import { normalizeCategory } from '../utils/categoryHelper.js';
import { classifyRisk } from '../utils/riskHelper.js';

const STATUS_LABELS = {
    PENDING: 'Chờ duyệt',
    APPROVED: 'Đã duyệt',
    REJECTED: 'Từ chối',
    REIMBURSED: 'Đã hoàn ứng',
};

const ROLE_LABELS = {
    ADMIN: 'Quản trị viên',
    MANAGER: 'Trưởng phòng',
    EMPLOYEE: 'Nhân viên',
};

const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F4C5C' } };
const SUBHEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6F8' } };
const TOTAL_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
const THIN_BORDER = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

function styleHeaderRow(row) {
    row.height = 24;
    row.eachCell((cell) => {
        cell.fill = HEADER_FILL;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Calibri' };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = THIN_BORDER;
    });
}

function styleDataRow(row, isEven = false) {
    row.height = 20;
    row.eachCell((cell) => {
        if (isEven) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        cell.font = { size: 10.5, color: { argb: 'FF1E293B' }, name: 'Calibri' };
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: 'middle', ...(cell.alignment || {}) };
    });
}

function escapeCsvCell(value) {
    const str = value == null ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

/**
 * Tạo Buffer file Excel (.xlsx) nhiều sheet chuẩn biểu mẫu doanh nghiệp.
 */
export async function buildDepartmentExcelBuffer({
    departmentName,
    summary,
    byCategory = [],
    employees = [],
    detailExpenses = [],
    companyInfo,
    periodLabel,
    userName,
}) {
    const wb = new ExcelJS.Workbook();
    wb.creator = userName || 'FlexiTrip';
    wb.created = new Date();

    const compName = (companyInfo?.companyName || 'Doanh nghiệp').toUpperCase();
    const mstText = companyInfo?.taxCode ? `Mã số thuế: ${companyInfo.taxCode}` : '';
    const dateNow = new Date().toLocaleDateString('vi-VN');

    // ── Sheet 1: Tổng quan đối soát ──
    const ws1 = wb.addWorksheet('Tổng quan đối soát');
    ws1.columns = [{ width: 34 }, { width: 36 }, { width: 32 }];

    ws1.mergeCells('A1:C1');
    ws1.getCell('A1').value = compName;
    ws1.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF0F4C5C' } };
    ws1.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' };

    ws1.mergeCells('A2:C2');
    ws1.getCell('A2').value = `BÁO CÁO CHI PHÍ CÔNG TÁC & ĐỐI SOÁT BLOCKCHAIN (${periodLabel || 'Tất cả thời gian'})`;
    ws1.getCell('A2').font = { bold: true, size: 11, color: { argb: 'FF334155' } };

    ws1.mergeCells('A3:C3');
    ws1.getCell('A3').value = `${mstText ? mstText + ' · ' : ''}Ngày xuất: ${dateNow} · Người lập: ${userName || '—'}`;
    ws1.getCell('A3').font = { italic: true, size: 10, color: { argb: 'FF64748B' } };
    ws1.addRow([]);

    const s1Header = ws1.addRow(['Chỉ tiêu đối soát', 'Giá trị', 'Ghi chú']);
    styleHeaderRow(s1Header);

    const s = summary || {};
    const summaryRows = [
        ['Phạm vi / Phòng ban', departmentName || 'Tất cả phòng ban', ''],
        ['Tổng nhân sự', s.totalUsers || 0, 'Người'],
        ['Tổng số hóa đơn', s.totalExpenses || 0, 'Hóa đơn'],
        ['Tổng chi thực tế (VNĐ)', s.totalAmount || 0, 'Tổng hợp từ DB'],
        ['Định mức ngân sách ước tính (VNĐ)', s.budgetLimit ?? 'Không giới hạn', 'Theo chính sách vai trò'],
        ['Hóa đơn đã duyệt / hoàn ứng', s.approved || 0, 'Hợp lệ'],
        ['Hóa đơn đã hoàn ứng On-chain', s.reimbursed || 0, 'Đã chuyển token vVND'],
        ['Hóa đơn chờ duyệt', s.pending || 0, 'Đang kiểm duyệt'],
        ['Hóa đơn bị từ chối', s.rejected || 0, 'Không đạt điều kiện'],
    ];

    summaryRows.forEach((vals, idx) => {
        const row = ws1.addRow(vals);
        styleDataRow(row, idx % 2 === 1);
        if (typeof vals[1] === 'number' && vals[0].includes('VNĐ')) {
            row.getCell(2).numFmt = '#,##0 "đ"';
            row.getCell(2).font = { bold: true, size: 10.5, color: { argb: 'FF0F4C5C' } };
        }
    });

    // ── Sheet 2: Chi tiết hóa đơn & Blockchain ──
    const ws2 = wb.addWorksheet('Chi tiết hóa đơn');
    ws2.columns = [
        { width: 6 },  // STT
        { width: 22 }, // Nhân viên
        { width: 20 }, // Phòng ban
        { width: 22 }, // Chuyến công tác
        { width: 18 }, // Danh mục
        { width: 18 }, // Số tiền
        { width: 26 }, // Phân tích rủi ro AI
        { width: 16 }, // Trạng thái
        { width: 28 }, // TX Hash
        { width: 14 }, // Block L2
        { width: 16 }, // Ngày tạo
    ];

    const s2Header = ws2.addRow([
        'STT', 'Nhân viên', 'Phòng ban', 'Chuyến công tác', 'Danh mục',
        'Số tiền (VNĐ)', 'Phân tích hóa đơn (AI)', 'Trạng thái',
        'TX Hash (Linea Sepolia)', 'Block L2', 'Ngày tạo',
    ]);
    styleHeaderRow(s2Header);

    detailExpenses.forEach((exp, idx) => {
        const risk = classifyRisk(exp.fraudAnalysis?.fraudScore ?? 0);
        const row = ws2.addRow([
            idx + 1,
            exp.user?.name || '—',
            exp.user?.department?.name || '—',
            exp.trip?.destination || 'Không gắn chuyến',
            normalizeCategory(exp.invoiceType).name,
            exp.amount || 0,
            `${risk.statusLabel} (${risk.score}/100)`,
            STATUS_LABELS[exp.status] || exp.status,
            exp.blockchainTx?.txHash && exp.blockchainTx.txHash !== 'FAILED' ? exp.blockchainTx.txHash : '—',
            exp.blockchainTx?.blockNumber ?? '—',
            new Date(exp.createdAt).toLocaleDateString('vi-VN'),
        ]);
        styleDataRow(row, idx % 2 === 1);
        row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
        row.getCell(6).numFmt = '#,##0 "đ"';
        row.getCell(6).alignment = { horizontal: 'right', vertical: 'middle' };
        row.getCell(10).alignment = { horizontal: 'center', vertical: 'middle' };
    });

    if (detailExpenses.length > 0) {
        const totalRow = ws2.addRow([
            '', 'TỔNG CỘNG', '', '', `${detailExpenses.length} hóa đơn`,
            { formula: `SUM(F2:F${detailExpenses.length + 1})` },
            '', '', '', '', '',
        ]);
        totalRow.height = 22;
        totalRow.eachCell((cell) => {
            cell.fill = TOTAL_FILL;
            cell.font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
            cell.border = THIN_BORDER;
        });
        totalRow.getCell(6).numFmt = '#,##0 "đ"';
        totalRow.getCell(6).alignment = { horizontal: 'right', vertical: 'middle' };
    }

    // ── Sheet 3: Theo danh mục ──
    if (byCategory.length > 0) {
        const ws3 = wb.addWorksheet('Theo danh mục');
        ws3.columns = [{ width: 8 }, { width: 28 }, { width: 16 }, { width: 22 }, { width: 14 }];
        styleHeaderRow(ws3.addRow(['STT', 'Danh mục chi tiêu', 'Số hóa đơn', 'Tổng chi (VNĐ)', 'Tỷ trọng']));

        byCategory.forEach((cat, idx) => {
            const pct = (s.totalAmount || 0) > 0 ? cat.total / s.totalAmount : 0;
            const row = ws3.addRow([idx + 1, cat.name, cat.count, cat.total, pct]);
            styleDataRow(row, idx % 2 === 1);
            row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
            row.getCell(4).numFmt = '#,##0 "đ"';
            row.getCell(5).numFmt = '0.0%';
        });
    }

    // ── Sheet 4: Chi tiết nhân viên ──
    if (employees.length > 0) {
        const ws4 = wb.addWorksheet('Chi tiết nhân viên');
        ws4.columns = [{ width: 8 }, { width: 26 }, { width: 30 }, { width: 16 }, { width: 22 }, { width: 14 }, { width: 22 }];
        styleHeaderRow(ws4.addRow(['STT', 'Họ và tên', 'Email', 'Chức vụ', 'Phòng ban', 'Số hóa đơn', 'Tổng chi (VNĐ)']));

        employees.forEach((emp, idx) => {
            const row = ws4.addRow([
                idx + 1,
                emp.name,
                emp.email,
                ROLE_LABELS[emp.role] || emp.role,
                emp.department || departmentName || '—',
                emp.totalExpenses || 0,
                emp.totalAmount || 0,
            ]);
            styleDataRow(row, idx % 2 === 1);
            row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
            row.getCell(7).numFmt = '#,##0 "đ"';
        });
    }

    // Giữ tham chiếu SUBHEADER_FILL sẵn nếu cần mở rộng style sau này
    void SUBHEADER_FILL;
    return wb.xlsx.writeBuffer();
}

/**
 * Tạo Buffer CSV chuẩn UTF-8 BOM (mở bằng Excel không lỗi tiếng Việt).
 */
export function buildDepartmentCsvBuffer({ detailExpenses = [] }) {
    const headers = [
        'STT',
        'Nhân viên',
        'Email',
        'Phòng ban',
        'Chuyến công tác',
        'Danh mục',
        'Số tiền (VNĐ)',
        'Phân tích hóa đơn (AI)',
        'Điểm rủi ro (/100)',
        'Trạng thái',
        'TX Hash',
        'Block L2',
        'Ngày tạo',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];

    detailExpenses.forEach((exp, idx) => {
        const risk = classifyRisk(exp.fraudAnalysis?.fraudScore ?? 0);
        const row = [
            idx + 1,
            exp.user?.name || '',
            exp.user?.email || '',
            exp.user?.department?.name || '',
            exp.trip?.destination || '',
            normalizeCategory(exp.invoiceType).name,
            exp.amount || 0,
            risk.statusLabel,
            risk.score,
            STATUS_LABELS[exp.status] || exp.status,
            exp.blockchainTx?.txHash && exp.blockchainTx.txHash !== 'FAILED' ? exp.blockchainTx.txHash : '',
            exp.blockchainTx?.blockNumber ?? '',
            new Date(exp.createdAt).toLocaleDateString('vi-VN'),
        ];
        lines.push(row.map(escapeCsvCell).join(','));
    });

    return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}
