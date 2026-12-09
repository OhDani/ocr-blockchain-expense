/**
 * ExpenseDetailModal.jsx — Modal chi tiết chi phí (AI, Policy, Blockchain)
 * Đọc data từ các bảng con: OcrResult, PolicyCheck, FraudAnalysis, BlockchainTx, ExpenseReview
 */

import { useState, useEffect, useRef } from 'react';
import { expenseAPI, API_BASE } from '../../api/client.js';
import {
    X, ClipboardCheck, Link2, Store, Hash,
    Calendar, CreditCard, FileText, CheckCircle, XCircle,
    AlertTriangle, Clock, Loader, ShieldAlert, Shield,
    ZoomIn, Copy, Check, ExternalLink, RefreshCw, Layers,
} from 'lucide-react';
import ImagePreviewModal from '../ImagePreviewModal/ImagePreviewModal.jsx';
import {
    getTxUrl,
    getBlockUrl,
    getBatchesUrl,
    getTokenTransfersUrl,
    getL1RollupUrl,
} from '../../utils/explorer.js';
import { getCategoryLabel } from '../../utils/categoryHelper.js';
import './ExpenseDetailModal.css';

const STATUS_MAP = {
    PENDING: { label: 'Chờ duyệt', className: 'badge-warning', icon: Clock },
    APPROVED: { label: 'Đã duyệt', className: 'badge-info', icon: CheckCircle },
    REJECTED: { label: 'Từ chối', className: 'badge-danger', icon: XCircle },
    REIMBURSED: { label: 'Đã hoàn ứng', className: 'badge-success', icon: CheckCircle },
};

const CHECK_TRANSLATIONS = {
    budget_ok: 'Ngân sách chuyến đi',
    policy_ok: 'Hạn mức theo hóa đơn',
    daily_ok: 'Hạn mức theo ngày',
    daily_limit_ok: 'Hạn mức theo ngày',
    per_trip_ok: 'Hạn mức theo chuyến',
    trip_limit_ok: 'Hạn mức theo chuyến',
    tax_id_ok: 'Mã số thuế doanh nghiệp',
    per_invoice_limit_ok: 'Hạn mức theo hóa đơn',
    duplicate_ok: 'Kiểm tra không trùng lặp hóa đơn',
    date_ok: 'Thời gian trong kỳ công tác',
    category_ok: 'Hạng mục chi tiêu hợp lệ',
    invoice_type_ok: 'Loại hóa đơn được chấp nhận',
};

