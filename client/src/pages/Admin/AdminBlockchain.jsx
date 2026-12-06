/**
 * AdminBlockchain.jsx — Sổ cái giao dịch Blockchain (Admin only)
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAPI } from '../../api/client.js';
import {
    Link2, Hash, Fuel, Clock, CheckCircle, XCircle,
    ArrowLeft, ExternalLink, Eye, Copy, Check,
} from 'lucide-react';
import Pagination, { usePagination } from '../../components/Pagination/Pagination.jsx';
import ExpenseDetailModal from '../../components/ExpenseDetailModal/ExpenseDetailModal.jsx';
import { getTxUrl, getBlockUrl, getBatchesUrl, getTokenTransfersUrl } from '../../utils/explorer.js';
import { getCategoryLabel } from '../../utils/categoryHelper.js';

export default function AdminBlockchain() {
    const navigate = useNavigate();
    const [txs, setTxs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [selectedExpenseId, setSelectedExpenseId] = useState(null);
    const [copiedHash, setCopiedHash] = useState(null);

    useEffect(() => {
        adminAPI.blockchain()
            .then((res) => setTxs(res.data || []))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const handleCopy = (e, hash) => {
        e.stopPropagation();
        if (!hash) return;
        navigator.clipboard.writeText(hash);
        setCopiedHash(hash);
        setTimeout(() => setCopiedHash(null), 2000);
    };

    const filteredTxs = statusFilter
        ? txs.filter((t) => (statusFilter === 'SUCCESS' ? t.status === 'SUCCESS' : t.status !== 'SUCCESS'))
        : txs;

    const { totalPages, getPage } = usePagination(filteredTxs, 10);
    const paginatedTxs = getPage(page);

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    const successCount = txs.filter((t) => t.status === 'SUCCESS').length;
    const failedCount = txs.filter((t) => t.status !== 'SUCCESS').length;
    const totalGas = txs.reduce((s, t) => s + Number(t.gasUsed || 0), 0);

    return (
        <div>
            <div className="page-header">
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button
                            className="btn btn-sm btn-secondary"
                            onClick={() => navigate('/')}
                            title="Quay lại Bảng quản trị"
                            style={{ padding: '6px 10px' }}
                        >
                            <ArrowLeft size={16} />
                        </button>
                        <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Link2 size={24} color="#7c6cf0" /> Sổ cái giao dịch Blockchain
                        </h1>
                    </div>
                    <p style={{ color: 'var(--color-text-muted)', fontSize: 13, margin: '4px 0 0 44px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span>Lịch sử ghi nhận và giải ngân on-chain trên Linea Sepolia L2 · {txs.length} giao dịch</span>
                        <a
                            href={getBatchesUrl()}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#2b9e9e', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                        >
                            <ExternalLink size={12} /> Xem Batches L2 trên Lineascan
                        </a>
                    </p>
                </div>
            </div>

            {/* Thống kê nhanh */}
            <div className="stats-grid" style={{ marginBottom: 24 }}>
                <div className="stat-card">
                    <div className="stat-card__icon" style={{ background: 'rgba(43,158,158,0.1)', color: '#2b9e9e' }}>
                        <Hash size={20} />
                    </div>
                    <div className="stat-card__label">Tổng giao dịch</div>
                    <div className="stat-card__value">{txs.length}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-card__icon" style={{ background: 'rgba(52,211,153,0.12)', color: '#10b981' }}>
                        <CheckCircle size={20} />
                    </div>
                    <div className="stat-card__label">Thành công</div>
                    <div className="stat-card__value">{successCount}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-card__icon" style={{ background: 'rgba(239,68,68,0.12)', color: '#ef4444' }}>
                        <XCircle size={20} />
                    </div>
                    <div className="stat-card__label">Thất bại / Chờ</div>
                    <div className="stat-card__value">{failedCount}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-card__icon" style={{ background: 'rgba(124,108,240,0.12)', color: '#7c6cf0' }}>
                        <Fuel size={20} />
                    </div>
                    <div className="stat-card__label">Tổng Gas sử dụng</div>
                    <div className="stat-card__value">{totalGas.toLocaleString('vi-VN')}</div>
                </div>
            </div>

            {/* Bộ lọc trạng thái */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
                {[
                    { key: '', label: 'Tất cả' },
                    { key: 'SUCCESS', label: 'Thành công' },
                    { key: 'FAILED', label: 'Thất bại' },
                ].map((f) => (
                    <button
                        key={f.key}
                        onClick={() => { setStatusFilter(f.key); setPage(1); }}
                        style={{
                            padding: '6px 12px',
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: statusFilter === f.key ? 600 : 400,
                            border: statusFilter === f.key ? '1px solid var(--color-primary, #2b9e9e)' : '1px solid var(--color-border-light, #e2e8f0)',
                            background: statusFilter === f.key ? 'rgba(43,158,158,0.1)' : 'rgba(255,255,255,0.6)',
                            color: statusFilter === f.key ? 'var(--color-primary, #2b9e9e)' : 'var(--color-text-muted)',
                            cursor: 'pointer',
                        }}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            {/* Bảng giao dịch */}
            <div className="card">
                {filteredTxs.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-state__icon"><Link2 size={48} strokeWidth={1} /></div>
                        <div className="empty-state__text">Chưa có giao dịch blockchain nào</div>
                    </div>
                ) : (
                    <>
                        <div className="table-responsive">
                            <table className="data-table" style={{ minWidth: 920 }}>
                                <thead>
                                    <tr>
                                        <th style={{ width: 120 }}>Trạng thái</th>
                                        <th style={{ minWidth: 215 }}>Giao dịch · Block L2</th>
                                        <th style={{ minWidth: 190 }}>Nhân viên</th>
                                        <th style={{ width: 125 }}>Số tiền</th>
                                        <th style={{ width: 130 }}>Loại chi phí</th>
                                        <th style={{ width: 155 }}>Thời gian</th>
                                        <th style={{ width: 56 }}></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedTxs.map((tx) => {
                                        const isValidHash = tx.txHash && tx.txHash !== 'FAILED';
                                        return (
                                            <tr
                                                key={tx.id}
                                                style={{ cursor: tx.expenseId ? 'pointer' : 'default' }}
                                                onClick={() => tx.expenseId && setSelectedExpenseId(tx.expenseId)}
                                            >
                                                <td style={{ whiteSpace: 'nowrap' }}>
                                                    {tx.status === 'SUCCESS' ? (
                                                        <span className="badge badge-success">
                                                            <CheckCircle size={12} /> Thành công
                                                        </span>
                                                    ) : (
                                                        <span className="badge badge-danger" title={tx.errorMessage || 'Giao dịch thất bại'}>
                                                            <XCircle size={12} /> Thất bại
                                                        </span>
                                                    )}
                                                </td>
                                                <td onClick={(e) => e.stopPropagation()} style={{ whiteSpace: 'nowrap' }}>
                                                    {isValidHash ? (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                                                <a
                                                                    href={getTxUrl(tx.txHash)}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    style={{
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: 4,
                                                                        fontFamily: 'monospace',
                                                                        fontSize: 12,
                                                                        background: 'rgba(43,158,158,0.08)',
                                                                        color: '#2b9e9e',
                                                                        padding: '3px 8px',
                                                                        borderRadius: 6,
                                                                        fontWeight: 500,
                                                                        textDecoration: 'none',
                                                                    }}
                                                                    title="Mở giao dịch trên Lineascan Sepolia"
                                                                >
                                                                    {tx.txHash.slice(0, 8)}...{tx.txHash.slice(-6)}
                                                                    <ExternalLink size={11} />
                                                                </a>
                                                                <button
                                                                    className="btn btn-sm btn-secondary"
                                                                    style={{ padding: '4px 6px' }}
                                                                    onClick={(e) => handleCopy(e, tx.txHash)}
                                                                    title="Sao chép TX Hash"
                                                                >
                                                                    {copiedHash === tx.txHash ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                                                                </button>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>
                                                                {tx.blockNumber != null && (
                                                                    <a
                                                                        href={getBlockUrl(tx.blockNumber)}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        style={{ color: '#2b9e9e', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                                                        title="Xem Block L2 trên Lineascan"
                                                                    >
                                                                        Block #{tx.blockNumber} <ExternalLink size={10} />
                                                                    </a>
                                                                )}
                                                                {tx.blockchainId != null && (
                                                                    <span>· Phiếu #{tx.blockchainId}</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}>—</span>
                                                    )}
                                                </td>
                                                <td onClick={(e) => e.stopPropagation()}>
                                                    <div style={{ fontWeight: 500, fontSize: 13 }}>{tx.expense?.user?.name || '—'}</div>
                                                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        <span>{tx.expense?.user?.email || ''}</span>
                                                        {tx.expense?.user?.walletAddress && (
                                                            <a
                                                                href={getTokenTransfersUrl(tx.expense.user.walletAddress)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                style={{ color: '#2b9e9e', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 2 }}
                                                                title="Kiểm tra lịch sử token vVND của nhân viên trên Lineascan"
                                                            >
                                                                · Ví vVND <ExternalLink size={10} />
                                                            </a>
                                                        )}
                                                    </div>
                                                </td>
                                                <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                    {tx.expense?.amount != null ? `${Number(tx.expense.amount).toLocaleString('vi-VN')}đ` : '—'}
                                                </td>
                                                <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                                                    {tx.expense?.invoiceType ? getCategoryLabel(tx.expense.invoiceType) : '—'}
                                                </td>
                                                <td style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                        <Clock size={12} />
                                                        {new Date(tx.createdAt).toLocaleString('vi-VN')}
                                                    </span>
                                                </td>
                                                <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                                    {tx.expenseId && (
                                                        <button
                                                            className="btn btn-sm btn-secondary"
                                                            style={{ padding: '6px 10px' }}
                                                            onClick={() => setSelectedExpenseId(tx.expenseId)}
                                                            title="Xem chi tiết phiếu chi"
                                                        >
                                                            <Eye size={14} />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
                    </>
                )}
            </div>

            {selectedExpenseId && (
                <ExpenseDetailModal
                    expenseId={selectedExpenseId}
                    onClose={() => setSelectedExpenseId(null)}
                />
            )}
        </div>
    );
}
