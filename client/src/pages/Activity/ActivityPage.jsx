/**
 * ActivityPage.jsx — Enterprise Vertical Timeline Activity Feed (Employee & Manager)
 */

import { useState, useEffect } from 'react';
import { userAPI } from '../../api/client.js';
import { Activity, FileUp, Check, XCircle, RefreshCw, Link2, Clock, ExternalLink } from 'lucide-react';
import { getTxUrl } from '../../utils/explorer.js';

const TYPE_MAP = {
    SUBMIT: { label: 'Nộp hóa đơn', icon: FileUp, color: '#2563EB', bg: '#EFF6FF' },
    APPROVE: { label: 'Được duyệt', icon: Check, color: '#059669', bg: '#ECFDF5' },
    REJECT: { label: 'Bị từ chối', icon: XCircle, color: '#DC2626', bg: '#FEF2F2' },
    RETRY: { label: 'Xử lý lại', icon: RefreshCw, color: '#D97706', bg: '#FFFBEB' },
    BLOCKCHAIN: { label: 'Giao dịch On-chain', icon: Link2, color: '#0F766E', bg: '#F0FDFA' },
};

export default function ActivityPage() {
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        userAPI.activity()
            .then(res => setActivities(res.data || []))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    const grouped = {};
    activities.forEach(a => {
        const dateKey = new Date(a.timestamp).toLocaleDateString('vi-VN');
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push(a);
    });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="page-header" style={{ marginBottom: 0 }}>
                <div>
                    <h1>Lịch sử hoạt động</h1>
                    <p style={{ color: 'var(--color-text-muted)', fontSize: 13.5, marginTop: 2 }}>
                        Dòng thời gian xử lý hóa đơn và giao dịch ví · <span className="tabular-nums">{activities.length}</span> sự kiện
                    </p>
                </div>
            </div>

            {activities.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <Activity size={44} strokeWidth={1.25} style={{ opacity: 0.35 }} />
                        <div className="empty-state__text">Chưa có hoạt động nào</div>
                    </div>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                    {Object.entries(grouped).map(([date, items]) => (
                        <div key={date}>
                            <div className="section-eyebrow" style={{ marginBottom: 12, paddingLeft: 2 }}>{date}</div>
                            <div style={{ position: 'relative', paddingLeft: 28 }}>
                                {/* Vertical timeline track */}
                                <div
                                    aria-hidden="true"
                                    style={{
                                        position: 'absolute',
                                        left: 10,
                                        top: 8,
                                        bottom: 8,
                                        width: 2,
                                        background: 'var(--color-border)',
                                    }}
                                />

                                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                    {items.map((a, i) => {
                                        const typeInfo = TYPE_MAP[a.type] || { label: a.type, icon: Activity, color: '#64748B', bg: '#F1F5F9' };
                                        const IconComp = typeInfo.icon;
                                        return (
                                            <div key={i} style={{ position: 'relative', display: 'flex', alignItems: 'flex-start' }}>
                                                {/* Timeline node */}
                                                <div
                                                    aria-hidden="true"
                                                    style={{
                                                        position: 'absolute',
                                                        left: -23,
                                                        top: 18,
                                                        width: 12,
                                                        height: 12,
                                                        borderRadius: '50%',
                                                        background: typeInfo.color,
                                                        border: '2px solid var(--color-bg)',
                                                        boxShadow: '0 0 0 1px var(--color-border)',
                                                        zIndex: 1,
                                                    }}
                                                />

                                                <div
                                                    style={{
                                                        flex: 1,
                                                        padding: '13px 16px',
                                                        background: '#FFFFFF',
                                                        border: '1px solid var(--color-border)',
                                                        borderRadius: 10,
                                                        boxShadow: 'var(--shadow-sm)',
                                                        display: 'flex',
                                                        gap: 12,
                                                        alignItems: 'center',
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
                                                        <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--color-text)' }}>
                                                            {a.description}
                                                        </div>
                                                        {a.txHash && (
                                                            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 3, fontFamily: 'var(--font-mono)' }}>
                                                                TX:{' '}
                                                                <a
                                                                    href={getTxUrl(a.txHash)}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    style={{ color: 'var(--color-primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                                                >
                                                                    <span>{a.txHash.substring(0, 12)}...{a.txHash.substring(a.txHash.length - 6)}</span>
                                                                    <ExternalLink size={11} aria-hidden="true" />
                                                                </a>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                        <Clock size={12} aria-hidden="true" />
                                                        <span>{new Date(a.timestamp).toLocaleTimeString('vi-VN')}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