function parseFraudFlag(flag) {
    if (!flag) return { source: null, text: '' };
    const raw = String(flag).trim();

    const DICT = {
        'manual_entry': 'Hóa đơn nhập thủ công (không có ảnh gốc để AI quét OCR)',
        'duplicate_invoice': 'Phát hiện hóa đơn trùng lặp với hóa đơn đã có trong hệ thống',
        'duplicate_check': 'Trùng lặp với hóa đơn khác trong hệ thống',
        'high_amount': 'Số tiền chi tiêu cao bất thường so với mức thông thường',
        'round_number': 'Số tiền được làm tròn chẵn bất thường',
        'rounded_amount': 'Số tiền dịch vụ được làm tròn chẵn bất thường',
        'rounded_taxi_amount': 'Số tiền cước di chuyển/taxi được làm tròn chẵn bất thường',
        'weekend_expense': 'Hóa đơn phát sinh vào ngày nghỉ cuối tuần ngoài lịch trình',
        'night_expense': 'Hóa đơn dịch vụ xuất vào khung giờ đêm muộn (1h - 5h sáng)',
        'night_time_restaurant': 'Hóa đơn ăn uống/nhà hàng xuất vào ban đêm (1h - 5h sáng)',
        'unusual_time': 'Thời gian xuất hóa đơn bất thường',
        'foreign_currency': 'Đơn vị tiền tệ nước ngoài hoặc quy đổi chưa được xác thực',
        'tax_id_mismatch': 'Mã số thuế không khớp với cơ sở dữ liệu doanh nghiệp',
        'photoshop_edited': 'Phát hiện dấu hiệu chỉnh sửa hình ảnh bằng phần mềm đồ họa',
        'ai_generated': 'Ảnh hóa đơn có dấu hiệu được tạo giả bằng AI',
        'font_inconsistency': 'Kiểu chữ (font) trên hóa đơn không đồng nhất, nghi ngờ chắp vá số tiền',
        'pixel_distortion': 'Vùng số tiền có dấu hiệu sai lệch cấu trúc pixel so với nền giấy',
    };

    const lower = raw.toLowerCase().replace(/\s+/g, '_');
    if (DICT[lower]) return { source: null, text: DICT[lower] };

    let content = raw;
    let source = null;
    if (content.startsWith('[AI]')) {
        source = 'AI Gemini';
        content = content.replace(/^\[AI\]\s*/, '');
    } else if (content.startsWith('[Rule]')) {
        source = 'Kiểm tra hệ thống';
        content = content.replace(/^\[Rule\]\s*/, '');
    }

    // Bỏ tiền tố con có dấu ':' thừa để câu thông báo mượt và không bị lặp hai chấm
    content = content
        .replace(/^(Dấu hiệu sai lệch số liệu|Lưu ý địa bàn|Cảnh báo trùng lặp giao dịch|Trùng lặp 100% tệp ảnh)\s*:\s*/i, '')
        .replace(/^Mặt hàng không thuộc diện thanh toán công tác phí\s*:\s*/i, 'Phát hiện mặt hàng không thuộc diện công tác phí — ');

    // Dịch các câu nhận định tiếng Anh (nếu có từ dữ liệu cũ)
    if (/identical customer and seller phone/i.test(content)) {
        return { source, text: 'Số điện thoại người mua và người bán trùng nhau bất thường' };
    }
    if (/generic customer address|placeholder-like/i.test(content)) {
        return { source, text: 'Địa chỉ khách hàng ghi chung chung, có dấu hiệu điền mẫu giữ chỗ' };
    }
    if (/digitally generated|synthetic image|template.*rather than a scanned/i.test(content)) {
        return { source, text: 'Ảnh giống mẫu hóa đơn tạo trên máy tính hoặc AI thay vì ảnh chụp hóa đơn giấy thật' };
    }
    if (/minor discrepancy in change calculation/i.test(content)) {
        return { source, text: 'Tiền thừa trả lại trên hóa đơn tính chưa khớp' };
    }
    if (/discount calculation inconsistency/i.test(content)) {
        return { source, text: 'Số tiền giảm giá không khớp với tỷ lệ chiết khấu ghi trên hóa đơn' };
    }
    if (/check-in time.*check-out time.*identical|identical.*check-?in.*check-?out/i.test(content)) {
        return { source, text: 'Giờ vào và giờ ra trùng nhau nhưng vẫn tính phí theo giờ' };
    }
    if (/inconsistent unit of measurement/i.test(content)) {
        return {
            source,
            text: /cigarette|thuốc/i.test(content)
                ? "Đơn vị tính bất hợp lý (dùng 'ly' cho mặt hàng thuốc lá thay vì 'gói' hoặc 'bao')"
                : 'Đơn vị tính không đồng nhất với các mặt hàng trên hóa đơn',
        };
    }
    if (/cigarette|tobacco|cigar/i.test(content) && /alcohol|beer|wine|liquor|drink|prohibited|not allowed|personal/i.test(content)) {
        return { source, text: 'Phát hiện mặt hàng không thuộc diện thanh toán công tác phí (thuốc lá, đồ uống có cồn)' };
    }
    if (/photoshop|tamper|manipulat/i.test(content)) {
        return { source, text: 'Phát hiện dấu hiệu chỉnh sửa ảnh (lệch pixel, màu nền hoặc font chữ)' };
    }
    if (/synthetic|ai[- ]generated|dall[- ]e|hallucinat/i.test(content)) {
        return { source, text: 'Ảnh có dấu hiệu tạo giả bằng AI (bố cục nhân tạo, ký tự biến dạng)' };
    }
    if (/font inconsistency|mismatched font/i.test(content)) {
        return { source, text: 'Kiểu chữ (font) trên hóa đơn không đồng nhất, nghi ngờ chắp vá số tiền' };
    }
    if (/pixel artifact|blurry total/i.test(content)) {
        return { source, text: 'Vùng số tiền bị mờ hoặc có dấu hiệu chỉnh sửa viền nhân tạo' };
    }
    if (/duplicate|same invoice/i.test(content)) {
        return { source, text: 'Trùng số hóa đơn hoặc thông tin với bản ghi đã tồn tại' };
    }
    if (/outside trip|out of (the )?date range/i.test(content)) {
        return { source, text: 'Ngày trên hóa đơn nằm ngoài thời gian công tác đã được duyệt' };
    }
    if (/late night|unusual hour|night/i.test(content)) {
        return { source, text: 'Thời gian xuất hóa đơn vào khung giờ đêm khuya bất thường' };
    }
    if (/rounded amount|round number/i.test(content)) {
        return { source, text: 'Số tiền thanh toán được làm tròn chẵn bất thường' };
    }
    if (/arithmetic|calculation|sum of items|total mismatch/i.test(content)) {
        return { source, text: 'Tổng tiền chi tiết các món không khớp với tổng thanh toán trên hóa đơn' };
    }

    return { source, text: content };
}

