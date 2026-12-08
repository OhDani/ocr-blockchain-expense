/**
 * DashboardPage.jsx — Employee & Manager Clean 3-Layer Overview
 */

import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { tripAPI, expenseAPI, userAPI } from '../../api/client.js';
import {
    Wallet, Clock, CheckCircle2, Plane, Camera,
    FileText, Eye, Copy, Check, ExternalLink,
    AlertCircle, ArrowRight, Plus, ChevronRight,
} from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import ExpenseDetailModal from '../../components/ExpenseDetailModal/ExpenseDetailModal.jsx';
import { getCategoryLabel } from '../../utils/categoryHelper.js';
import { fetchOnChainVNDBalance, getAddressUrl } from '../../utils/explorer.js';
import './DashboardPage.css';

const STATUS_MAP = {
    PENDING: { label: 'Chờ duyệt', className: 'badge-warning', color: '#D97706' },
    APPROVED: { label: 'Đã duyệt', className: 'badge-info', color: '#2563EB' },
    REJECTED: { label: 'Từ chối', className: 'badge-danger', color: '#DC2626' },
    REIMBURSED: { label: 'Đã hoàn ứng', className: 'badge-success', color: '#059669' },
};

export default function DashboardPage() {
    const { user } = useAuth();
    const [trips, setTrips] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [walletInfo, setWalletInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        let isMounted = true;
        async function fetchData() {
            try {
                const [tripRes, expenseRes] = await Promise.all([
                    tripAPI.list(),
                    expenseAPI.list(),
                ]);
                if (isMounted) {
                    setTrips(tripRes.data || []);
                    setExpenses(expenseRes.data || []);
                }
            } catch (err) {
                console.error('Lỗi tải dữ liệu Dashboard:', err);
            } finally {
                if (isMounted) setLoading(false);
            }
        }
        fetchData();
        return () => { isMounted = false; };
    }, []);

    useEffect(() => {
        let isMounted = true;
        async function fetchWallet() {
            const addrHint = user?.walletAddress;
            const [statusRes, preDirectBal] = await Promise.all([
                userAPI.walletStatus().catch(() => null),
                addrHint ? fetchOnChainVNDBalance(addrHint) : Promise.resolve(null),
            ]);
            if (!isMounted) return;
            const baseData = statusRes?.data || (addrHint ? { hasWallet: true, address: addrHint, walletAddress: addrHint } : null);
            if (!baseData) return;
            if (baseData.hasWallet === false) {
                setWalletInfo(baseData);
                return;
            }

            const resolvedAddr = baseData.address || baseData.walletAddress || addrHint;
            const directBal = preDirectBal !== null
                ? preDirectBal
                : (resolvedAddr ? await fetchOnChainVNDBalance(resolvedAddr) : null);

            if (!isMounted) return;
            const finalBalance = directBal !== null
                ? directBal
                : (baseData.balance ?? baseData.tokenBalance ?? null);

            setWalletInfo({
                ...baseData,
                balance: finalBalance,
                tokenBalance: finalBalance,
            });
        }
        fetchWallet();
        return () => { isMounted = false; };
    }, [user?.walletAddress]);

    const handleCopyAddress = (addr) => {
        if (!addr) return;
        navigator.clipboard.writeText(addr);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const activeWallet = walletInfo?.address || walletInfo?.walletAddress || user?.walletAddress;
    const walletBalance = walletInfo?.balance ?? walletInfo?.tokenBalance ?? null;

    const totalAmount = useMemo(() => expenses.reduce((sum, e) => sum + (e.amount || 0), 0), [expenses]);
    const pendingExpenses = useMemo(() => expenses.filter(e => e.status === 'PENDING'), [expenses]);
    const pendingAmount = useMemo(() => pendingExpenses.reduce((sum, e) => sum + (e.amount || 0), 0), [pendingExpenses]);
    const pendingCount = pendingExpenses.length;

    const reimbursedExpenses = useMemo(() => expenses.filter(e => e.status === 'REIMBURSED'), [expenses]);
    const reimbursedAmount = useMemo(() => reimbursedExpenses.reduce((sum, e) => sum + (e.amount || 0), 0), [reimbursedExpenses]);
    const reimbursedCount = reimbursedExpenses.length;
    const rejectedCount = useMemo(() => expenses.filter(e => e.status === 'REJECTED').length, [expenses]);

    const activeTrip = useMemo(() => {
        if (!trips.length) return null;
        const ownTrips = user?.id ? trips.filter(t => t.userId === user.id) : trips;
        const pool = ownTrips.length > 0 ? ownTrips : trips;
        const now = new Date();
        const ongoing = pool.find(t => t.status === 'ONGOING');
        if (ongoing) return ongoing;
        const dateMatched = pool.find(t => new Date(t.startDate) <= now && now <= new Date(t.endDate));
        return dateMatched || pool[0];
    }, [trips, user?.id]);

    const tripStats = useMemo(() => {
        if (!activeTrip) return null;
        const tripExps = Array.isArray(activeTrip.expenses) && activeTrip.expenses.length > 0
            ? activeTrip.expenses
            : expenses.filter(e => e.tripId === activeTrip.id);
        const spent = tripExps.reduce((sum, e) => sum + (e.amount || 0), 0);
        const reimbursed = tripExps
            .filter(e => e.status === 'REIMBURSED')
            .reduce((sum, e) => sum + (e.amount || 0), 0);
        const budget = activeTrip.budget || 0;
        const percent = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
        return { spent, reimbursed, budget, percent };
    }, [activeTrip, expenses]);

    const pieData = useMemo(() => {
        const counts = { PENDING: 0, APPROVED: 0, REIMBURSED: 0, REJECTED: 0 };
        expenses.forEach(e => {
            if (counts[e.status] !== undefined) counts[e.status]++;
        });
        return Object.entries(counts)
            .filter(([, count]) => count > 0)
            .map(([status, count]) => ({
                status,
                name: STATUS_MAP[status]?.label || status,
                value: count,
                color: STATUS_MAP[status]?.color || '#94A3B8',
            }));
    }, [expenses]);

    const currentDateStr = new Intl.DateTimeFormat('vi-VN', {
        weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
    }).format(new Date());

    if (loading) {
        return <div className="loading-center"><div className="spinner" /></div>;
    }

    return (
        <div className="emp-dash">
            {/* ── Layer 1: Clean Header ── */}
            <div className="emp-dash__header">
                <div>
                    <div className="emp-dash__eyebrow">{currentDateStr}</div>
                    <h1 className="emp-dash__title">Xin chào, {user?.name}</h1>
                    <p className="emp-dash__sub">
                        {user?.department?.name ? `${user.department.name} · ` : ''}
                        {user?.role === 'MANAGER'
                            ? 'Quản lý chuyến công tác phòng ban và chi phí cá nhân'
                            : 'Theo dõi chi phí công tác và hoàn ứng vVND'}
                    </p>
                </div>

                <div className="emp-dash__actions">
                    <Link to="/trips" className="btn btn-secondary">
                        <Plus size={15} aria-hidden="true" /> Chuyến đi
                    </Link>
                    <Link to="/upload" className="btn btn-primary">
                        <Camera size={15} aria-hidden="true" /> Quét hóa đơn OCR
                    </Link>
                </div>
            </div>

            {/* Actionable Critical Alert (only when rejected receipts or unlinked wallet) */}
            {rejectedCount > 0 ? (
                <div className="emp-notice emp-notice--danger">
                    <div className="emp-notice__left">
                        <AlertCircle size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
                        <span>Có {rejectedCount} hóa đơn bị từ chối cần bạn kiểm tra hoặc gửi khiếu nại.</span>
                    </div>
                    <Link to="/expenses" className="emp-notice__link">
                        <span>Xem chi tiết</span>
                        <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                </div>
            ) : !activeWallet ? (
                <div className="emp-notice emp-notice--warning">
                    <div className="emp-notice__left">
                        <Wallet size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
                        <span>Bạn chưa kết nối ví MetaMask cá nhân để nhận tiền hoàn ứng tự động vVND.</span>
                    </div>
                    <Link to="/settings" className="emp-notice__link">
                        <span>Kết nối ví ngay</span>
                        <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                </div>
            ) : null}

            {/* ── Layer 2: 4 Clean KPI Tiles (Web3 Wallet integrated in KPI 4) ── */}
            <div className="kpi-row">
                <div className="kpi-tile">
                    <div>
                        <div className="kpi-tile__head">
                            <span className="kpi-tile__label">Tổng chi phí đã nộp</span>
                            <span className="kpi-tile__icon"><Wallet size={14} aria-hidden="true" /></span>
                        </div>
                        <div className="kpi-tile__value tabular-nums">{totalAmount.toLocaleString('vi-VN')}đ</div>
                    </div>
                    <div className="kpi-tile__foot">
                        <span className="tabular-nums">{expenses.length} hóa đơn toàn thời gian</span>
                    </div>
                </div>

                <div className="kpi-tile">
                    <div>
                        <div className="kpi-tile__head">
                            <span className="kpi-tile__label">Đang chờ phê duyệt</span>
                            <span className="kpi-tile__icon"><Clock size={14} aria-hidden="true" /></span>
                        </div>
                        <div className="kpi-tile__value kpi-tile__value--warning tabular-nums">
                            {pendingAmount.toLocaleString('vi-VN')}đ
                        </div>
                    </div>
                    <div className="kpi-tile__foot">
                        <span className="tabular-nums">{pendingCount} hóa đơn chờ duyệt</span>
                    </div>
                </div>

                <div className="kpi-tile">
                    <div>
                        <div className="kpi-tile__head">
                            <span className="kpi-tile__label">Đã hoàn ứng On-Chain</span>
                            <span className="kpi-tile__icon"><CheckCircle2 size={14} aria-hidden="true" /></span>
                        </div>
                        <div className="kpi-tile__value kpi-tile__value--success tabular-nums">
                            {reimbursedAmount.toLocaleString('vi-VN')}đ
                        </div>
                    </div>
                    <div className="kpi-tile__foot">
                        <span className="tabular-nums">{reimbursedCount} hóa đơn đã giải ngân</span>
                    </div>
                </div>

                <div className={`kpi-tile ${!activeWallet ? 'kpi-tile--unlinked' : ''}`}>
                    <div>
                        <div className="kpi-tile__head">
                            <span className="kpi-tile__label">Ví hoàn ứng Web3</span>
                            {activeWallet ? (
                                <span className="badge badge-success" style={{ fontSize: 11, padding: '2px 8px' }}>
                                    Đã kết nối
                                </span>
                            ) : (
                                <span className="badge badge-warning" style={{ fontSize: 11, padding: '2px 8px' }}>
                                    Chưa kết nối
                                </span>
                            )}
                        </div>
                        <div className="kpi-tile__value kpi-tile__value--primary tabular-nums">
                            {activeWallet ? (
                                walletBalance !== null
                                    ? `${Number(walletBalance).toLocaleString('vi-VN')} vVND`
                                    : 'Đang đồng bộ...'
                            ) : (
                                <span style={{ fontSize: 15, color: '#92400E' }}>Chưa kết nối ví</span>
                            )}
                        </div>
                    </div>
                    <div className="kpi-tile__foot">
                        {activeWallet ? (
                            <>
                                <span className="kpi-wallet-addr">
                                    <span>{activeWallet.slice(0, 6)}...{activeWallet.slice(-4)}</span>
                                    <button
                                        type="button"
                                        className="kpi-wallet-btn"
                                        onClick={() => handleCopyAddress(activeWallet)}
                                        title="Sao chép địa chỉ ví"
                                        aria-label="Sao chép địa chỉ ví"
                                    >
                                        {copied ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                                    </button>
                                    <a
                                        href={getAddressUrl(activeWallet)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="kpi-wallet-btn"
                                        title="Xem ví trên Lineascan"
                                        aria-label="Xem ví trên Lineascan"
                                    >
                                        <ExternalLink size={12} />
                                    </a>
                                </span>
                                <Link to="/settings" className="kpi-wallet-manage">
                                    Quản lý <ChevronRight size={13} aria-hidden="true" />
                                </Link>
                            </>
                        ) : (
                            <Link to="/settings" className="kpi-wallet-manage">
                                Liên kết MetaMask <ChevronRight size={13} aria-hidden="true" />
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Layer 3: Asymmetric 8:4 Split Grid ── */}
            <div className="emp-dash__grid">
                {/* Left: Recent Expenses Table */}
                <div className="card">
                    <div className="emp-card-head">
                        <h2>Chi phí gần đây</h2>
                        {expenses.length > 0 && (
                            <Link to="/expenses" className="emp-view-all">
                                Xem tất cả <ArrowRight size={13} aria-hidden="true" />
                            </Link>
                        )}
                    </div>

                    {expenses.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-state__icon"><FileText size={44} strokeWidth={1.25} /></div>
                            <div className="empty-state__text">Chưa có hóa đơn chi phí nào</div>
                            <Link to="/upload" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>
                                <Camera size={14} aria-hidden="true" /> Quét hóa đơn đầu tiên
                            </Link>
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Danh mục &amp; Cửa hàng</th>
                                        <th>Ngày nộp</th>
                                        <th style={{ textAlign: 'right' }}>Số tiền</th>
                                        <th>Trạng thái</th>
                                        <th>Chuyến công tác</th>
                                        <th style={{ width: 44 }}></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {expenses.slice(0, 7).map((exp) => {
                                        const status = STATUS_MAP[exp.status] || STATUS_MAP.PENDING;
                                        return (
                                            <tr key={exp.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedId(exp.id)}>
                                                <td>
                                                    <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>
                                                        {getCategoryLabel(exp.invoiceType)}
                                                    </div>
                                                    {exp.storeName && (
                                                        <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                                                            {exp.storeName}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="tabular-nums" style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>
                                                    {new Date(exp.createdAt).toLocaleDateString('vi-VN')}
                                                </td>
                                                <td className="tabular-nums" style={{ fontWeight: 600, textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                    {(exp.amount || 0).toLocaleString('vi-VN')}đ
                                                </td>
                                                <td style={{ whiteSpace: 'nowrap' }}>
                                                    <span className={`badge ${status.className}`}>{status.label}</span>
                                                </td>
                                                <td style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>
                                                    {exp.trip?.destination || '—'}
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-secondary"
                                                        onClick={(e) => { e.stopPropagation(); setSelectedId(exp.id); }}
                                                        title="Xem chi tiết"
                                                        aria-label="Xem chi tiết hóa đơn"
                                                    >
                                                        <Eye size={14} aria-hidden="true" />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Right Rail: Active Trip Progress (with trip reimbursement) + Status Donut */}
                <div className="emp-dash__rail">
                    {activeTrip && tripStats && (
                        <div className="card">
                            <div className="emp-card-head">
                                <h2>{activeTrip.status === 'ONGOING' ? 'Chuyến đang diễn ra' : 'Chuyến gần nhất'}</h2>
                                <Link to="/trips" className="emp-view-all">
                                    Xem ({trips.length}) <ArrowRight size={13} aria-hidden="true" />
                                </Link>
                            </div>
                            <div className="trip-budget-box">
                                <div className="trip-budget-box__top">
                                    <div>
                                        <div className="trip-budget-box__dest">
                                            <Plane size={15} color="var(--color-primary)" aria-hidden="true" />
                                            <span>{activeTrip.destination}</span>
                                        </div>
                                        <div className="trip-budget-box__dates tabular-nums">
                                            {new Date(activeTrip.startDate).toLocaleDateString('vi-VN')} – {new Date(activeTrip.endDate).toLocaleDateString('vi-VN')}
                                        </div>
                                    </div>
                                    <span className="badge badge-neutral tabular-nums">{tripStats.percent}%</span>
                                </div>

                                <div className="trip-progress-track">
                                    <div
                                        className="trip-progress-fill"
                                        style={{
                                            width: `${tripStats.percent}%`,
                                            backgroundColor: tripStats.percent > 90 ? '#DC2626' : '#0F766E',
                                        }}
                                    />
                                </div>

                                <div className="trip-budget-box__stats tabular-nums">
                                    <span>Đã chi: <strong>{tripStats.spent.toLocaleString('vi-VN')}đ</strong></span>
                                    <span>Hạn mức: {tripStats.budget.toLocaleString('vi-VN')}đ</span>
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--color-success)', fontWeight: 600 }} className="tabular-nums">
                                    Đã hoàn ứng chuyến này: {tripStats.reimbursed.toLocaleString('vi-VN')}đ
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="card">
                        <div className="emp-card-head">
                            <h2>Tình trạng hồ sơ</h2>
                            <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }} className="tabular-nums">
                                {expenses.length} đơn
                            </span>
                        </div>

                        {pieData.length === 0 ? (
                            <div style={{ padding: '24px 0', textAlign: 'center', fontSize: 13, color: 'var(--color-text-muted)' }}>
                                Chưa có dữ liệu trạng thái
                            </div>
                        ) : (
                            <>
                                <div style={{ position: 'relative', width: '100%', height: 190 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={pieData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={54}
                                                outerRadius={78}
                                                paddingAngle={3}
                                                dataKey="value"
                                                strokeWidth={0}
                                            >
                                                {pieData.map((entry) => (
                                                    <Cell key={entry.status} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(val, name) => [
                                                    `${val} hóa đơn (${Math.round((val / (expenses.length || 1)) * 100)}%)`,
                                                    name,
                                                ]}
                                                contentStyle={{
                                                    borderRadius: 8,
                                                    border: '1px solid #E2E8F0',
                                                    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                                                    fontSize: 12,
                                                }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="donut-center-metric" aria-hidden="true">
                                        <span className="donut-center-metric__num tabular-nums">{expenses.length}</span>
                                        <span className="donut-center-metric__lbl">Hóa đơn</span>
                                    </div>
                                </div>

                                <div className="status-legend-grid">
                                    {Object.entries(STATUS_MAP).map(([key, item]) => {
                                        const count = expenses.filter(e => e.status === key).length;
                                        return (
                                            <div key={key} className="status-legend-item">
                                                <span className="status-legend-dot" style={{ backgroundColor: item.color }} />
                                                <span className="status-legend-label">{item.label}</span>
                                                <span className="status-legend-count tabular-nums">{count}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {selectedId && (
                <ExpenseDetailModal
                    expenseId={selectedId}
                    onClose={() => setSelectedId(null)}
                />
            )}
        </div>
    );
}
