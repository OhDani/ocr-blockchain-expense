/**
 * AdminDashboard.jsx — Executive Treasury Command Center
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAPI, expenseAPI } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import ExpenseDetailModal from '../../components/ExpenseDetailModal/ExpenseDetailModal.jsx';
import {
    Wallet, Link2, Clock, CheckCircle, ShieldAlert,
    RefreshCw, ArrowUpRight, TrendingUp, ShieldCheck,
    AlertTriangle, Eye, ChevronRight, Shield, Copy,
    Check, X, Loader2,
} from 'lucide-react';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer,
} from 'recharts';
import './AdminDashboard.css';

const formatVND = (v) => (v != null ? Number(v).toLocaleString('vi-VN') + 'đ' : '—');

const timeAgo = (date) => {
    if (!date) return '—';
    const diff = (Date.now() - new Date(date).getTime()) / 1000;
    if (diff < 60) return 'Vừa xong';
    if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
    return `${Math.floor(diff / 86400)} ngày trước`;
};

const tooltipStyle = {
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
    fontSize: 12.5,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
};

export default function AdminDashboard() {
    const navigate = useNavigate();
    const toast = useToast();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedExpenseId, setSelectedExpenseId] = useState(null);
    const [actionLoadingId, setActionLoadingId] = useState(null);
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectReason, setRejectReason] = useState('');

    const loadData = async (isManualRefresh = false) => {
        if (isManualRefresh) setRefreshing(true);
        try {
            const res = await adminAPI.dashboard();
            setStats(res.data);
        } catch (err) {
            console.error('Lỗi tải dữ liệu Dashboard:', err);
        } finally {
            setLoading(false);
            if (isManualRefresh) setRefreshing(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleQuickApprove = async (item) => {
        setActionLoadingId(item.id);
        try {
            const res = await expenseAPI.approve(item.id);
            toast(res.message || 'Đã phê duyệt & giải ngân on-chain thành công!', 'success');
            await loadData();
        } catch (err) {
            toast(err.message || 'Không thể phê duyệt hóa đơn', 'error');
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleQuickReject = async (e) => {
        e.preventDefault();
        if (!rejectTarget) return;
        setActionLoadingId(rejectTarget.id);
        try {
            await expenseAPI.reject(rejectTarget.id, rejectReason.trim() || 'Không đạt điều kiện phê duyệt');
            toast('Đã từ chối hóa đơn.', 'success');
            setRejectTarget(null);
            setRejectReason('');
            await loadData();
        } catch (err) {
            toast(err.message || 'Không thể từ chối hóa đơn', 'error');
        } finally {
            setActionLoadingId(null);
        }
    };

    if (loading) {
        return (
            <div className="loading-center">
                <div className="spinner" />
            </div>
        );
    }

    if (!stats) {
        return (
            <div className="card" style={{ textAlign: 'center', padding: 48 }}>
                <AlertTriangle size={36} color="var(--color-danger)" style={{ marginBottom: 12 }} />
                <h3>Không thể tải dữ liệu quản trị</h3>
                <p style={{ color: 'var(--color-text-muted)', marginBottom: 16 }}>Vui lòng kiểm tra lại kết nối máy chủ.</p>
                <button type="button" className="btn btn-primary" onClick={() => loadData(true)}>Thử lại</button>
            </div>
        );
    }

    const statusMap = {};
    (stats.byStatus || []).forEach(s => { statusMap[s.status] = s; });
    const pendingCount = statusMap.PENDING?.count || 0;
    const approvedCount = (statusMap.APPROVED?.count || 0) + (statusMap.REIMBURSED?.count || 0);

    const trendChartData = (stats.monthlyTrend || []).map((m) => ({
        name: m.label,
        amount: m.amount,
        count: m.count,
    }));

    const radar = stats.fraudRadar || {
        totalAnalyzed: 0,
        complianceRate: 100,
        lowRiskCount: 0,
        mediumRiskCount: 0,
        highRiskCount: 0,
        duplicateCount: 0,
        outOfScheduleCount: 0,
        prohibitedOrAnomalyCount: 0,
    };

    return (
        <div className="admin-dash">
            {/* Header */}
            <div className="admin-dash__header">
                <div>
                    <h1>Bảng quản trị</h1>
                    <p>Phê duyệt chi phí công tác, theo dõi quỹ thanh khoản vVND và kiểm soát rủi ro AI.</p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => loadData(true)}
                        disabled={refreshing}
                    >
                        <RefreshCw size={14} className={refreshing ? 'spin' : ''} aria-hidden="true" />
                        <span>{refreshing ? 'Đang cập nhật...' : 'Làm mới'}</span>
                    </button>
                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => navigate('/admin/expenses')}
                    >
                        <span>Duyệt danh sách chi phí</span>
                        <ChevronRight size={15} aria-hidden="true" />
                    </button>
                </div>
            </div>

            {/* 4 Executive KPI Tiles */}
            <div className="kpi-row">
                <div className="kpi-tile">
                    <div className="kpi-tile__head">
                        <span className="kpi-tile__label">Tổng chi tiêu hệ thống</span>
                        <span className="kpi-tile__icon"><Wallet size={15} aria-hidden="true" /></span>
                    </div>
                    <div className="kpi-tile__value tabular-nums">{formatVND(stats.overview.totalAmount)}</div>
                    <div className="kpi-tile__foot">{stats.overview.totalExpenses || 0} hóa đơn đã ghi nhận</div>
                </div>

                <div
                    className="kpi-tile"
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate('/admin/expenses?status=PENDING')}
                    title="Nhấn để lọc hóa đơn chờ duyệt"
                >
                    <div className="kpi-tile__head">
                        <span className="kpi-tile__label">Chờ phê duyệt</span>
                        <span className="kpi-tile__icon"><Clock size={15} aria-hidden="true" /></span>
                    </div>
                    <div className="kpi-tile__value kpi-tile__value--warning tabular-nums">{pendingCount}</div>
                    <div className="kpi-tile__foot">{stats.pendingActionQueue?.length || 0} yêu cầu trong hàng chờ</div>
                </div>

                <div className="kpi-tile">
                    <div className="kpi-tile__head">
                        <span className="kpi-tile__label">Đã duyệt &amp; Hoàn ứng</span>
                        <span className="kpi-tile__icon"><CheckCircle size={15} aria-hidden="true" /></span>
                    </div>
                    <div className="kpi-tile__value kpi-tile__value--success tabular-nums">{approvedCount}</div>
                    <div className="kpi-tile__foot">{stats.blockchain.txCount || 0} giao dịch on-chain</div>
                </div>

                <div className="kpi-tile">
                    <div className="kpi-tile__head">
                        <span className="kpi-tile__label">Cảnh báo rủi ro cao</span>
                        <span className="kpi-tile__icon"><ShieldAlert size={15} aria-hidden="true" /></span>
                    </div>
                    <div
                        className="kpi-tile__value tabular-nums"
                        style={{ color: stats.overview.fraudSuspectCount > 0 ? 'var(--color-danger)' : 'var(--color-text)' }}
                    >
                        {stats.overview.fraudSuspectCount || 0}
                    </div>
                    <div className="kpi-tile__foot">Điểm rủi ro AI &ge; 40/100</div>
                </div>
            </div>

            {/* Row 1: Action Queue (Inline Approve/Reject) + Treasury Liquidity Vault */}
            <div className="admin-dash__split">
                <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                    <div className="admin-card-head">
                        <h3>
                            <Clock size={16} color="var(--color-warning)" aria-hidden="true" />
                            <span>Hàng chờ duyệt khẩn</span>
                            <span className="badge badge-warning tabular-nums">
                                {stats.pendingActionQueue?.length || 0} mới
                            </span>
                        </h3>
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => navigate('/admin/expenses?status=PENDING')}
                        >
                            <span>Xem tất cả</span>
                            <ChevronRight size={13} aria-hidden="true" />
                        </button>
                    </div>

                    {(!stats.pendingActionQueue || stats.pendingActionQueue.length === 0) ? (
                        <div style={{ textAlign: 'center', padding: '42px 16px', background: 'var(--color-bg)', borderRadius: 10, border: '1px dashed var(--color-border)', margin: 'auto 0' }}>
                            <ShieldCheck size={32} color="var(--color-success)" style={{ marginBottom: 8 }} />
                            <div style={{ fontWeight: 600, color: 'var(--color-text)', fontSize: 14 }}>Hàng chờ trống</div>
                            <p style={{ margin: '4px 0 0 0', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                                Tất cả hóa đơn đã được xử lý xong. Không có yêu cầu nào đang tồn đọng.
                            </p>
                        </div>
                    ) : (
                        <div className="queue-list">
                            {stats.pendingActionQueue.map((item) => {
                                const isBusy = actionLoadingId === item.id;
                                return (
                                    <div key={item.id} className="queue-item">
                                        <div className="queue-item__user">
                                            <div className="queue-item__avatar">
                                                {item.userName ? item.userName.charAt(0).toUpperCase() : 'U'}
                                            </div>
                                            <div style={{ minWidth: 0 }}>
                                                <div className="queue-item__name">{item.userName}</div>
                                                <div className="queue-item__meta">
                                                    {item.department} · {timeAgo(item.createdAt)}
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            {(item.riskAssessment?.level === 'HIGH' || item.fraudScore >= 40) ? (
                                                <span className="badge badge-danger tabular-nums">Bất thường ({item.fraudScore}/100)</span>
                                            ) : (item.riskAssessment?.level === 'ATTENTION' || item.fraudScore >= 1) ? (
                                                <span className="badge badge-warning tabular-nums">Cần đối chiếu ({item.fraudScore}/100)</span>
                                            ) : (
                                                <span className="badge badge-success tabular-nums">Bình thường (0/100)</span>
                                            )}
                                        </div>

                                        <div className="queue-item__amount tabular-nums">
                                            {formatVND(item.amount)}
                                        </div>

                                        <div className="queue-item__actions">
                                            <button
                                                type="button"
                                                className="queue-btn-approve"
                                                disabled={isBusy}
                                                onClick={() => handleQuickApprove(item)}
                                                title="Duyệt & giải ngân ngay"
                                                aria-label="Duyệt hóa đơn"
                                            >
                                                {isBusy ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                                            </button>
                                            <button
                                                type="button"
                                                className="queue-btn-reject"
                                                disabled={isBusy}
                                                onClick={() => { setRejectTarget(item); setRejectReason(''); }}
                                                title="Từ chối hóa đơn"
                                                aria-label="Từ chối hóa đơn"
                                            >
                                                <X size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-secondary btn-sm"
                                                onClick={() => setSelectedExpenseId(item.id)}
                                                title="Kiểm tra chứng từ"
                                            >
                                                <Eye size={13} aria-hidden="true" /> Xem
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Treasury Pool Card */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                    <div className="admin-card-head">
                        <h3>
                            <Link2 size={16} color="var(--color-primary)" aria-hidden="true" />
                            <span>Thanh khoản Quỹ On-chain</span>
                        </h3>
                        <span className={`badge ${stats.blockchain.connected ? 'badge-success' : 'badge-neutral'}`}>
                            {stats.blockchain.connected ? 'Linea Sepolia L2' : 'Chưa kết nối'}
                        </span>
                    </div>

                    <div className="treasury-vault-card">
                        <div className="treasury-vault-card__label">Số dư Quỹ Smart Contract (Company Pool)</div>
                        <div className="treasury-vault-card__amount tabular-nums">
                            {stats.blockchain.companyPoolBalance != null
                                ? `${stats.blockchain.companyPoolBalance.toLocaleString('vi-VN')} vVND`
                                : '—'}
                        </div>
                        <div className="treasury-vault-card__foot">
                            <CheckCircle size={13} aria-hidden="true" />
                            <span>Sẵn sàng giải ngân hoàn ứng tự động</span>
                        </div>
                    </div>

                    <div className="treasury-submetrics">
                        <div className="treasury-submetric">
                            <div className="treasury-submetric__label">Đã giải ngân on-chain</div>
                            <div className="treasury-submetric__val tabular-nums" style={{ color: 'var(--color-success)' }}>
                                {formatVND(stats.blockchain.totalReimbursed)}
                            </div>
                        </div>
                        <div className="treasury-submetric">
                            <div className="treasury-submetric__label">Tổng giao dịch L2</div>
                            <div className="treasury-submetric__val tabular-nums" style={{ color: 'var(--color-primary)' }}>
                                {stats.blockchain.txCount} TX
                            </div>
                        </div>
                    </div>

                    <div style={{ marginTop: 'auto' }}>
                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => navigate('/admin/blockchain')}
                            style={{ width: '100%', justifyContent: 'center' }}
                        >
                            <span>Mở Sổ cái giao dịch Blockchain</span>
                            <ArrowUpRight size={14} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Row 2: Monthly Trend Chart + AI Risk Radar */}
            <div className="admin-dash__split">
                <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                    <div className="admin-card-head">
                        <h3>
                            <TrendingUp size={16} color="var(--color-primary)" aria-hidden="true" />
                            <span>Xu hướng chi tiêu 6 tháng</span>
                        </h3>
                    </div>

                    {trendChartData.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--color-text-muted)', fontSize: 13 }}>
                            Chưa có dữ liệu chi tiêu trong 6 tháng qua
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height={255}>
                            <AreaChart data={trendChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="treasuryAreaColor" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                                        <stop offset="95%" stopColor="#0F766E" stopOpacity={0.01} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                                <XAxis
                                    dataKey="name"
                                    tick={{ fontSize: 12, fill: '#64748B' }}
                                    axisLine={{ stroke: '#E2E8F0' }}
                                    tickLine={false}
                                />
                                <YAxis
                                    width={48}
                                    tickFormatter={(v) => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(0)}K` : v}
                                    tick={{ fontSize: 11, fill: '#64748B' }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    cursor={{ stroke: '#0F766E', strokeWidth: 1, strokeDasharray: '3 3' }}
                                    formatter={(value, _name, props) => [
                                        `${formatVND(value)} (${props.payload.count || 0} HĐ)`,
                                        'Chi phí duyệt',
                                    ]}
                                    contentStyle={tooltipStyle}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="amount"
                                    stroke="#0F766E"
                                    strokeWidth={2.25}
                                    fillOpacity={1}
                                    fill="url(#treasuryAreaColor)"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                    <div className="admin-card-head">
                        <h3>
                            <ShieldCheck size={16} color="var(--color-primary)" aria-hidden="true" />
                            <span>Kiểm soát rủi ro &amp; Tuân thủ AI</span>
                        </h3>
                        <span className={`badge ${radar.complianceRate >= 90 ? 'badge-success' : radar.complianceRate >= 75 ? 'badge-warning' : 'badge-danger'} tabular-nums`}>
                            {radar.complianceRate}% Tuân thủ
                        </span>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
                            <span style={{ color: 'var(--color-text-muted)' }}>Mức độ tuân thủ toàn hệ thống</span>
                            <span className="tabular-nums" style={{ fontWeight: 700 }}>{radar.complianceRate}%</span>
                        </div>
                        <div className="trip-progress-track">
                            <div
                                className="trip-progress-fill"
                                style={{
                                    width: `${radar.complianceRate}%`,
                                    backgroundColor: radar.complianceRate >= 90 ? 'var(--color-success)' : radar.complianceRate >= 75 ? 'var(--color-warning)' : 'var(--color-danger)',
                                }}
                            />
                        </div>
                    </div>

                    <div className="risk-tiers-grid">
                        <div className="risk-tier-box risk-tier-box--ok">
                            <div style={{ fontSize: 11, color: '#065F46', fontWeight: 600 }}>Bình thường</div>
                            <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: '#065F46' }}>{radar.lowRiskCount}</div>
                            <div style={{ fontSize: 10.5, color: 'var(--color-text-muted)' }}>0/100</div>
                        </div>
                        <div className="risk-tier-box risk-tier-box--warn">
                            <div style={{ fontSize: 11, color: '#92400E', fontWeight: 600 }}>Cần đối chiếu</div>
                            <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: '#92400E' }}>{radar.mediumRiskCount}</div>
                            <div style={{ fontSize: 10.5, color: 'var(--color-text-muted)' }}>1-39/100</div>
                        </div>
                        <div className="risk-tier-box risk-tier-box--danger">
                            <div style={{ fontSize: 11, color: '#991B1B', fontWeight: 600 }}>Bất thường</div>
                            <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: '#991B1B' }}>{radar.highRiskCount}</div>
                            <div style={{ fontSize: 10.5, color: 'var(--color-text-muted)' }}>&ge; 40/100</div>
                        </div>
                    </div>

                    <div className="radar-flag-list">
                        <div className="radar-flag-row">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)' }}>
                                <Copy size={13} color="var(--color-danger)" /> Trùng lặp hóa đơn / chứng từ
                            </span>
                            <span className="tabular-nums" style={{ fontWeight: 600 }}>{radar.duplicateCount ?? 0} hóa đơn</span>
                        </div>
                        <div className="radar-flag-row">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)' }}>
                                <Clock size={13} color="var(--color-warning)" /> Ngoài ngày / Lệch địa bàn công tác
                            </span>
                            <span className="tabular-nums" style={{ fontWeight: 600 }}>{radar.outOfScheduleCount ?? 0} hóa đơn</span>
                        </div>
                        <div className="radar-flag-row">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)' }}>
                                <ShieldAlert size={13} color="var(--color-info)" /> Hàng cấm / Bất thường số liệu
                            </span>
                            <span className="tabular-nums" style={{ fontWeight: 600 }}>{radar.prohibitedOrAnomalyCount ?? 0} hóa đơn</span>
                        </div>
                        <div className="radar-flag-row">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)' }}>
                                <Shield size={13} color="var(--color-success)" /> Hạn mức công tác (Policy Limits)
                            </span>
                            <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>Đang giám sát</span>
                        </div>
                    </div>
                </div>
            </div>

            {selectedExpenseId && (
                <ExpenseDetailModal
                    expenseId={selectedExpenseId}
                    onClose={() => setSelectedExpenseId(null)}
                />
            )}

            {/* Quick Reject Reason Modal */}
            {rejectTarget && (
                <div className="settings-modal-backdrop" onClick={() => setRejectTarget(null)}>
                    <div className="card" style={{ maxWidth: 440, width: '100%', margin: 0, boxShadow: 'var(--shadow-lg)' }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                            <h3 style={{ fontSize: 15.5, fontWeight: 700, margin: 0 }}>Từ chối hóa đơn</h3>
                            <button type="button" onClick={() => setRejectTarget(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}>
                                <X size={18} />
                            </button>
                        </div>
                        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 12 }}>
                            Nhân viên: <strong>{rejectTarget.userName}</strong> · Số tiền: <strong className="tabular-nums">{formatVND(rejectTarget.amount)}</strong>
                        </p>
                        <form onSubmit={handleQuickReject} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div className="form-group">
                                <label>Lý do từ chối <span className="required-star">*</span></label>
                                <textarea
                                    className="form-input"
                                    rows={3}
                                    required
                                    placeholder="Nhập lý do từ chối để nhân viên bổ sung chứng từ hoặc giải trình..."
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRejectTarget(null)}>Hủy</button>
                                <button type="submit" className="btn btn-danger btn-sm" disabled={actionLoadingId === rejectTarget.id}>
                                    {actionLoadingId === rejectTarget.id ? (
                                        <><Loader2 size={14} className="spin" /> Đang xử lý...</>
                                    ) : (
                                        'Xác nhận từ chối'
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
