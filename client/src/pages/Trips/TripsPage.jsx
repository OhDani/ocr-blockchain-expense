/**
 * TripsPage.jsx — Danh sách chuyến công tác (với detail modal + kế hoạch)
 */

import { useState, useEffect, useRef } from 'react';
import { tripAPI, adminAPI } from '../../api/client.js';
import {
    Plane, Plus, X, MapPin, Eye, Calendar, Target, CreditCard, FileText, Filter,
    Clock, Trash2, Edit2, AlertTriangle, Loader2, Handshake, Car, Hotel, UtensilsCrossed, Compass, ClipboardList,
    CheckCircle2, Circle, DollarSign,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import ExpenseDetailModal from '../../components/ExpenseDetailModal/ExpenseDetailModal.jsx';
import { getCategoryLabel } from '../../utils/categoryHelper.js';

const TRIP_STATUS = {
    PLANNED: { label: 'Đã lên kế hoạch', className: 'badge-info' },
    ONGOING: { label: 'Đang diễn ra', className: 'badge-warning' },
    COMPLETED: { label: 'Hoàn thành', className: 'badge-success' },
    CANCELLED: { label: 'Đã hủy', className: 'badge-danger' },
};

const POPULAR_DESTINATIONS = [
    'Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ',
    'Nha Trang', 'Đà Lạt', 'Huế', 'Quảng Ninh', 'Vũng Tàu',
    'Bình Dương', 'Đồng Nai', 'Hải Dương', 'Bắc Ninh', 'Thanh Hóa',
    'Nghệ An', 'Quy Nhơn', 'Phan Thiết', 'Phú Quốc', 'Sa Pa',
];

const ACTIVITY_TYPES = {
    meeting: { label: 'Họp / Gặp đối tác', Icon: Handshake, color: '#6366f1' },
    transport: { label: 'Di chuyển', Icon: Car, color: '#f59e0b' },
    accommodation: { label: 'Khách sạn', Icon: Hotel, color: '#10b981' },
    meal: { label: 'Ăn uống', Icon: UtensilsCrossed, color: '#ef4444' },
    sightseeing: { label: 'Khảo sát', Icon: Compass, color: '#8b5cf6' },
    other: { label: 'Khác', Icon: ClipboardList, color: '#6b7280' },
};

const formatNumber = (val) => {
    const num = val.toString().replace(/\D/g, '');
    return num.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const EXP_STATUS = {
    PENDING: { label: 'Chờ duyệt', className: 'badge-warning' },
    APPROVED: { label: 'Đã duyệt', className: 'badge-info' },
    REJECTED: { label: 'Từ chối', className: 'badge-danger' },
    REIMBURSED: { label: 'Đã hoàn ứng', className: 'badge-success' },
};

export default function TripsPage() {
    const [trips, setTrips] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [selectedTrip, setSelectedTrip] = useState(null);
    const [tripDetail, setTripDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [expenseModalId, setExpenseModalId] = useState(null);
    const [deptFilter, setDeptFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [monthFilter, setMonthFilter] = useState('');
    const [yearFilter, setYearFilter] = useState('');
    const [detailTab, setDetailTab] = useState('info');
    const detailBodyRef = useRef(null);

    useEffect(() => {
        if (detailBodyRef.current) {
            detailBodyRef.current.scrollTop = 0;
        }
    }, [detailTab, selectedTrip]);
    const toast = useToast();
    const { user: currentUser } = useAuth();
    const isManager = currentUser?.role === 'MANAGER';
    const [deptEmployees, setDeptEmployees] = useState([]);
    const [form, setForm] = useState({
        destination: '', workLocation: '', purpose: '',
        startDate: '', endDate: '', budget: '', userId: '',
    });

    const [showActivityForm, setShowActivityForm] = useState(false);
    const [actForm, setActForm] = useState({
        date: '', time: '', title: '', description: '', location: '',
        type: 'meeting', estimatedCost: '',
    });
    const [actLoading, setActLoading] = useState(false);
    const [editingTrip, setEditingTrip] = useState(null);
    const [editForm, setEditForm] = useState({
        destination: '', workLocation: '', purpose: '',
        startDate: '', endDate: '', budget: '', status: 'PLANNED',
    });
    const [savingEdit, setSavingEdit] = useState(false);
    const [creatingTrip, setCreatingTrip] = useState(false);
    const [deletingTripId, setDeletingTripId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleteActivityTarget, setDeleteActivityTarget] = useState(null);
    const [deletingActivity, setDeletingActivity] = useState(false);

    const fetchTrips = async () => {
        try {
            const res = await tripAPI.list();
            setTrips(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTrips();
        // Manager: load danh sách nhân viên phòng ban
        if (isManager) {
            adminAPI.users().then(res => {
                const myDeptId = currentUser?.departmentId;
                const employees = (res.data || []).filter(u => 
                    u.department?.id === myDeptId || u.departmentId === myDeptId
                );
                setDeptEmployees(employees);
            }).catch(console.error);
        }
    }, []);

    const canManageTripRecord = (trip) => {
        if (!trip || !currentUser) return false;
        if (trip.userId === currentUser.id) return true;
        if (currentUser.role === 'ADMIN') return true;
        if (isManager) {
            return (
                (currentUser.departmentId && trip.user?.departmentId === currentUser.departmentId) ||
                deptEmployees.some(e => e.id === trip.userId)
            );
        }
        return false;
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (new Date(form.endDate) < new Date(form.startDate)) {
            toast('Ngày về không được trước ngày đi', 'error');
            return;
        }
        setCreatingTrip(true);
        try {
            const payload = { ...form };
            // Manager gửi userId nếu chọn nhân viên
            if (!payload.userId) delete payload.userId;
            await tripAPI.create(payload);
            setShowForm(false);
            setForm({ destination: '', workLocation: '', purpose: '', startDate: '', endDate: '', budget: '', userId: '' });
            toast('Tạo chuyến công tác thành công!', 'success');
            fetchTrips();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setCreatingTrip(false);
        }
    };

    const openEditModal = (trip) => {
        if (!trip) return;
        const toDateInput = (val) => val ? new Date(val).toISOString().slice(0, 10) : '';
        setEditingTrip(trip.id);
        setEditForm({
            destination: trip.destination || '',
            workLocation: trip.workLocation || '',
            purpose: trip.purpose || '',
            startDate: toDateInput(trip.startDate),
            endDate: toDateInput(trip.endDate),
            budget: trip.budget != null ? String(Math.round(trip.budget)) : '',
            status: trip.status || 'PLANNED',
        });
    };

    const handleUpdateTrip = async (e) => {
        e.preventDefault();
        if (!editingTrip) return;
        if (new Date(editForm.endDate) < new Date(editForm.startDate)) {
            toast('Ngày về không được trước ngày đi', 'error');
            return;
        }
        setSavingEdit(true);
        try {
            const res = await tripAPI.update(editingTrip, editForm);
            toast('Đã cập nhật chuyến công tác!', 'success');
            if (selectedTrip === editingTrip && res.data) {
                setTripDetail(prev => prev ? {
                    ...prev,
                    ...res.data,
                    activities: prev.activities,
                    expenses: prev.expenses,
                } : prev);
            }
            setEditingTrip(null);
            fetchTrips();
        } catch (err) {
            toast(err.message || 'Cập nhật thất bại', 'error');
        } finally {
            setSavingEdit(false);
        }
    };

    const openDeleteModal = (trip) => {
        if (!trip) return;
        const expenseCount = trip.expenses?.length || 0;
        if (expenseCount > 0) {
            toast(`Không thể xóa chuyến công tác này vì đã có ${expenseCount} hóa đơn được tải lên.`, 'warning');
            return;
        }
        setDeleteTarget(trip);
    };

    const confirmDeleteTrip = async () => {
        if (!deleteTarget) return;
        const trip = deleteTarget;
        setDeletingTripId(trip.id);
        try {
            await tripAPI.remove(trip.id);
            toast('Đã xóa chuyến công tác!', 'success');
            setDeleteTarget(null);
            if (selectedTrip === trip.id) {
                closeTripDetail();
            }
            if (editingTrip === trip.id) {
                setEditingTrip(null);
            }
            fetchTrips();
        } catch (err) {
            toast(err.message || 'Không thể xóa chuyến công tác', 'error');
        } finally {
            setDeletingTripId(null);
        }
    };

    const viewTripDetail = async (tripId) => {
        setDetailLoading(true);
        setSelectedTrip(tripId);
        setDetailTab('info');
        try {
            const res = await tripAPI.get(tripId);
            setTripDetail(res.data);
        } catch (err) {
            toast('Không tải được chi tiết chuyến', 'error');
        } finally {
            setDetailLoading(false);
        }
    };

    const closeTripDetail = () => {
        setSelectedTrip(null);
        setTripDetail(null);
        setShowActivityForm(false);
    };

    const handleStatusChange = async (tripId, newStatus) => {
        try {
            await tripAPI.update(tripId, { status: newStatus });
            toast(`Đã cập nhật: ${TRIP_STATUS[newStatus]?.label}`, 'success');
            setTripDetail((prev) => prev ? { ...prev, status: newStatus } : prev);
            fetchTrips();
        } catch (err) {
            toast(err.message, 'error');
        }
    };

    // ── Activity handlers ──
    const handleAddActivity = async (e) => {
        e.preventDefault();
        if (!actForm.date || !actForm.title) return;
        setActLoading(true);
        try {
            const res = await tripAPI.addActivity(selectedTrip, {
                ...actForm,
                estimatedCost: actForm.estimatedCost || null,
            });
            setTripDetail(prev => ({
                ...prev,
                activities: [...(prev.activities || []), res.data].sort((a, b) =>
                    new Date(a.date) - new Date(b.date) || (a.time || '').localeCompare(b.time || '')
                ),
            }));
            setActForm({ date: '', time: '', title: '', description: '', location: '', type: 'meeting', estimatedCost: '' });
            setShowActivityForm(false);
            toast('Đã thêm hoạt động', 'success');
        } catch (err) {
            toast(err.message || 'Lỗi', 'error');
        } finally {
            setActLoading(false);
        }
    };

    const handleToggleComplete = async (act) => {
        try {
            await tripAPI.updateActivity(selectedTrip, act.id, { completed: !act.completed });
            setTripDetail(prev => ({
                ...prev,
                activities: prev.activities.map(a =>
                    a.id === act.id ? { ...a, completed: !a.completed } : a
                ),
            }));
        } catch (err) {
            toast(err.message, 'error');
        }
    };

    const confirmDeleteActivity = async () => {
        if (!deleteActivityTarget) return;
        setDeletingActivity(true);
        try {
            await tripAPI.deleteActivity(selectedTrip, deleteActivityTarget.id);
            setTripDetail(prev => ({
                ...prev,
                activities: prev.activities.filter(a => a.id !== deleteActivityTarget.id),
            }));
            setDeleteActivityTarget(null);
            toast('Đã xóa hoạt động', 'success');
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setDeletingActivity(false);
        }
    };

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    // Group activities by date
    const groupedActivities = (tripDetail?.activities || []).reduce((groups, act) => {
        const dateKey = new Date(act.date).toLocaleDateString('vi-VN', {
            weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
        });
        if (!groups[dateKey]) groups[dateKey] = [];
        groups[dateKey].push(act);
        return groups;
    }, {});

    // Summary stats for plan tab
    const totalEstimated = (tripDetail?.activities || []).reduce((s, a) => s + (a.estimatedCost || 0), 0);
    const completedCount = (tripDetail?.activities || []).filter(a => a.completed).length;
    const totalActivities = tripDetail?.activities?.length || 0;

    const canManageTrip = canManageTripRecord(tripDetail);

    return (
        <div>
            <datalist id="dest-suggestions">
                {POPULAR_DESTINATIONS.map((d) => <option key={d} value={d} />)}
            </datalist>

            <div className="page-header">
                <h1>Chuyến công tác</h1>
                {!showForm && (
                    <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
                        <Plus size={14} aria-hidden="true" /> Tạo mới
                    </button>
                )}
            </div>

            {/* Form tạo mới */}
            {showForm && (
                <div className="card" style={{ marginBottom: 24 }}>
                    <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                        <div className="form-group">
                            <label>Điểm đến <span className="required-star">*</span></label>
                            <input className="form-input" placeholder="Nhập hoặc chọn điểm đến" value={form.destination}
                                onChange={(e) => setForm({ ...form, destination: e.target.value })} required
                                list="dest-suggestions" />
                        </div>
                        <div className="form-group">
                            <label>Địa điểm làm việc</label>
                            <input className="form-input" placeholder="Công ty ABC, 123 Nguyễn Văn Linh" value={form.workLocation}
                                onChange={(e) => setForm({ ...form, workLocation: e.target.value })} />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label>Mục đích</label>
                            <input className="form-input" placeholder="Họp đối tác + khảo sát thị trường" value={form.purpose}
                                onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
                        </div>
                        {isManager && deptEmployees.length > 0 && (
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label>Tạo cho nhân viên</label>
                                <select className="form-input" value={form.userId}
                                    onChange={(e) => setForm({ ...form, userId: e.target.value })}>
                                    <option value="">Bản thân tôi</option>
                                    {deptEmployees.filter(e => e.id !== currentUser?.id).map(emp => (
                                        <option key={emp.id} value={emp.id}>{emp.name} ({emp.email})</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="form-group">
                            <label>Ngày đi <span className="required-star">*</span></label>
                            <input className="form-input" type="date" value={form.startDate}
                                onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
                        </div>
                        <div className="form-group">
                            <label>Ngày về <span className="required-star">*</span></label>
                            <input className="form-input" type="date" value={form.endDate}
                                onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
                        </div>
                        <div className="form-group">
                            <label>Ngân sách (VNĐ) <span className="required-star">*</span></label>
                            <input className="form-input tabular-nums" placeholder="5.000.000"
                                value={form.budget ? formatNumber(form.budget) : ''}
                                onChange={(e) => {
                                    const raw = e.target.value.replace(/\D/g, '');
                                    setForm({ ...form, budget: raw });
                                }} required />
                        </div>
                        <div style={{
                            gridColumn: '1 / -1',
                            display: 'flex',
                            justifyContent: 'flex-end',
                            alignItems: 'center',
                            gap: 10,
                            paddingTop: 10,
                            borderTop: '1px solid var(--color-border-light)',
                        }}>
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => setShowForm(false)}
                            >
                                Hủy
                            </button>
                            <button className="btn btn-primary" type="submit" disabled={creatingTrip}>
                                {creatingTrip ? <><Loader2 size={14} className="spin" aria-hidden="true" /> Đang tạo...</> : <><Plus size={14} aria-hidden="true" /> Tạo chuyến</>}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Danh sách */}
            {trips.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <div className="empty-state__icon"><Plane size={48} strokeWidth={1.25} /></div>
                        <div className="empty-state__text">Chưa có chuyến công tác nào</div>
                    </div>
                </div>
            ) : (
                <>
                    {/* Filter bar */}
                    <div className="workbench-toolbar">
                        <div className="workbench-toolbar__group">
                            <span style={{ fontSize: 12, color: 'var(--color-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Filter size={13} aria-hidden="true" /> Lọc:
                            </span>
                            <select className="form-select" value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                style={{ width: 'auto', minWidth: 150, padding: '6px 10px', fontSize: 13 }}
                            >
                                <option value="">Tất cả trạng thái</option>
                                {Object.entries(TRIP_STATUS).map(([key, val]) => (
                                    <option key={key} value={key}>{val.label}</option>
                                ))}
                            </select>
                            <select className="form-select" value={monthFilter}
                                onChange={(e) => setMonthFilter(e.target.value)}
                                style={{ width: 'auto', minWidth: 120, padding: '6px 10px', fontSize: 13 }}
                            >
                                <option value="">Tất cả tháng</option>
                                {Array.from({ length: 12 }, (_, i) => (
                                    <option key={i + 1} value={String(i + 1)}>Tháng {i + 1}</option>
                                ))}
                            </select>
                            <select className="form-select" value={yearFilter}
                                onChange={(e) => setYearFilter(e.target.value)}
                                style={{ width: 'auto', minWidth: 100, padding: '6px 10px', fontSize: 13 }}
                            >
                                <option value="">Tất cả năm</option>
                                {[...new Set(trips.map(t => new Date(t.startDate).getFullYear()))].sort((a, b) => b - a).map(y => (
                                    <option key={y} value={String(y)}>{y}</option>
                                ))}
                            </select>
                            {['ADMIN', 'MANAGER'].includes(currentUser?.role) && (
                                <select className="form-select" value={deptFilter}
                                    onChange={(e) => setDeptFilter(e.target.value)}
                                    style={{ width: 'auto', minWidth: 170, padding: '6px 10px', fontSize: 13 }}
                                >
                                    <option value="">Tất cả phòng ban</option>
                                    {[...new Set(trips.map(t => t.user?.department?.name).filter(Boolean))].map(d => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>
                            )}
                        </div>
                        <span style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }} className="tabular-nums">
                            {trips.length} chuyến công tác
                        </span>
                    </div>

                    <div className="card">
                        <div className="table-responsive">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Điểm đến</th>
                                        <th>Người tạo</th>
                                        <th>Thời gian</th>
                                        <th style={{ textAlign: 'right' }}>Ngân sách</th>
                                        <th style={{ textAlign: 'right' }}>Đã chi</th>
                                        <th>Trạng thái</th>
                                        <th style={{ textAlign: 'right' }}>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {trips.filter(t => {
                                        if (deptFilter && t.user?.department?.name !== deptFilter) return false;
                                        if (statusFilter && t.status !== statusFilter) return false;
                                        if (monthFilter && (new Date(t.startDate).getMonth() + 1) !== Number(monthFilter)) return false;
                                        if (yearFilter && new Date(t.startDate).getFullYear() !== Number(yearFilter)) return false;
                                        return true;
                                    }).map((t) => {
                                        const status = TRIP_STATUS[t.status] || TRIP_STATUS.PLANNED;
                                        const totalExpenses = t.expenses?.reduce((sum, e) => sum + e.amount, 0) || 0;
                                        const hasExpenses = (t.expenses?.length || 0) > 0;
                                        const canManage = canManageTripRecord(t);
                                        return (
                                            <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => viewTripDetail(t.id)}>
                                                <td style={{ fontWeight: 600 }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                        <MapPin size={14} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                                                        <span>{t.destination}</span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div style={{ fontWeight: 500 }}>{t.user?.name || '—'}</div>
                                                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{t.user?.department?.name || ''}</div>
                                                </td>
                                                <td className="tabular-nums" style={{ color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                                                    {new Date(t.startDate).toLocaleDateString('vi-VN')} - {new Date(t.endDate).toLocaleDateString('vi-VN')}
                                                </td>
                                                <td className="tabular-nums" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{t.budget.toLocaleString('vi-VN')}đ</td>
                                                <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{totalExpenses.toLocaleString('vi-VN')}đ</td>
                                                <td><span className={`badge ${status.className}`}>{status.label}</span></td>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-secondary"
                                                            onClick={() => viewTripDetail(t.id)}
                                                            title="Xem chi tiết"
                                                        >
                                                            <Eye size={14} />
                                                        </button>
                                                        {canManage && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-sm btn-secondary"
                                                                    onClick={() => openEditModal(t)}
                                                                    title="Sửa chuyến công tác"
                                                                >
                                                                    <Edit2 size={14} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-sm btn-danger"
                                                                    onClick={() => openDeleteModal(t)}
                                                                    disabled={hasExpenses || deletingTripId === t.id}
                                                                    title={hasExpenses
                                                                        ? `Không thể xóa vì đã có ${t.expenses.length} hóa đơn được tải lên`
                                                                        : 'Xóa chuyến công tác'}
                                                                    style={{
                                                                        opacity: hasExpenses ? 0.45 : 1,
                                                                        cursor: hasExpenses ? 'not-allowed' : 'pointer',
                                                                    }}
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {/* ════════════ Trip Detail Modal ════════════ */}
            {selectedTrip && (
                <div className="modal-overlay" onClick={closeTripDetail}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title">Chi tiết chuyến công tác</h2>
                            <button className="modal-close" onClick={closeTripDetail}><X size={20} /></button>
                        </div>

                        {/* Tabs */}
                        <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid var(--color-border)', padding: '0 24px' }}>
                            {[
                                { key: 'info', label: 'Thông tin' },
                                { key: 'plan', label: `Kế hoạch (${totalActivities})` },
                                { key: 'expenses', label: `Chi phí (${tripDetail?.expenses?.length || 0})` },
                            ].map(tab => (
                                <button key={tab.key} onClick={() => setDetailTab(tab.key)}
                                    style={{
                                        padding: '10px 16px', fontSize: 13, fontWeight: 500,
                                        border: 'none', background: 'none', cursor: 'pointer',
                                        borderBottom: detailTab === tab.key ? '2px solid var(--color-primary)' : '2px solid transparent',
                                        color: detailTab === tab.key ? 'var(--color-primary)' : 'var(--color-text-muted)',
                                        marginBottom: -2,
                                    }}
                                >{tab.label}</button>
                            ))}
                        </div>

                        {detailLoading ? (
                            <div className="loading-center" style={{ minHeight: 200 }}><div className="spinner" /></div>
                        ) : tripDetail && (
                            <div className="modal-body" ref={detailBodyRef}>
                                {/* ── Tab: Thông tin ── */}
                                {detailTab === 'info' && (
                                    <div className="detail-grid">
                                        <div className="detail-row">
                                            <div className="detail-row__label"><MapPin size={14} /> Điểm đến</div>
                                            <div className="detail-row__value" style={{ fontWeight: 700 }}>{tripDetail.destination}</div>
                                        </div>
                                        {tripDetail.workLocation && (
                                            <div className="detail-row">
                                                <div className="detail-row__label"><Target size={14} /> Địa điểm làm việc</div>
                                                <div className="detail-row__value">{tripDetail.workLocation}</div>
                                            </div>
                                        )}
                                        {tripDetail.purpose && (
                                            <div className="detail-row">
                                                <div className="detail-row__label"><FileText size={14} /> Mục đích</div>
                                                <div className="detail-row__value">{tripDetail.purpose}</div>
                                            </div>
                                        )}
                                        <div className="detail-row">
                                            <div className="detail-row__label"><Calendar size={14} /> Thời gian</div>
                                            <div className="detail-row__value">
                                                {new Date(tripDetail.startDate).toLocaleDateString('vi-VN')} → {new Date(tripDetail.endDate).toLocaleDateString('vi-VN')}
                                            </div>
                                        </div>
                                        <div className="detail-row">
                                            <div className="detail-row__label"><CreditCard size={14} /> Ngân sách</div>
                                            <div className="detail-row__value detail-row__value--highlight">{tripDetail.budget.toLocaleString('vi-VN')}đ</div>
                                        </div>
                                        <div className="detail-row">
                                            <div className="detail-row__label"><Calendar size={14} /> Trạng thái</div>
                                            <div className="detail-row__value">
                                                {canManageTrip ? (
                                                    <select className="form-input" value={tripDetail.status}
                                                        onChange={(e) => handleStatusChange(tripDetail.id, e.target.value)}
                                                        style={{ padding: '6px 10px', fontSize: 13, width: 'auto', minWidth: 160 }}
                                                    >
                                                        <option value="PLANNED">Đã lên kế hoạch</option>
                                                        <option value="ONGOING">Đang diễn ra</option>
                                                        <option value="COMPLETED">Hoàn thành</option>
                                                        <option value="CANCELLED">Đã hủy</option>
                                                    </select>
                                                ) : (
                                                    <span className={`badge ${(TRIP_STATUS[tripDetail.status] || TRIP_STATUS.PLANNED).className}`}>
                                                        {(TRIP_STATUS[tripDetail.status] || TRIP_STATUS.PLANNED).label}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {canManageTrip && (
                                            <div style={{
                                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                flexWrap: 'wrap', gap: 10, marginTop: 14, paddingTop: 14,
                                                borderTop: '1px solid var(--color-border)',
                                            }}>
                                                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                                                    {(tripDetail.expenses?.length || 0) > 0
                                                        ? `Chuyến công tác đã có ${tripDetail.expenses.length} hóa đơn nên không thể xóa.`
                                                        : 'Chưa có hóa đơn phát sinh — bạn có thể chỉnh sửa hoặc xóa chuyến này.'}
                                                </span>
                                                <div style={{ display: 'flex', gap: 8 }}>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-secondary"
                                                        onClick={() => openEditModal(tripDetail)}
                                                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                                                    >
                                                        <Edit2 size={13} /> Sửa thông tin
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm"
                                                        onClick={() => openDeleteModal(tripDetail)}
                                                        disabled={(tripDetail.expenses?.length || 0) > 0 || deletingTripId === tripDetail.id}
                                                        title={(tripDetail.expenses?.length || 0) > 0
                                                            ? 'Không thể xóa vì đã có hóa đơn được tải lên'
                                                            : 'Xóa chuyến công tác'}
                                                        style={{
                                                            display: 'inline-flex', alignItems: 'center', gap: 6,
                                                            background: (tripDetail.expenses?.length || 0) > 0 ? 'rgba(148,163,184,0.12)' : 'rgba(239,68,68,0.1)',
                                                            color: (tripDetail.expenses?.length || 0) > 0 ? 'var(--color-text-muted)' : '#ef4444',
                                                            border: '1px solid transparent',
                                                            cursor: (tripDetail.expenses?.length || 0) > 0 ? 'not-allowed' : 'pointer',
                                                            opacity: (tripDetail.expenses?.length || 0) > 0 ? 0.55 : 1,
                                                        }}
                                                    >
                                                        <Trash2 size={13} /> Xóa chuyến
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* ── Tab: Kế hoạch ── */}
                                {detailTab === 'plan' && (
                                    <div>
                                        {/* Summary bar */}
                                        {totalActivities > 0 && (
                                            <div style={{
                                                display: 'flex', gap: 16, marginBottom: 16, padding: '12px 16px',
                                                borderRadius: 12, background: 'rgba(238,242,247,0.5)',
                                                fontSize: 13, flexWrap: 'wrap',
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    <CheckCircle2 size={14} style={{ color: '#10b981' }} />
                                                    <span>Hoàn thành: <strong>{completedCount}/{totalActivities}</strong></span>
                                                </div>
                                                {(() => {
                                                    const pct = totalActivities > 0 ? (completedCount / totalActivities) * 100 : 0;
                                                    return (
                                                        <div style={{ flex: 1, minWidth: 80, display: 'flex', alignItems: 'center' }}>
                                                            <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--color-border)', overflow: 'hidden' }}>
                                                                <div style={{ height: '100%', width: `${pct}%`, background: '#10b981', borderRadius: 3, transition: 'width 0.3s' }} />
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                                {totalEstimated > 0 && (
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                        <DollarSign size={14} style={{ color: '#f59e0b' }} />
                                                        <span>Dự trù: <strong>{totalEstimated.toLocaleString('vi-VN')}đ</strong></span>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Add button */}
                                        {canManageTrip && (
                                            <div style={{ marginBottom: 16 }}>
                                                {!showActivityForm ? (
                                                    <button className="btn btn-primary btn-sm" onClick={() => {
                                                        setShowActivityForm(true);
                                                        setActForm(prev => ({ ...prev, date: tripDetail.startDate?.split('T')[0] || '' }));
                                                    }}>
                                                        <Plus size={14} /> Thêm hoạt động
                                                    </button>
                                                ) : (
                                                    <form onSubmit={handleAddActivity} style={{
                                                        padding: 16, borderRadius: 12, background: 'rgba(238,242,247,0.5)',
                                                        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10,
                                                    }}>
                                                        <div style={{ gridColumn: '1 / -1', fontWeight: 600, fontSize: 14, marginBottom: 2 }}>
                                                            Thêm hoạt động mới
                                                        </div>
                                                        <input className="form-input" type="date" value={actForm.date}
                                                            onChange={(e) => setActForm(p => ({ ...p, date: e.target.value }))} required
                                                            style={{ fontSize: 13 }} />
                                                        <input className="form-input" type="time" value={actForm.time}
                                                            onChange={(e) => setActForm(p => ({ ...p, time: e.target.value }))}
                                                            style={{ fontSize: 13 }} />
                                                        <input className="form-input" value={actForm.title}
                                                            onChange={(e) => setActForm(p => ({ ...p, title: e.target.value }))}
                                                            placeholder="Tiêu đề hoạt động *" required
                                                            style={{ gridColumn: '1 / -1', fontSize: 13 }} />
                                                        <input className="form-input" value={actForm.location}
                                                            onChange={(e) => setActForm(p => ({ ...p, location: e.target.value }))}
                                                            placeholder="Địa điểm" style={{ fontSize: 13 }} />
                                                        <select className="form-input" value={actForm.type}
                                                            onChange={(e) => setActForm(p => ({ ...p, type: e.target.value }))}
                                                            style={{ fontSize: 13 }}>
                                                            {Object.entries(ACTIVITY_TYPES).map(([k, v]) => (
                                                                <option key={k} value={k}>{v.label}</option>
                                                            ))}
                                                        </select>
                                                        <input className="form-input"
                                                            placeholder="Dự trù chi phí (VNĐ)"
                                                            value={actForm.estimatedCost ? formatNumber(actForm.estimatedCost) : ''}
                                                            onChange={(e) => {
                                                                const raw = e.target.value.replace(/\D/g, '');
                                                                setActForm(p => ({ ...p, estimatedCost: raw }));
                                                            }}
                                                            style={{ fontSize: 13 }} />
                                                        <textarea className="form-input" value={actForm.description}
                                                            onChange={(e) => setActForm(p => ({ ...p, description: e.target.value }))}
                                                            placeholder="Ghi chú chi tiết..." rows={2}
                                                            style={{ gridColumn: '1 / -1', fontSize: 13, resize: 'vertical' }} />
                                                        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowActivityForm(false)}>Hủy</button>
                                                            <button type="submit" className="btn btn-primary btn-sm" disabled={actLoading}>
                                                                {actLoading ? 'Đang lưu...' : 'Thêm'}
                                                            </button>
                                                        </div>
                                                    </form>
                                                )}
                                            </div>
                                        )}

                                        {/* Timeline */}
                                        {totalActivities === 0 ? (
                                            <div style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-muted)' }}>
                                                <Calendar size={32} strokeWidth={1} style={{ marginBottom: 8, opacity: 0.5 }} />
                                                <div>Chưa có kế hoạch nào cho chuyến này</div>
                                            </div>
                                        ) : (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                                                {Object.entries(groupedActivities).map(([dateLabel, acts]) => (
                                                    <div key={dateLabel}>
                                                        <div style={{
                                                            fontSize: 13, fontWeight: 600, color: 'var(--color-primary)',
                                                            marginBottom: 8, textTransform: 'capitalize',
                                                            display: 'flex', alignItems: 'center', gap: 6,
                                                        }}>
                                                            <Calendar size={14} /> {dateLabel}
                                                        </div>
                                                        <div style={{ borderLeft: '2px solid var(--color-border)', paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                                            {acts.map((act) => {
                                                                const typeInfo = ACTIVITY_TYPES[act.type] || ACTIVITY_TYPES.other;
                                                                const TypeIcon = typeInfo.Icon;
                                                                return (
                                                                    <div key={act.id} style={{
                                                                        padding: '10px 14px', borderRadius: 10,
                                                                        background: act.completed ? 'rgba(16,185,129,0.04)' : 'rgba(238,242,247,0.5)',
                                                                        position: 'relative',
                                                                        opacity: act.completed ? 0.7 : 1,
                                                                    }}>
                                                                        {/* Timeline dot */}
                                                                        <div style={{
                                                                            position: 'absolute', left: -22, top: 14, width: 10, height: 10,
                                                                            borderRadius: '50%', background: act.completed ? '#10b981' : typeInfo.color,
                                                                            border: '2px solid white',
                                                                        }} />
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                                            <div style={{ display: 'flex', gap: 10, flex: 1 }}>
                                                                                {/* Checkbox */}
                                                                                {canManageTrip && (
                                                                                    <button onClick={() => handleToggleComplete(act)}
                                                                                        style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', marginTop: 1, flexShrink: 0 }}
                                                                                        title={act.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                                                                                    >
                                                                                        {act.completed
                                                                                            ? <CheckCircle2 size={18} style={{ color: '#10b981' }} />
                                                                                            : <Circle size={18} style={{ color: 'var(--color-border)' }} />
                                                                                        }
                                                                                    </button>
                                                                                )}
                                                                                <div style={{ flex: 1 }}>
                                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                                                        <TypeIcon size={14} style={{ color: typeInfo.color }} />
                                                                                        <span style={{
                                                                                            fontWeight: 600, fontSize: 14,
                                                                                            textDecoration: act.completed ? 'line-through' : 'none',
                                                                                        }}>
                                                                                            {act.title}
                                                                                        </span>
                                                                                        {act.time && (
                                                                                            <span style={{ fontSize: 12, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
                                                                                                <Clock size={11} /> {act.time}
                                                                                            </span>
                                                                                        )}
                                                                                        {act.estimatedCost > 0 && (
                                                                                            <span style={{
                                                                                                fontSize: 11, color: '#f59e0b', fontWeight: 500,
                                                                                                background: 'rgba(245,158,11,0.1)', padding: '1px 8px',
                                                                                                borderRadius: 10,
                                                                                            }}>
                                                                                                ~{act.estimatedCost.toLocaleString('vi-VN')}đ
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    {act.location && (
                                                                                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
                                                                                            <MapPin size={11} /> {act.location}
                                                                                        </div>
                                                                                    )}
                                                                                    {act.description && (
                                                                                        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>{act.description}</div>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                            {canManageTrip && (
                                                                                <button onClick={() => setDeleteActivityTarget(act)}
                                                                                    style={{
                                                                                        border: 'none', background: 'rgba(239,68,68,0.08)',
                                                                                        color: '#ef4444', padding: 5, borderRadius: 6,
                                                                                        cursor: 'pointer', flexShrink: 0,
                                                                                    }}
                                                                                    title="Xóa"
                                                                                >
                                                                                    <Trash2 size={13} />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* ── Tab: Chi phí ── */}
                                {detailTab === 'expenses' && (
                                    <div>
                                        {/* Budget progress bar */}
                                        {(() => {
                                            const totalSpent = (tripDetail.expenses || []).reduce((sum, e) => sum + e.amount, 0);
                                            const pct = tripDetail.budget > 0 ? Math.min((totalSpent / tripDetail.budget) * 100, 100) : 0;
                                            const overBudget = totalSpent > tripDetail.budget;
                                            return (
                                                <div style={{ marginBottom: 16, padding: '12px 16px', borderRadius: 12, background: 'rgba(238,242,247,0.5)' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                                                        <span>Đã chi: <strong>{totalSpent.toLocaleString('vi-VN')}đ</strong></span>
                                                        <span>Ngân sách: <strong>{tripDetail.budget.toLocaleString('vi-VN')}đ</strong></span>
                                                    </div>
                                                    <div style={{ height: 8, borderRadius: 4, background: 'var(--color-border)', overflow: 'hidden' }}>
                                                        <div style={{
                                                            height: '100%', borderRadius: 4, width: `${pct}%`,
                                                            background: overBudget ? '#ef4444' : pct > 80 ? '#f59e0b' : '#10b981',
                                                            transition: 'width 0.3s',
                                                        }} />
                                                    </div>
                                                    <div style={{ fontSize: 11, color: overBudget ? '#DC2626' : 'var(--color-text-muted)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                                                        {overBudget ? <><AlertTriangle size={12} aria-hidden="true" /> Vượt {(totalSpent - tripDetail.budget).toLocaleString('vi-VN')}đ</> : `${pct.toFixed(0)}% ngân sách`}
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {tripDetail.expenses?.length > 0 ? (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                                {tripDetail.expenses.map((exp) => {
                                                    const s = EXP_STATUS[exp.status] || EXP_STATUS.PENDING;
                                                    return (
                                                        <div key={exp.id} onClick={() => setExpenseModalId(exp.id)}
                                                            style={{
                                                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                                padding: '10px 14px', borderRadius: 10,
                                                                background: 'rgba(238,242,247,0.5)',
                                                                cursor: 'pointer', transition: 'background 0.2s',
                                                            }}
                                                            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-bg-hover)'}
                                                            onMouseLeave={(e) => e.currentTarget.style.background = 'var(--color-bg)'}
                                                        >
                                                            <div>
                                                                <div style={{ fontWeight: 500, fontSize: 14 }}>{getCategoryLabel(exp.invoiceType)}</div>
                                                                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                                                                    {new Date(exp.createdAt).toLocaleDateString('vi-VN')}
                                                                </div>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                                <span style={{ fontWeight: 600 }}>{exp.amount.toLocaleString('vi-VN')}đ</span>
                                                                <span className={`badge ${s.className}`}>{s.label}</span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <p style={{ color: 'var(--color-text-muted)', fontSize: 13, textAlign: 'center', padding: 20 }}>
                                                Chưa có chi phí nào gắn với chuyến này
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ════════════ Edit Trip Modal ════════════ */}
            {editingTrip && (
                <div className="modal-overlay" onClick={() => !savingEdit && setEditingTrip(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 600 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title">Sửa chuyến công tác</h2>
                            <button className="modal-close" onClick={() => !savingEdit && setEditingTrip(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateTrip} className="modal-body">
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                <div className="form-group">
                                    <label>Điểm đến <span className="required-star">*</span></label>
                                    <input
                                        className="form-input"
                                        placeholder="Nhập hoặc chọn điểm đến"
                                        value={editForm.destination}
                                        onChange={(e) => setEditForm({ ...editForm, destination: e.target.value })}
                                        list="dest-suggestions"
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Địa điểm làm việc</label>
                                    <input
                                        className="form-input"
                                        placeholder="Công ty ABC, 123 Nguyễn Văn Linh"
                                        value={editForm.workLocation}
                                        onChange={(e) => setEditForm({ ...editForm, workLocation: e.target.value })}
                                    />
                                </div>
                                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                    <label>Mục đích</label>
                                    <input
                                        className="form-input"
                                        placeholder="Họp đối tác + khảo sát thị trường"
                                        value={editForm.purpose}
                                        onChange={(e) => setEditForm({ ...editForm, purpose: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Ngày đi <span className="required-star">*</span></label>
                                    <input
                                        className="form-input"
                                        type="date"
                                        value={editForm.startDate}
                                        onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Ngày về <span className="required-star">*</span></label>
                                    <input
                                        className="form-input"
                                        type="date"
                                        value={editForm.endDate}
                                        onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Ngân sách (VNĐ) <span className="required-star">*</span></label>
                                    <input
                                        className="form-input"
                                        placeholder="5.000.000"
                                        value={editForm.budget ? formatNumber(editForm.budget) : ''}
                                        onChange={(e) => {
                                            const raw = e.target.value.replace(/\D/g, '');
                                            setEditForm({ ...editForm, budget: raw });
                                        }}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Trạng thái</label>
                                    <select
                                        className="form-input"
                                        value={editForm.status}
                                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                    >
                                        <option value="PLANNED">Đã lên kế hoạch</option>
                                        <option value="ONGOING">Đang diễn ra</option>
                                        <option value="COMPLETED">Hoàn thành</option>
                                        <option value="CANCELLED">Đã hủy</option>
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setEditingTrip(null)}
                                    disabled={savingEdit}
                                >
                                    Hủy
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                                    {savingEdit ? <><Loader2 size={14} className="spin" aria-hidden="true" /> Đang lưu...</> : 'Lưu thay đổi'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ════════════ Delete Trip Confirm Modal ════════════ */}
            {deleteTarget && (
                <div className="modal-overlay" onClick={() => !deletingTripId && setDeleteTarget(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ef4444' }}>
                                <AlertTriangle size={18} />
                                Xác nhận xóa chuyến công tác
                            </h2>
                            <button className="modal-close" onClick={() => !deletingTripId && setDeleteTarget(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn xóa chuyến công tác đến <strong>{deleteTarget.destination}</strong>?
                            </p>
                            <div style={{
                                padding: '12px 14px',
                                borderRadius: 10,
                                background: 'rgba(239, 68, 68, 0.06)',
                                border: '1px solid rgba(239, 68, 68, 0.2)',
                                fontSize: 13,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                                marginBottom: 16,
                            }}>
                                <div>
                                    <span style={{ color: 'var(--color-text-muted)' }}>Thời gian: </span>
                                    <strong>
                                        {new Date(deleteTarget.startDate).toLocaleDateString('vi-VN')} → {new Date(deleteTarget.endDate).toLocaleDateString('vi-VN')}
                                    </strong>
                                </div>
                                <div>
                                    <span style={{ color: 'var(--color-text-muted)' }}>Ngân sách: </span>
                                    <strong>{Number(deleteTarget.budget || 0).toLocaleString('vi-VN')}đ</strong>
                                </div>
                                {deleteTarget.user?.name && (
                                    <div>
                                        <span style={{ color: 'var(--color-text-muted)' }}>Người tạo: </span>
                                        <strong>{deleteTarget.user.name}</strong>
                                    </div>
                                )}
                            </div>
                            <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                                Chuyến công tác chưa có hóa đơn nào. Sau khi xóa, dữ liệu chuyến và lịch trình kế hoạch đi kèm sẽ bị xóa vĩnh viễn.
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setDeleteTarget(null)}
                                    disabled={Boolean(deletingTripId)}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={confirmDeleteTrip}
                                    disabled={Boolean(deletingTripId)}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                                >
                                    <Trash2 size={14} />
                                    {deletingTripId ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ════════════ Delete Activity Confirm Modal ════════════ */}
            {deleteActivityTarget && (
                <div className="modal-overlay" onClick={() => !deletingActivity && setDeleteActivityTarget(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ef4444' }}>
                                <AlertTriangle size={18} />
                                Xác nhận xóa hoạt động
                            </h2>
                            <button className="modal-close" onClick={() => !deletingActivity && setDeleteActivityTarget(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn xóa hoạt động{' '}
                                <strong>{deleteActivityTarget.title || deleteActivityTarget.name || 'này'}</strong> khỏi lịch trình?
                            </p>
                            {deleteActivityTarget.date && (
                                <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
                                    Ngày: <strong>{new Date(deleteActivityTarget.date).toLocaleDateString('vi-VN')}</strong>
                                </p>
                            )}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setDeleteActivityTarget(null)}
                                    disabled={deletingActivity}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={confirmDeleteActivity}
                                    disabled={deletingActivity}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                                >
                                    <Trash2 size={14} />
                                    {deletingActivity ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {expenseModalId && (
                <ExpenseDetailModal expenseId={expenseModalId} onClose={() => setExpenseModalId(null)} />
            )}
        </div>
    );
}
