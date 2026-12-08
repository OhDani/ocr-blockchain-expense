/**
 * NotificationsPage.jsx — Enterprise Notification Center
 */

import { useState, useEffect } from 'react';
import { notificationAPI } from '../../api/client.js';
import { Bell, Check, CheckCheck, Clock, DollarSign, FileText, AlertCircle, AlertTriangle } from 'lucide-react';
import ExpenseDetailModal from '../../components/ExpenseDetailModal/ExpenseDetailModal.jsx';

const TYPE_MAP = {
    expense_approved: { icon: Check, color: '#2563EB', bg: '#EFF6FF' },
    expense_rejected: { icon: AlertCircle, color: '#DC2626', bg: '#FEF2F2' },
    expense_reimbursed: { icon: DollarSign, color: '#059669', bg: '#ECFDF5' },
    expense_submitted: { icon: FileText, color: '#D97706', bg: '#FFFBEB' },
    expense_pending: { icon: Clock, color: '#D97706', bg: '#FFFBEB' },
    appeal_received: { icon: AlertTriangle, color: '#D97706', bg: '#FFFBEB' },
};

export default function NotificationsPage() {
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [filter, setFilter] = useState('all'); // 'all' | 'unread'
    const [loading, setLoading] = useState(true);
    const [selectedExpenseId, setSelectedExpenseId] = useState(null);

    const fetchNotifications = async () => {
        try {
            const res = await notificationAPI.list();
            setNotifications(res.data || []);
            setUnreadCount(res.unreadCount || 0);
        } catch (err) {
            console.error('Lỗi tải thông báo:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchNotifications(); }, []);

    const handleReadAll = async () => {
        try {
            await notificationAPI.readAll();
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
            setUnreadCount(0);
        } catch (err) {
            console.error(err);
        }
    };

    const handleRead = async (id) => {
        try {
            await notificationAPI.read(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (err) {
            console.error(err);
        }
    };

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    const visibleList = filter === 'unread' ? notifications.filter(n => !n.isRead) : notifications;

    const grouped = {};
    visibleList.forEach(n => {
        const dateKey = new Date(n.createdAt).toLocaleDateString('vi-VN');
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push(n);
    });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="page-header" style={{ marginBottom: 0 }}>
                <div>
                    <h1>Thông báo hệ thống</h1>
                    <p style={{ color: 'var(--color-text-muted)', fontSize: 13.5, marginTop: 2 }}>
                        {unreadCount > 0 ? `${unreadCount} thông báo chưa đọc` : 'Bạn đã xem tất cả thông báo'}
                    </p>
                </div>
                {unreadCount > 0 && (
                    <button type="button" className="btn btn-secondary" onClick={handleReadAll}>
                        <CheckCheck size={15} aria-hidden="true" /> Đánh dấu tất cả đã đọc
                    </button>
                )}
            </div>

            <div className="workbench-toolbar">
                <div className="segmented-tabs">
                    <button
                        type="button"
                        className={`segmented-tab ${filter === 'all' ? 'segmented-tab--active' : ''}`}
                        onClick={() => setFilter('all')}
                    >
                        Tất cả ({notifications.length})
                    </button>
                    <button
                        type="button"
                        className={`segmented-tab ${filter === 'unread' ? 'segmented-tab--active' : ''}`}
                        onClick={() => setFilter('unread')}
                    >
                        Chưa đọc ({unreadCount})
                    </button>
                </div>
            </div>

            {visibleList.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <Bell size={44} strokeWidth={1.25} style={{ opacity: 0.35 }} />
                        <div className="empty-state__text">
                            {filter === 'unread' ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
                        </div>
                    </div>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {Object.entries(grouped).map(([date, items]) => (
                        <div key={date} className="card">
                            <div className="section-eyebrow" style={{ marginBottom: 14 }}>{date}</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {items.map(n => {
                                    const typeInfo = TYPE_MAP[n.type] || { icon: Bell, color: '#64748B', bg: '#F1F5F9' };
                                    const IconComp = typeInfo.icon;
                                    return (
                                        <div
                                            key={n.id}
                                            onClick={() => {
                                                if (!n.isRead) handleRead(n.id);
                                                if (n.expenseId) setSelectedExpenseId(n.expenseId);
                                            }}
                                            style={{
                                                padding: '13px 16px',
                                                border: '1px solid var(--color-border)',
                                                borderLeft: n.isRead ? '1px solid var(--color-border)' : '3px solid var(--color-primary)',
                                                borderRadius: 10,
                                                display: 'flex',
                                                gap: 14,
                                                alignItems: 'flex-start',
                                                cursor: (!n.isRead || n.expenseId) ? 'pointer' : 'default',
                                                background: n.isRead ? 'var(--color-bg)' : '#FFFFFF',
                                            }}
                                        >
                                            <div style={{
                                                width: 34, height: 34,
                                                borderRadius: 8,
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                background: typeInfo.bg,
                                                color: typeInfo.color,
                                                flexShrink: 0,
                                            }}>
                                                <IconComp size={16} aria-hidden="true" />
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontWeight: n.isRead ? 500 : 700, fontSize: 13.5, color: 'var(--color-text)', marginBottom: 2 }}>
                                                    {n.title}
                                                </div>
                                                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
                                                    {n.message}
                                                </div>
                                                <div className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                    <Clock size={11} aria-hidden="true" />
                                                    <span>{new Date(n.createdAt).toLocaleString('vi-VN')}</span>
                                                </div>
                                            </div>
                                            {!n.isRead && (
                                                <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-primary)', marginTop: 6, flexShrink: 0 }} />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {selectedExpenseId && (
                <ExpenseDetailModal
                    expenseId={selectedExpenseId}
                    onClose={() => setSelectedExpenseId(null)}
                />
            )}
        </div>
    );
}