export default function ExpenseDetailModal({ expenseId, onClose, initialTab = 'info' }) {
    const [expense, setExpense] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(initialTab);
    const [showImagePreview, setShowImagePreview] = useState(false);
    const [copiedField, setCopiedField] = useState(null);
    const [onChainProof, setOnChainProof] = useState(null);
    const [verifyingProof, setVerifyingProof] = useState(false);
    const modalBodyRef = useRef(null);

    useEffect(() => {
        if (modalBodyRef.current) {
            modalBodyRef.current.scrollTop = 0;
        }
    }, [activeTab, expenseId]);

    const handleCopy = (text, fieldName) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedField(fieldName);
        setTimeout(() => setCopiedField(null), 2000);
    };

    const verifyBlockchainProof = async (targetId) => {
        if (!targetId) return;
        setVerifyingProof(true);
        try {
            const res = await expenseAPI.verifyBlockchain(targetId);
            if (res.success && res.data) {
                setOnChainProof(res.data);
                if (res.data.l2BlockNumber) {
                    setExpense(prev => prev ? {
                        ...prev,
                        blockchainTx: prev.blockchainTx ? { ...prev.blockchainTx, blockNumber: res.data.l2BlockNumber } : prev.blockchainTx,
                    } : prev);
                }
            }
        } catch (err) {
            console.warn('Lỗi đối soát on-chain:', err.message);
        } finally {
            setVerifyingProof(false);
        }
    };

    useEffect(() => {
        if (!expenseId) return;
        setLoading(true);
        setActiveTab(initialTab);
        setOnChainProof(null);
        expenseAPI.get(expenseId)
            .then((res) => {
                setExpense(res.data);
                const bc = res.data?.blockchainTx;
                if (bc?.txHash && bc.txHash !== 'FAILED') {
                    verifyBlockchainProof(expenseId);
                }
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [expenseId, initialTab]);

    if (!expenseId) return null;

    const formatMoney = (v) => v != null ? Number(v).toLocaleString('vi-VN') + 'đ' : '—';

    // Đọc từ bảng con
    const ocr = expense?.ocrResult?.parsedData || {};
    const policy = expense?.policyCheck || {};
    const fraud = expense?.fraudAnalysis || {};
    const blockchain = expense?.blockchainTx || {};
    const reviews = expense?.reviews || [];
    const isDuplicatePolicy = policy.status === 'DUPLICATE' || policy.checks?.duplicate_ok === false || Boolean(policy.details?.duplicate_info) || String(policy.message || '').includes('Trùng lặp hóa đơn');
    const policyStatus = isDuplicatePolicy ? 'duplicate' : policy.status?.toLowerCase();
    const status = STATUS_MAP[expense?.status] || STATUS_MAP.PENDING;
    const StatusIcon = status.icon;
    const isBlockchainSuccess = blockchain?.status === 'SUCCESS' || (Boolean(blockchain?.txHash) && blockchain.txHash !== 'FAILED' && blockchain.status !== 'FAILED');
    const isBlockchainFailed = blockchain?.status === 'FAILED' || blockchain?.txHash === 'FAILED';

    // Ảnh hóa đơn từ DB (cần token trong query param vì img src không gửi header)
    const token = sessionStorage.getItem('token');
    const imageUrl = expense?.id ? `${API_BASE}/expenses/${expense.id}/image?token=${token}` : null;

    const tabs = [
        { id: 'info', label: 'Hóa đơn', icon: FileText },
        { id: 'policy', label: 'Chính sách', icon: ClipboardCheck },
        { id: 'fraud', label: 'Rủi ro', icon: ShieldAlert },
        { id: 'blockchain', label: 'Đối soát Blockchain', icon: Link2 },
    ];

    return (
        <>
            <div className="modal-overlay" onClick={onClose}>
                <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                    {/* Header */}
                    <div className="modal-header">
                        <div className="modal-header__left">
                            <h2 className="modal-header__title">Chi tiết chi phí</h2>
                            <span className={`badge ${status.className}`}>
                                <StatusIcon size={12} /> {status.label}
                            </span>
                        </div>
                        <button className="modal-close" onClick={onClose}>
                            <X size={20} />
                        </button>
                    </div>

                    {loading ? (
                        <div className="loading-center" style={{ minHeight: 300 }}>
                            <Loader size={24} className="spinner-icon" />
                        </div>
                    ) : !expense ? (
                        <div className="empty-state"><div className="empty-state__text">Không tìm thấy chi phí</div></div>
                    ) : (
                        <>
                            {/* Timeline tiến trình thực tế */}
                            {(() => {
                                const fmtShort = (d) => d
                                    ? new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
                                    : null;
                                const latestDecision = reviews.find((r) => ['APPROVE', 'REJECT', 'RETRY'].includes(r.action));
                                const isPolicyValid = policy.status === 'VALID' && (fraud.fraudScore || 0) === 0;

                                const approvalStep = expense.status === 'REJECTED'
                                    ? { state: 'error', title: 'Phê duyệt', sub: 'Đã từ chối', time: fmtShort(latestDecision?.createdAt || expense.updatedAt) }
                                    : (expense.status === 'APPROVED' || expense.status === 'REIMBURSED')
                                        ? { state: 'done', title: 'Phê duyệt', sub: latestDecision ? 'Admin đã duyệt' : 'Tự động duyệt', time: fmtShort(latestDecision?.createdAt || expense.createdAt) }
                                        : { state: 'active', title: 'Phê duyệt', sub: 'Chờ Admin duyệt', time: null };

                                const bcStep = isBlockchainSuccess
                                    ? { state: 'done', title: 'Hoàn ứng Linea L2', sub: 'Đã chuyển vVND', time: fmtShort(blockchain.createdAt) }
                                    : isBlockchainFailed
                                        ? { state: 'error', title: 'Hoàn ứng Linea L2', sub: 'Lỗi giao dịch', time: fmtShort(blockchain.updatedAt || blockchain.createdAt) }
                                        : expense.status === 'REJECTED'
                                            ? { state: 'pending', title: 'Hoàn ứng Linea L2', sub: 'Không giải ngân', time: null }
                                            : { state: 'pending', title: 'Hoàn ứng Linea L2', sub: 'Chờ giải ngân', time: null };

                                const steps = [
                                    { state: 'done', title: 'Gửi hóa đơn', sub: expense.imageId ? 'Đã quét OCR' : 'Đã nhập đơn', time: fmtShort(expense.createdAt) },
                                    {
                                        state: (expense.policyCheck || expense.fraudAnalysis) ? 'done' : 'pending',
                                        title: 'AI & Quy định',
                                        sub: (expense.policyCheck || expense.fraudAnalysis)
                                            ? (isPolicyValid ? 'Hợp lệ' : 'Cần kiểm duyệt')
                                            : 'Đang kiểm tra',
                                        time: fmtShort(policy.createdAt || fraud.createdAt || expense.createdAt),
                                    },
                                    approvalStep,
                                    bcStep,
                                ];

                                return (
                                    <div className="expense-timeline" aria-label="Tiến trình xử lý hóa đơn">
                                        {steps.map((st, idx) => (
                                            <div key={idx} className={`timeline-step timeline-step--${st.state}`}>
                                                <div className="timeline-step__dot" aria-hidden="true">
                                                    {st.state === 'done' ? <Check size={13} strokeWidth={2.5} /> : st.state === 'error' ? <X size={13} strokeWidth={2.5} /> : idx + 1}
                                                </div>
                                                <div className="timeline-step__body">
                                                    <div className="timeline-step__title">{st.title}</div>
                                                    <div className="timeline-step__sub">{st.sub}</div>
                                                    {st.time && <div className="timeline-step__time">{st.time}</div>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}

                            {/* Tabs */}
                            <div className="modal-tabs">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        className={`modal-tab ${activeTab === tab.id ? 'modal-tab--active' : ''}`}
                                        onClick={() => setActiveTab(tab.id)}
                                    >
                                        <tab.icon size={14} /> {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab content */}
                            <div className="modal-body" ref={modalBodyRef}>
                                {/* ── Tab: Hóa đơn ── */}
                                {activeTab === 'info' && (
                                    <div className="modal-tab-content">
                                        {/* Invoice image từ DB */}
                                        {expense.imageId && (
                                            <div className="detail-image" style={{ cursor: 'zoom-in' }} onClick={() => setShowImagePreview(true)} title="Nhấn để xem lớn hơn">
                                                <img
                                                    src={imageUrl}
                                                    alt="Hóa đơn"
                                                    crossOrigin="anonymous"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                                <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--color-text-muted)', marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                                                    <ZoomIn size={12} /> Nhấn để phóng to / xoay ảnh
                                                </div>
                                            </div>
                                        )}

                                        <div className="detail-grid">
                                            <DetailRow icon={Store} label="Cửa hàng" value={ocr.store_name || ocr.seller_name} />
                                            <DetailRow icon={Hash} label="Mã số thuế" value={ocr.tax_id || ocr.tax_code} />
                                            <DetailRow icon={CreditCard} label="Tổng tiền" value={formatMoney(expense.amount)} highlight />
                                            <DetailRow icon={Calendar} label="Ngày hóa đơn" value={ocr.date || ocr.invoice_date} />
                                            <DetailRow icon={FileText} label="Loại" value={getCategoryLabel(expense.invoiceType)} />
                                            <DetailRow icon={Calendar} label="Ngày tạo" value={new Date(expense.createdAt).toLocaleString('vi-VN')} />
                                        </div>

                                        {/* Items */}
                                        {ocr.items && Array.isArray(ocr.items) && ocr.items.length > 0 && (
                                            <div className="detail-items">
                                                <div className="detail-items__title">Chi tiết mục</div>
                                                {ocr.items.map((item, i) => (
                                                    <div key={i} className="detail-items__row">
                                                        <span>{item.name || item.description || `Mục ${i + 1}`}</span>
                                                        <span className="detail-items__amount">{formatMoney(item.amount || item.total)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* ── Tab: Chính sách ── */}
                                {activeTab === 'policy' && (
                                    <div className="modal-tab-content">
                                        {!(isDuplicatePolicy && policy.details?.duplicate_info) && (
                                            <div className={`detail-policy-banner detail-policy-banner--${policyStatus}`}>
                                                {policyStatus === 'valid' ? (
                                                    <CheckCircle size={20} className="detail-policy-banner__icon--valid" />
                                                ) : policyStatus === 'duplicate' ? (
                                                    <AlertTriangle size={20} className="detail-policy-banner__icon--danger" />
                                                ) : (
                                                    <AlertTriangle size={20} className="detail-policy-banner__icon--warn" />
                                                )}
                                                <div>
                                                    <div className="detail-policy-banner__title">
                                                        {policyStatus === 'valid' ? 'Hợp lệ' :
                                                            policyStatus === 'duplicate' ? 'Trùng lặp hóa đơn' :
                                                                policyStatus === 'over_budget' ? 'Vượt hạn mức' : 'Không hợp lệ'}
                                                    </div>
                                                    <div className="detail-policy-banner__message">{policy.message}</div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Duplicate Invoice Alert */}
                                        {policy.details?.duplicate_info && (
                                            <div style={{
                                                padding: '12px 16px', borderRadius: 10,
                                                background: 'var(--color-danger-bg)',
                                                border: '1px solid rgba(248,113,113,0.3)',
                                                marginBottom: 16,
                                                display: 'flex', gap: 10, alignItems: 'flex-start',
                                            }}>
                                                <AlertTriangle size={18} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: 2 }} />
                                                <div>
                                                    <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-danger)' }}>
                                                        Phát hiện hóa đơn trùng lặp trong hệ thống
                                                    </div>
                                                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, lineHeight: 1.5 }}>
                                                        Trùng khớp với <strong>Hóa đơn #{policy.details.duplicate_info.targetShortId}</strong> do nhân viên <strong>{policy.details.duplicate_info.employeeName}</strong> nộp ngày {policy.details.duplicate_info.date} (Số tiền: {Number(policy.details.duplicate_info.amount).toLocaleString('vi-VN')}đ).
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Review history (reject reasons, appeals) */}
                                        {reviews.filter(r => r.action === 'REJECT').map((r, i) => (
                                            <div key={i} style={{
                                                padding: '12px 16px', borderRadius: 10,
                                                background: 'var(--color-danger-bg)',
                                                border: '1px solid rgba(248,113,113,0.2)',
                                                marginBottom: 16,
                                                display: 'flex', gap: 10, alignItems: 'flex-start',
                                            }}>
                                                <XCircle size={16} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: 2 }} />
                                                <div>
                                                    <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-danger)' }}>Lý do từ chối</div>
                                                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>{r.reason || '—'}</div>
                                                </div>
                                            </div>
                                        ))}

                                        {/* User note */}
                                        {expense.userNote && (
                                            <div style={{
                                                padding: '12px 16px', borderRadius: 10,
                                                background: 'rgba(59,130,246,0.08)',
                                                border: '1px solid rgba(59,130,246,0.15)',
                                                marginBottom: 16,
                                                display: 'flex', gap: 10, alignItems: 'flex-start',
                                            }}>
                                                <FileText size={16} style={{ color: '#3b82f6', flexShrink: 0, marginTop: 2 }} />
                                                <div>
                                                    <div style={{ fontWeight: 600, fontSize: 13, color: '#3b82f6' }}>Ghi chú nhân viên</div>
                                                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>{expense.userNote}</div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Appeal notes */}
                                        {reviews.filter(r => r.action === 'APPEAL').map((r, i) => (
                                            <div key={i} style={{
                                                padding: '12px 16px', borderRadius: 10,
                                                background: 'rgba(245,158,11,0.08)',
                                                border: '1px solid rgba(245,158,11,0.15)',
                                                marginBottom: 16,
                                                display: 'flex', gap: 10, alignItems: 'flex-start',
                                            }}>
                                                <AlertTriangle size={16} style={{ color: '#f59e0b', flexShrink: 0, marginTop: 2 }} />
                                                <div>
                                                    <div style={{ fontWeight: 600, fontSize: 13, color: '#f59e0b' }}>Khiếu nại</div>
                                                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>{r.reason}</div>
                                                </div>
                                            </div>
                                        ))}

                                        <div className="detail-grid">
                                            <DetailRow icon={ClipboardCheck} label="Cấp bậc" value={policy.details?.role_label} />
                                            <DetailRow icon={CreditCard} label="Hạn mức/ngày" value={formatMoney(policy.details?.daily_limit)} />
                                            <DetailRow icon={CreditCard} label="Số tiền thực tế" value={formatMoney(policy.details?.actual_amount)} highlight />
                                        </div>

                                        {/* Policy checks */}
                                        {policy.checks && typeof policy.checks === 'object' && (
                                            <div className="detail-checks">
                                                <div className="detail-items__title">Kiểm tra chi tiết</div>
                                                {Object.entries(policy.checks).map(([key, passed], i) => (
                                                    <div key={i} className="detail-check-row">
                                                        {passed ? (
                                                            <CheckCircle size={14} style={{ color: 'var(--color-success)' }} />
                                                        ) : (
                                                            <XCircle size={14} style={{ color: 'var(--color-danger)' }} />
                                                        )}
                                                        <span>{CHECK_TRANSLATIONS[key] || key}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* ── Tab: Rủi ro (Fraud Detection) ── */}
                                {activeTab === 'fraud' && (
                                    <div className="modal-tab-content">
                                        {fraud.fraudScore !== undefined && fraud.fraudScore !== null ? (
                                            <>
                                                {(() => {
                                                    const score = Number(fraud.fraudScore) || 0;
                                                    const risk = expense.riskAssessment || {
                                                        score,
                                                        level: score >= 40 ? 'HIGH' : score > 0 ? 'ATTENTION' : 'NORMAL',
                                                        statusLabel: score >= 40 ? 'Cảnh báo bất thường' : score > 0 ? 'Một số trường thông tin cần đối chiếu' : 'Hóa đơn bình thường',
                                                        description: score >= 40 ? 'Cần kiểm tra kỹ các cảnh báo bên dưới trước khi phê duyệt.' : score > 0 ? 'Vui lòng đối chiếu thêm thông tin trên hóa đơn gốc.' : 'Không phát hiện dấu hiệu chỉnh sửa hay gian lận.',
                                                    };
                                                    const isHigh = risk.level === 'HIGH';
                                                    const isAttention = risk.level === 'ATTENTION';
                                                    return (
                                                        <div style={{
                                                            padding: '16px', borderRadius: '12px', marginBottom: '20px',
                                                            display: 'flex', alignItems: 'center', gap: '16px',
                                                            background: isHigh ? 'var(--color-danger-bg)' : isAttention ? 'var(--color-warning-bg)' : 'rgba(16, 185, 129, 0.08)',
                                                        }}>
                                                            <div style={{
                                                                width: '60px', height: '60px', borderRadius: '50%', flexShrink: 0,
                                                                background: isHigh ? 'var(--color-danger)' : isAttention ? 'var(--color-warning)' : '#10b981',
                                                                color: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                                                lineHeight: 1.05,
                                                            }}>
                                                                <span style={{ fontSize: '19px', fontWeight: 700 }}>{risk.score}</span>
                                                                <span style={{ fontSize: '10px', opacity: 0.85 }}>/100</span>
                                                            </div>
                                                            <div>
                                                                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text)' }}>
                                                                    {risk.statusLabel}
                                                                </div>
                                                                <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                                                                    {risk.description}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })()}

                                                {fraud.fraudFlags && Array.isArray(fraud.fraudFlags) && fraud.fraudFlags.length > 0 ? (
                                                    <div className="detail-items">
                                                        <div className="detail-items__title" style={{ color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <AlertTriangle size={14} /> Cảnh báo chi tiết ({fraud.fraudFlags.length})
                                                        </div>
                                                        {fraud.fraudFlags.map((flag, idx) => {
                                                            const parsed = parseFraudFlag(flag);
                                                            return (
                                                                <div key={idx} style={{
                                                                    padding: '10px 14px', background: 'rgba(239, 68, 68, 0.05)',
                                                                    borderLeft: '3px solid var(--color-danger)', borderRadius: '0 8px 8px 0',
                                                                    marginBottom: '8px', fontSize: '13px', color: 'var(--color-text)',
                                                                    lineHeight: '1.5', display: 'flex', flexDirection: 'column', gap: 4,
                                                                }}>
                                                                    {parsed.source && (
                                                                        <span style={{
                                                                            fontSize: 11, fontWeight: 600,
                                                                            color: parsed.source === 'AI Gemini' ? 'var(--color-primary)' : '#B45309',
                                                                            textTransform: 'uppercase', letterSpacing: 0.3,
                                                                        }}>
                                                                            {parsed.source}
                                                                        </span>
                                                                    )}
                                                                    <span>{parsed.text}</span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div style={{ textAlign: 'center', padding: '18px 0', color: 'var(--color-text-muted)' }}>
                                                        <CheckCircle size={28} style={{ color: '#10b981', opacity: 0.7, marginBottom: '6px' }} />
                                                        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Không ghi nhận cảnh báo chi tiết nào.</div>
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <div className="empty-state" style={{ padding: 32 }}>
                                                <div className="empty-state__icon"><ShieldAlert size={40} strokeWidth={1} /></div>
                                                <div className="empty-state__text">Chưa có dữ liệu đánh giá rủi ro</div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* ── Tab: Đối soát Blockchain ── */}
                                {activeTab === 'blockchain' && (
                                    <div className="modal-tab-content">
                                        {isBlockchainSuccess ? (
                                            <>
                                                {(() => {
                                                    const l2Block = onChainProof?.l2BlockNumber ?? blockchain.blockNumber;
                                                    const l1Block = onChainProof?.l1FinalizedBlock;
                                                    const isFinalized = onChainProof?.isFinalizedOnL1;
                                                    const recipientWallet = onChainProof?.recipientWallet || expense.user?.walletAddress;
                                                    const submitHash = blockchain.submitTxHash || onChainProof?.submitTxHash;
                                                    const shortAddr = (a) => a ? `${a.slice(0, 6)}...${a.slice(-4)}` : '—';
                                                    const shortHash = (h) => h ? `${h.slice(0, 10)}...${h.slice(-8)}` : '—';

                                                    return (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                                            {/* 1. Thanh trạng thái gọn */}
                                                            <div className="detail-blockchain-status" style={{ padding: '12px 14px' }}>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                                    <CheckCircle size={18} style={{ color: '#065f46', flexShrink: 0 }} />
                                                                    <div>
                                                                        <div style={{ fontWeight: 600, color: '#065f46', fontSize: 13.5 }}>
                                                                            Hoàn ứng thành công · Linea Sepolia (L2)
                                                                        </div>
                                                                        <div style={{ fontSize: 11.5, color: 'rgba(6, 95, 70, 0.8)' }}>
                                                                            {isFinalized === true
                                                                                ? `Đã chốt Batch lên Ethereum L1 (Mốc #${l1Block})`
                                                                                : isFinalized === false
                                                                                    ? `Đã xác nhận L2 • Chờ gom Batch L1 (Mốc #${l1Block})`
                                                                                    : 'Đang đồng bộ trạng thái mạng Linea'}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="blockchain-copy-btn"
                                                                    onClick={() => verifyBlockchainProof(expense.id)}
                                                                    disabled={verifyingProof}
                                                                    title="Kiểm tra lại trạng thái mới nhất từ Blockchain"
                                                                >
                                                                    <RefreshCw size={12} className={verifyingProof ? 'spinner-icon' : ''} />
                                                                    <span>{verifyingProof ? 'Đang kiểm tra...' : 'Làm mới'}</span>
                                                                </button>
                                                            </div>

                                                            {/* 2. Dòng tiền trực quan: Quỹ -> Ví nhân viên */}
                                                            <div style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                gap: 12,
                                                                flexWrap: 'wrap',
                                                                padding: '12px 14px',
                                                                borderRadius: 10,
                                                                border: '1px solid var(--color-border)',
                                                                background: 'rgba(248, 250, 252, 0.7)',
                                                            }}>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13 }}>
                                                                    <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>Quỹ Smart Contract</span>
                                                                    <span style={{ color: '#0f766e', fontWeight: 700, background: 'rgba(16,185,129,0.12)', padding: '2px 8px', borderRadius: 999 }}>
                                                                        → +{Math.floor(expense.amount || 0).toLocaleString('vi-VN')} vVND →
                                                                    </span>
                                                                    <span style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--color-text)' }} title={recipientWallet || ''}>
                                                                        {recipientWallet ? shortAddr(recipientWallet) : 'Ví nhân viên'}
                                                                    </span>
                                                                </div>
                                                                {recipientWallet && (
                                                                    <a
                                                                        href={getTokenTransfersUrl(recipientWallet)}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="blockchain-copy-btn"
                                                                        style={{ color: '#2b9e9e', textDecoration: 'none', fontWeight: 600 }}
                                                                    >
                                                                        <ExternalLink size={12} /> Lịch sử ví vVND
                                                                    </a>
                                                                )}
                                                            </div>

                                                            {/* 3. Lưới 4 thông số chính */}
                                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                                                                <div style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                                                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 4 }}>Block L2 (Linea)</div>
                                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                                                        <strong style={{ fontFamily: 'monospace', fontSize: 13 }}>
                                                                            {l2Block != null ? `#${l2Block}` : (verifyingProof ? 'Đang tải...' : '—')}
                                                                        </strong>
                                                                        {l2Block != null && (
                                                                            <a href={getBlockUrl(l2Block)} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11.5, color: '#2b9e9e', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                                                                Xem Block <ExternalLink size={11} />
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                <div style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                                                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 4 }}>Batch Rollup & L1</div>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
                                                                        <a href={getBatchesUrl()} target="_blank" rel="noopener noreferrer" style={{ color: '#2b9e9e', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                                                            <Layers size={12} /> Batches L2 <ExternalLink size={11} />
                                                                        </a>
                                                                        <a href={getL1RollupUrl(onChainProof?.l1RollupContract)} target="_blank" rel="noopener noreferrer" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                                                            L1 Rollup <ExternalLink size={11} />
                                                                        </a>
                                                                    </div>
                                                                </div>

                                                                <div style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                                                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 4 }}>Mã phiếu Smart Contract</div>
                                                                    <strong style={{ fontFamily: 'monospace', fontSize: 13 }}>
                                                                        {blockchain.blockchainId != null ? `#${blockchain.blockchainId}` : '—'}
                                                                    </strong>
                                                                </div>

                                                                <div style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                                                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 4 }}>Phí Gas / Thời gian</div>
                                                                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                                                                        {blockchain.gasUsed ? `${Number(blockchain.gasUsed).toLocaleString('vi-VN')} gas` : '—'}
                                                                        {onChainProof?.l2Timestamp && (
                                                                            <span style={{ fontWeight: 400, color: 'var(--color-text-muted)', marginLeft: 6 }}>
                                                                                · {new Date(onChainProof.l2Timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* 4. Mã giao dịch & Hash rút gọn */}
                                                            <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: '4px 12px' }}>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--color-border-light, #f1f5f9)', gap: 8, flexWrap: 'wrap' }}>
                                                                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>TX Giải ngân</span>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                                        <code style={{ fontSize: 12 }}>{shortHash(blockchain.txHash)}</code>
                                                                        <button type="button" className="blockchain-copy-btn" onClick={() => handleCopy(blockchain.txHash, 'tx')}>
                                                                            {copiedField === 'tx' ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                                                                        </button>
                                                                        <a href={getTxUrl(blockchain.txHash)} target="_blank" rel="noopener noreferrer" className="blockchain-copy-btn" style={{ color: '#2b9e9e', textDecoration: 'none', fontWeight: 600 }}>
                                                                            <ExternalLink size={12} /> Lineascan
                                                                        </a>
                                                                    </div>
                                                                </div>

                                                                {submitHash && submitHash !== blockchain.txHash && (
                                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--color-border-light, #f1f5f9)', gap: 8, flexWrap: 'wrap' }}>
                                                                        <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>TX Ghi nhận đơn</span>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                                            <code style={{ fontSize: 12 }}>{shortHash(submitHash)}</code>
                                                                            <button type="button" className="blockchain-copy-btn" onClick={() => handleCopy(submitHash, 'submitTx')}>
                                                                                {copiedField === 'submitTx' ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                                                                            </button>
                                                                            <a href={getTxUrl(submitHash)} target="_blank" rel="noopener noreferrer" className="blockchain-copy-btn" style={{ color: '#2b9e9e', textDecoration: 'none', fontWeight: 600 }}>
                                                                                <ExternalLink size={12} /> Lineascan
                                                                            </a>
                                                                        </div>
                                                                    </div>
                                                                )}

                                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', gap: 8, flexWrap: 'wrap' }}>
                                                                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>SHA-256 Hóa đơn</span>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                                        <code style={{ fontSize: 12 }}>{expense.invoiceHash ? shortHash(expense.invoiceHash) : '—'}</code>
                                                                        {expense.invoiceHash && (
                                                                            <button type="button" className="blockchain-copy-btn" onClick={() => handleCopy(expense.invoiceHash, 'hash')}>
                                                                                {copiedField === 'hash' ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                            </>
                                        ) : isBlockchainFailed ? (
                                            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                                                <XCircle size={44} style={{ color: 'var(--color-danger)', opacity: 0.8, marginBottom: 12 }} />
                                                <div style={{ fontWeight: 600, color: 'var(--color-danger)', fontSize: 16, marginBottom: 8 }}>
                                                    Ghi nhận Blockchain chưa hoàn tất
                                                </div>
                                                {blockchain.errorMessage && (
                                                    <div style={{
                                                        fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 14,
                                                        background: 'var(--color-danger-bg)', padding: '10px 14px', borderRadius: 8,
                                                        maxWidth: 440, margin: '0 auto 14px'
                                                    }}>
                                                        {blockchain.errorMessage}
                                                    </div>
                                                )}
                                                <div style={{ fontSize: 13, color: 'var(--color-text-muted)', maxWidth: 400, margin: '0 auto', lineHeight: 1.6 }}>
                                                    Quản trị viên hoặc Kế toán có thể bấm nút <strong>"Thử lại"</strong> trong danh sách Duyệt chi phí để thực hiện lại lệnh hoàn ứng on-chain.
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="blockchain-empty-box">
                                                <div className="blockchain-empty-icon">
                                                    <Link2 size={26} />
                                                </div>
                                                <h3 className="blockchain-empty-title">
                                                    Chưa ghi nhận trên Blockchain
                                                </h3>
                                                <p className="blockchain-empty-desc">
                                                    {expense.status === 'REJECTED'
                                                        ? 'Hóa đơn này đã bị từ chối phê duyệt nên hệ thống không tạo giao dịch giải ngân trên Blockchain.'
                                                        : expense.status === 'APPROVED'
                                                            ? 'Hóa đơn đã được phê duyệt hợp lệ. Lệnh chuyển token hoàn ứng on-chain sẽ được xử lý khi ví Web3 của nhân viên sẵn sàng.'
                                                            : 'Khi Quản lý hoặc Kế toán phê duyệt hóa đơn này, hệ thống Smart Contract sẽ tự động kích hoạt giao dịch và giải ngân token vVND về ví của nhân viên.'
                                                    }
                                                </p>
                                                <div className="blockchain-empty-badge">
                                                    <Shield size={13} style={{ color: '#2b9e9e' }} />
                                                    <span>Tự động đối soát on-chain qua Hợp đồng thông minh</span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Image Preview Modal */}
            {
                showImagePreview && imageUrl && (
                    <ImagePreviewModal
                        src={imageUrl}
                        alt="Hóa đơn"
                        onClose={() => setShowImagePreview(false)}
                    />
                )
            }
        </>);
}

function DetailRow({ icon: Icon, label, value, highlight, mono, subtext }) {
    return (
        <div className="detail-row">
            <div className="detail-row__label">
                <Icon size={14} /> {label}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                <span className={`detail-row__value ${highlight ? 'detail-row__value--highlight' : ''} ${mono ? 'detail-row__value--mono' : ''}`}>
                    {value || '—'}
                </span>
                {subtext && (
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{subtext}</span>
                )}
            </div>
        </div>
    );
}
