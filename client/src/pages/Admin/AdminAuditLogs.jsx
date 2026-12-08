/**
 * AdminAuditLogs.jsx — Nhật ký hoạt động hệ thống (tách riêng ra Navigation chính của Admin)
 */

import { useState, useEffect, useMemo } from 'react';
import { adminAPI } from '../../api/client.js';
import { History, Search, X, ShieldCheck, RefreshCw } from 'lucide-react';
import Pagination, { usePagination } from '../../components/Pagination/Pagination.jsx';

const ACTION_META = {
    APPROVE_EXPENSE: { label: 'Duyệt chi phí', badge: 'badge-success' },
    RETRY_EXPENSE_BLOCKCHAIN: { label: 'Thử lại Blockchain', badge: 'badge-info' },
    REJECT_EXPENSE: { label: 'Từ chối chi phí', badge: 'badge-danger' },
    UPDATE_POLICY: { label: 'Cập nhật hạn mức', badge: 'badge-warning' },
    CREATE_USER: { label: 'Tạo tài khoản', badge: 'badge-info' },
    DELETE_USER: { label: 'Xóa tài khoản', badge: 'badge-danger' },
    ADD_DOMAIN_WHITELIST: { label: 'Thêm domain SSO', badge: 'badge-info' },
    TOGGLE_DOMAIN_WHITELIST: { label: 'Bật/tắt domain SSO', badge: 'badge-warning' },
    REMOVE_DOMAIN_WHITELIST: { label: 'Xóa domain SSO', badge: 'badge-danger' },
};

const STATUS_LABELS = {
    APPROVED: 'Đã duyệt',
    REIMBURSED: 'Đã hoàn ứng',
    REJECTED: 'Bị từ chối',
    PENDING: 'Chờ duyệt',
};

const DETAIL_LABELS = {
    amount: 'Số tiền',
    newStatus: 'Trạng thái mới',
    reason: 'Lý do',
    role: 'Vai trò',
    dailyLimit: 'Hạn mức ngày',
    perInvoiceLimit: 'Hạn mức hóa đơn',
    totalPerTripLimit: 'Hạn mức chuyến',
    domain: 'Tên miền',
    active: 'Trạng thái',
};

function formatDetails(details) {
    if (!details || typeof details !== 'object') return '—';
    const entries = Object.entries(details).filter(([, v]) => v != null && v !== '');
    if (entries.length === 0) return '—';
    return entries.map(([key, value]) => {
        const label = DETAIL_LABELS[key] || key;
        if (['amount', 'dailyLimit', 'perInvoiceLimit', 'totalPerTripLimit'].includes(key)) {
            return `${label}: ${Number(value).toLocaleString('vi-VN')}đ`;
        }
        if (key === 'newStatus') {
            return `${label}: ${STATUS_LABELS[value] || value}`;
        }
        if (key === 'active') {
            return `${label}: ${value ? 'Đang bật' : 'Tạm tắt'}`;
        }
        return `${label}: ${value}`;
    }).join(' · ');
}

export default function AdminAuditLogs() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState('');
    const [actionFilter, setActionFilter] = useState('');
    const [page, setPage] = useState(1);

    const fetchLogs = async (isManual = false) => {
        if (isManual) setRefreshing(true);
        try {
            const res = await adminAPI.auditLogs();
            setLogs(res.data || []);
        } catch (err) {
            console.error('Lỗi tải nhật ký hệ thống:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, []);

    const filteredLogs = useMemo(() => {
        return logs.filter((log) => {
            if (actionFilter && log.action !== actionFilter) return false;
            if (search.trim()) {
                const q = search.toLowerCase();
                const name = (log.user?.name || '').toLowerCase();
                const email = (log.user?.email || '').toLowerCase();
                const detail = formatDetails(log.details).toLowerCase();
                return name.includes(q) || email.includes(q) || detail.includes(q) || log.action.toLowerCase().includes(q);
            }
            return true;
        });
    }, [logs, actionFilter, search]);

    useEffect(() => { setPage(1); }, [actionFilter, search]);

    const { totalPages, getPage } = usePagination(filteredLogs, 12);
    const paginatedLogs = getPage(page);

    if (loading) {
        return <div className="loading-center"><div className="spinner" /></div>;
    }

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <History size={22} aria-hidden="true" color="#0F766E" />
                        Nhật ký hoạt động
                    </h1>
                    <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginTop: 4 }}>
                        Theo dõi lịch sử thao tác quản trị, phê duyệt và thay đổi chính sách
                    </p>
                </div>
                <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => fetchLogs(true)}
                    disabled={refreshing}
                >
                    <RefreshCw size={14} className={refreshing ? 'spin' : ''} aria-hidden="true" />
                    {refreshing ? 'Đang tải...' : 'Làm mới'}
                </button>
            </div>

            <div className="workbench-toolbar">
                <div className="search-field" style={{ flex: 1, minWidth: 240, maxWidth: 400 }}>
                    <Search size={15} className="search-field__icon" aria-hidden="true" />
                    <input
                        className="search-field__input"
                        placeholder="Tìm theo người thực hiện, chi tiết..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ paddingRight: search ? 32 : 12 }}
                    />
                    {search && (
                        <button
                            type="button"
                            aria-label="Xóa tìm kiếm"
                            onClick={() => setSearch('')}
                            style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', color: 'var(--color-text-muted)', display: 'flex' }}
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
                <div className="workbench-toolbar__group">
                    <select
                        className="form-select"
                        value={actionFilter}
                        onChange={(e) => setActionFilter(e.target.value)}
                        style={{ minWidth: 200 }}
                    >
                        <option value="">Tất cả hành động</option>
                        {Object.entries(ACTION_META).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="card">
                {filteredLogs.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-state__icon"><ShieldCheck size={44} strokeWidth={1.5} /></div>
                        <div className="empty-state__text">Chưa có bản ghi nhật ký phù hợp</div>
                    </div>
                ) : (
                    <>
                        <div className="table-responsive">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th style={{ width: 175 }}>Thời gian</th>
                                        <th style={{ width: 185 }}>Hành động</th>
                                        <th style={{ minWidth: 200 }}>Người thực hiện</th>
                                        <th>Chi tiết</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedLogs.map((log) => {
                                        const meta = ACTION_META[log.action] || { label: log.action, badge: 'badge-neutral' };
                                        return (
                                            <tr key={log.id}>
                                                <td className="tabular-nums" style={{ color: 'var(--color-text-muted)', fontSize: 13, whiteSpace: 'nowrap' }}>
                                                    {new Date(log.createdAt).toLocaleString('vi-VN')}
                                                </td>
                                                <td style={{ whiteSpace: 'nowrap' }}>
                                                    <span className={`badge ${meta.badge}`}>{meta.label}</span>
                                                </td>
                                                <td>
                                                    <div style={{ fontWeight: 600 }}>{log.user?.name || 'Hệ thống'}</div>
                                                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{log.user?.email || '—'}</div>
                                                </td>
                                                <td style={{ color: 'var(--color-text-secondary)' }}>
                                                    {formatDetails(log.details)}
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
        </div>
    );
}
