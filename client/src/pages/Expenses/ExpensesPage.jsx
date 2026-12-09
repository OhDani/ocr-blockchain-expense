/**
 * ExpensesPage.jsx — Lịch sử chi phí (với tìm kiếm + lọc)
 */

import { useState, useEffect, useMemo } from 'react';
import { expenseAPI } from '../../api/client.js';
import { FileText, Eye, Search, AlertCircle, AlertTriangle, Trash2, X, Link2, Loader2 } from 'lucide-react';
import ExpenseDetailModal from '../../components/ExpenseDetailModal/ExpenseDetailModal.jsx';
import Pagination, { usePagination } from '../../components/Pagination/Pagination.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getCategoryLabel } from '../../utils/categoryHelper.js';

const STATUS_MAP = {
    PENDING: { label: 'Chờ duyệt', className: 'badge-warning' },
    APPROVED: { label: 'Đã duyệt', className: 'badge-info' },
    REJECTED: { label: 'Từ chối', className: 'badge-danger' },
    REIMBURSED: { label: 'Đã hoàn ứng', className: 'badge-success' },
};

export default function ExpensesPage() {
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState(null);
    const [selectedTab, setSelectedTab] = useState('info');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [appealModal, setAppealModal] = useState(null); // { id, invoiceType, amount, destination }
    const [appealText, setAppealText] = useState('');
    const [appealError, setAppealError] = useState('');
    const [appealLoading, setAppealLoading] = useState(false);
    const [deleteTargetExpense, setDeleteTargetExpense] = useState(null);
    const [deletingExpense, setDeletingExpense] = useState(false);
    const [page, setPage] = useState(1);
    const toast = useToast();

    const fetchExpenses = () => {
        expenseAPI.list()
            .then((res) => setExpenses(res.data))
            .catch(console.error)
            .finally(() => setLoading(false));
    };

    useEffect(() => { fetchExpenses(); }, []);

    const openAppealModal = (exp) => {
        setAppealModal({
            id: exp.id,
            invoiceType: exp.invoiceType,
            amount: exp.amount,
            destination: exp.trip?.destination || '',
        });
        setAppealText('');
        setAppealError('');
    };

    const closeAppealModal = () => {
        if (appealLoading) return;
        setAppealModal(null);
        setAppealText('');
        setAppealError('');
    };

    const handleAppeal = async (e) => {
        e.preventDefault();
        if (!appealModal) return;
        const cleanNote = appealText.trim();
        if (!cleanNote) {
            setAppealError('Vui lòng nhập lý do khiếu nại.');
            return;
        }
        if (cleanNote.length < 5) {
            setAppealError('Lý do khiếu nại cần ít nhất 5 ký tự để quản trị viên có đủ cơ sở xem xét.');
            return;
        }
        setAppealError('');
        setAppealLoading(true);
        try {
            await expenseAPI.appeal(appealModal.id, cleanNote);
            toast('Khiếu nại đã gửi! Đơn sẽ được xem lại.', 'success');
            setAppealModal(null);
            setAppealText('');
            setAppealError('');
            fetchExpenses();
        } catch (err) {
            const msg = err.message || 'Gửi khiếu nại thất bại';
            setAppealError(msg);
            toast(msg, 'error');
        } finally {
            setAppealLoading(false);
        }
    };

    const confirmDeleteExpense = async () => {
        if (!deleteTargetExpense) return;
        setDeletingExpense(true);
        try {
            await expenseAPI.remove(deleteTargetExpense.id);
            toast('Đã xóa chi phí', 'success');
            setDeleteTargetExpense(null);
            fetchExpenses();
        } catch (err) {
            toast(err.message || 'Xóa thất bại', 'error');
        } finally {
            setDeletingExpense(false);
        }
    };

    // Client-side filtering
    const filtered = useMemo(() => {
        let result = expenses;
        if (statusFilter) {
            result = result.filter((e) => e.status === statusFilter);
        }
        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter((e) =>
                (e.invoiceType || '').toLowerCase().includes(q) ||
                (e.trip?.destination || '').toLowerCase().includes(q) ||
                (e.amount + '').includes(q)
            );
        }
        return result;
    }, [expenses, search, statusFilter]);

    // Reset page when filters change
    useEffect(() => { setPage(1); }, [search, statusFilter]);

    const { totalPages, getPage } = usePagination(filtered, 10);
    const paginatedExpenses = getPage(page);

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    return (
        <div>
            <div className="page-header">
                <h1>Lịch sử chi phí</h1>
            </div>

            {/* Search & Filter Toolbar */}
            <div className="workbench-toolbar">
                <div className="search-field" style={{ flex: 1, minWidth: 240, maxWidth: 420 }}>
                    <Search size={15} className="search-field__icon" aria-hidden="true" />
                    <input
                        className="search-field__input"
                        placeholder="Tìm kiếm theo loại chi, điểm đến..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ paddingRight: search ? 32 : 12 }}
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            style={{
                                position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                                background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                                color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
                            }}
                            title="Xóa tìm kiếm"
                            aria-label="Xóa tìm kiếm"
                        >
                            <X size={14} aria-hidden="true" />
                        </button>
                    )}
                </div>
                <div className="segmented-tabs">
                    {['', 'PENDING', 'APPROVED', 'REJECTED', 'REIMBURSED'].map((f) => (
                        <button
                            key={f}
                            type="button"
                            className={`segmented-tab ${statusFilter === f ? 'segmented-tab--active' : ''}`}
                            onClick={() => setStatusFilter(f)}
                        >
                            {f === '' ? 'Tất cả' : STATUS_MAP[f]?.label}
                        </button>
                    ))}
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <div className="empty-state__icon"><FileText size={48} strokeWidth={1} /></div>
                        <div className="empty-state__text">
                            {expenses.length > 0 ? 'Không tìm thấy chi phí phù hợp' : 'Chưa có chi phí nào'}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="card">
                    <div className="table-responsive">
                        <table className="data-table" style={{ minWidth: 940 }}>
                            <thead>
                                <tr>
                                    <th style={{ minWidth: 150 }}>Loại hóa đơn</th>
                                    <th style={{ minWidth: 115 }}>Số tiền</th>
                                    <th style={{ minWidth: 135 }}>Trạng thái</th>
                                    <th style={{ minWidth: 125 }}>Policy</th>
                                    <th style={{ minWidth: 160 }}>Chuyến</th>
                                    <th style={{ minWidth: 110 }}>Ngày</th>
                                    <th style={{ width: 92, minWidth: 92, textAlign: 'center', paddingLeft: 8, paddingRight: 8 }}></th>
                                    <th style={{ width: 56, minWidth: 56, paddingLeft: 4 }}></th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedExpenses.map((exp) => {
                                    const status = STATUS_MAP[exp.status] || STATUS_MAP.PENDING;
                                    const hasChainTx = Boolean(exp.blockchainTx?.txHash && exp.blockchainTx.txHash !== 'FAILED');
                                    return (
                                        <tr key={exp.id} style={{ cursor: 'pointer' }} onClick={() => { setSelectedTab('info'); setSelectedId(exp.id); }}>
                                            <td style={{ whiteSpace: 'nowrap' }}>{getCategoryLabel(exp.invoiceType)}</td>
                                            <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{exp.amount.toLocaleString('vi-VN')}đ</td>
                                            <td style={{ whiteSpace: 'nowrap' }}><span className={`badge ${status.className}`}>{status.label}</span></td>
                                            <td style={{ whiteSpace: 'nowrap' }}>
                                                {(() => {
                                                    const pc = exp.policyCheck;
                                                    const isDup = pc?.status === 'DUPLICATE' || pc?.checks?.duplicate_ok === false || Boolean(pc?.details?.duplicate_info);
                                                    const pStatus = isDup ? 'DUPLICATE' : (pc?.status || exp.policyStatus);
                                                    const badgeClass = pStatus === 'VALID' ? 'badge-success' :
                                                        pStatus === 'OVER_BUDGET' ? 'badge-warning' :
                                                            pStatus ? 'badge-danger' : 'badge-neutral';
                                                    const label = pStatus === 'VALID' ? 'Hợp lệ' :
                                                        pStatus === 'DUPLICATE' ? 'Trùng lặp' :
                                                            pStatus === 'OVER_BUDGET' ? 'Vượt hạn mức' :
                                                                pStatus === 'INVALID_TAX_ID' ? 'MST lỗi' :
                                                                    pStatus === 'INVALID_DATA' ? 'Không hợp lệ' : '—';
                                                    return <span className={`badge ${badgeClass}`}>{label}</span>;
                                                })()}
                                            </td>
                                            <td>{exp.trip?.destination || '—'}</td>
                                            <td style={{ color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                                                {new Date(exp.createdAt).toLocaleDateString('vi-VN')}
                                            </td>
                                            <td style={{ textAlign: 'center', paddingLeft: 8, paddingRight: 8 }} onClick={(e) => e.stopPropagation()}>
                                                <div style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                                                    <button
                                                        className="btn btn-sm btn-secondary"
                                                        style={{ padding: '6px 10px' }}
                                                        onClick={() => { setSelectedTab('info'); setSelectedId(exp.id); }}
                                                        title="Xem chi tiết"
                                                    >
                                                        <Eye size={14} />
                                                    </button>
                                                    {hasChainTx && (
                                                        <button
                                                            className="btn btn-sm btn-secondary"
                                                            style={{ padding: '6px 8px', color: '#2b9e9e' }}
                                                            onClick={() => { setSelectedTab('blockchain'); setSelectedId(exp.id); }}
                                                            title={exp.blockchainTx?.blockNumber
                                                                ? `Kiểm tra giao dịch Block #${exp.blockchainTx.blockNumber}`
                                                                : 'Kiểm tra dòng tiền & Block/Batch trên Blockchain'}
                                                        >
                                                            <Link2 size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                            <td style={{ paddingLeft: 4 }} onClick={(e) => e.stopPropagation()}>
                                                <div style={{ display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'flex-start' }}>
                                                    {exp.status === 'PENDING' && (
                                                        <button
                                                            className="btn btn-sm"
                                                            style={{ padding: '6px 10px', background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none' }}
                                                            onClick={() => setDeleteTargetExpense(exp)}
                                                            title="Xóa"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                    {exp.status === 'REJECTED' && !exp.appealNote && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm"
                                                            style={{ padding: '6px 10px', background: 'var(--color-warning)', color: 'white', border: 'none' }}
                                                            onClick={() => openAppealModal(exp)}
                                                            title="Khiếu nại chi phí"
                                                            aria-label="Khiếu nại chi phí"
                                                        >
                                                            <AlertCircle size={14} aria-hidden="true" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
                </div>
            )}

            {/* Detail Modal */}
            {selectedId && (
                <ExpenseDetailModal
                    expenseId={selectedId}
                    initialTab={selectedTab}
                    onClose={() => setSelectedId(null)}
                />
            )}
            {/* Appeal Modal */}
            {appealModal && (
                <div className="modal-overlay" onClick={closeAppealModal}>
                    <div
                        className="modal-content"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="appeal-modal-title"
                        onClick={(e) => e.stopPropagation()}
                        style={{ maxWidth: 480 }}
                    >
                        <div className="modal-header">
                            <h2 id="appeal-modal-title" className="modal-header__title">Khiếu nại chi phí</h2>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={closeAppealModal}
                                disabled={appealLoading}
                                aria-label="Đóng hộp thoại"
                            >
                                <X size={18} aria-hidden="true" />
                            </button>
                        </div>
                        <form className="modal-body" onSubmit={handleAppeal} noValidate>
                            <div
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: 'var(--radius-sm)',
                                    background: 'var(--color-bg)',
                                    border: '1px solid var(--color-border)',
                                    marginBottom: 14,
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 12,
                                    fontSize: 13,
                                }}
                            >
                                <span style={{ color: 'var(--color-text-secondary)' }}>
                                    <strong>{getCategoryLabel(appealModal.invoiceType)}</strong>
                                    {appealModal.destination ? ` · ${appealModal.destination}` : ''}
                                </span>
                                <strong className="tabular-nums" style={{ color: 'var(--color-text)', whiteSpace: 'nowrap' }}>
                                    {(appealModal.amount || 0).toLocaleString('vi-VN')}đ
                                </strong>
                            </div>

                            <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 14, lineHeight: 1.5 }}>
                                Đơn sẽ được chuyển lại trạng thái <strong>Chờ duyệt</strong> để quản trị viên xem xét lại.
                            </p>

                            <div className="form-group" style={{ marginBottom: 16 }}>
                                <label htmlFor="appeal-reason">
                                    Lý do khiếu nại <span className="required-star">*</span>
                                </label>
                                <textarea
                                    id="appeal-reason"
                                    className="form-input"
                                    placeholder="Ví dụ: Số tiền đã được trưởng phòng phê duyệt trước khi đi công tác..."
                                    value={appealText}
                                    onChange={(e) => {
                                        setAppealText(e.target.value);
                                        if (appealError) setAppealError('');
                                    }}
                                    rows={3}
                                    maxLength={500}
                                    required
                                    autoFocus
                                    style={{ resize: 'vertical' }}
                                />
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 8 }}>
                                    <span style={{ fontSize: 12, color: 'var(--color-danger)' }}>
                                        {appealError || ''}
                                    </span>
                                    <span className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginLeft: 'auto' }}>
                                        {appealText.trim().length}/500
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={closeAppealModal}
                                    disabled={appealLoading}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={!appealText.trim() || appealLoading}
                                >
                                    {appealLoading ? (
                                        <>
                                            <Loader2 size={14} className="spin" aria-hidden="true" />
                                            <span>Đang gửi...</span>
                                        </>
                                    ) : (
                                        'Gửi khiếu nại'
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal xác nhận xóa chi phí */}
            {deleteTargetExpense && (
                <div className="modal-overlay" onClick={() => !deletingExpense && setDeleteTargetExpense(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-danger)' }}>
                                <AlertTriangle size={18} aria-hidden="true" />
                                Xác nhận xóa chi phí
                            </h2>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={() => !deletingExpense && setDeleteTargetExpense(null)}
                                aria-label="Đóng"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn xóa hóa đơn chi phí{' '}
                                <strong>{getCategoryLabel(deleteTargetExpense.invoiceType)}</strong>{' '}
                                với số tiền <strong>{Number(deleteTargetExpense.amount || 0).toLocaleString('vi-VN')}đ</strong>?
                            </p>
                            {deleteTargetExpense.trip?.destination && (
                                <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--color-text-muted)' }}>
                                    Chuyến công tác: <strong>{deleteTargetExpense.trip.destination}</strong>
                                </p>
                            )}
                            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                                Hành động này không thể hoàn tác.
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setDeleteTargetExpense(null)}
                                    disabled={deletingExpense}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={confirmDeleteExpense}
                                    disabled={deletingExpense}
                                >
                                    <Trash2 size={14} aria-hidden="true" />
                                    {deletingExpense ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
