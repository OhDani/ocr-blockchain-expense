/**
 * AdminSettings.jsx — Cấu hình hệ thống (Hạn mức, Phòng ban, Nhật ký)
 */

import { useState, useEffect } from 'react';
import { adminAPI } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Settings, Users, Shield, History, Plus, Save, Trash2, ShieldAlert, Globe, ShieldCheck, Building2, Pencil, X, AlertTriangle } from 'lucide-react';
import './AdminSettings.css';

const formatNumber = (val) => {
    if (val == null) return '';
    const num = val.toString().replace(/\D/g, '');
    return num.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export default function AdminSettings() {
    const [activeTab, setActiveTab] = useState('policy');
    const toast = useToast();

    return (
        <div>
            <div className="page-header">
                <h1>Cấu hình hệ thống</h1>
                <p style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>Quản lý hạn mức chi tiêu, phòng ban và nhật ký hệ thống</p>
            </div>

            <div className="settings-tabs">
                <button className={`settings-tab ${activeTab === 'company' ? 'active' : ''}`} onClick={() => setActiveTab('company')}>
                    <Building2 size={16} /> Thông tin doanh nghiệp
                </button>
                <button className={`settings-tab ${activeTab === 'policy' ? 'active' : ''}`} onClick={() => setActiveTab('policy')}>
                    <Shield size={16} /> Hạn mức chi tiêu
                </button>
                <button className={`settings-tab ${activeTab === 'departments' ? 'active' : ''}`} onClick={() => setActiveTab('departments')}>
                    <Users size={16} /> Phòng ban
                </button>
                <button className={`settings-tab ${activeTab === 'domains' ? 'active' : ''}`} onClick={() => setActiveTab('domains')}>
                    <Globe size={16} /> Tên miền Google SSO
                </button>
                <button className={`settings-tab ${activeTab === 'audit' ? 'active' : ''}`} onClick={() => setActiveTab('audit')}>
                    <History size={16} /> Nhật ký hệ thống
                </button>
            </div>

            <div className="card">
                {activeTab === 'company' && <CompanyTab toast={toast} />}
                {activeTab === 'policy' && <PolicyTab toast={toast} />}
                {activeTab === 'departments' && <DepartmentsTab toast={toast} />}
                {activeTab === 'domains' && <DomainsTab toast={toast} />}
                {activeTab === 'audit' && <AuditLogTab toast={toast} />}
            </div>
        </div>
    );
}

function PolicyTab({ toast }) {
    const [limits, setLimits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(null);

    useEffect(() => {
        adminAPI.policyLimits().then(res => setLimits(res.data)).catch(console.error).finally(() => setLoading(false));
    }, []);

    const handleSave = async (limit) => {
        setSaving(limit.id);
        try {
            await adminAPI.updatePolicyLimit(limit.id, {
                dailyLimit: Number(limit.dailyLimit),
                perInvoiceLimit: Number(limit.perInvoiceLimit),
                totalPerTripLimit: Number(limit.totalPerTripLimit)
            });
            toast('Cập nhật hạn mức thành công!', 'success');
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setSaving(null);
        }
    };

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    const translateRole = (r) => r === 'ADMIN' ? 'Quản trị viên' : r === 'MANAGER' ? 'Quản lý' : 'Nhân viên';

    return (
        <div>
            <h3 style={{ marginBottom: 20 }}>Hạn mức chi tiêu tự động (AI Policy Engine)</h3>
            <div style={{ display: 'grid', gap: 20 }}>
                {limits.map((l, index) => (
                    <div key={l.id} className="policy-card">
                        <div className="policy-header">
                            <h4>{translateRole(l.role)}</h4>
                            <span className="badge badge-info">{l.role}</span>
                        </div>
                        <div className="policy-grid">
                            <div className="form-group">
                                <label>Giới hạn/Ngày (VND)</label>
                                <input type="text" className="form-input" value={formatNumber(l.dailyLimit)}
                                    onChange={(e) => {
                                        const raw = e.target.value.replace(/\D/g, '');
                                        const newLimits = [...limits];
                                        newLimits[index].dailyLimit = raw;
                                        setLimits(newLimits);
                                    }}
                                />
                            </div>
                            <div className="form-group">
                                <label>Giới hạn/Hoá đơn (VND)</label>
                                <input type="text" className="form-input" value={formatNumber(l.perInvoiceLimit)}
                                    onChange={(e) => {
                                        const raw = e.target.value.replace(/\D/g, '');
                                        const newLimits = [...limits];
                                        newLimits[index].perInvoiceLimit = raw;
                                        setLimits(newLimits);
                                    }}
                                />
                            </div>
                            <div className="form-group">
                                <label>Tổng ngân sách chuyến đi (VND)</label>
                                <input type="text" className="form-input" value={formatNumber(l.totalPerTripLimit)}
                                    onChange={(e) => {
                                        const raw = e.target.value.replace(/\D/g, '');
                                        const newLimits = [...limits];
                                        newLimits[index].totalPerTripLimit = raw;
                                        setLimits(newLimits);
                                    }}
                                />
                            </div>
                        </div>
                        <div style={{ textAlign: 'right', marginTop: 16 }}>
                            <button className="btn btn-primary" onClick={() => handleSave(l)} disabled={saving === l.id}>
                                <Save size={14} style={{ marginRight: 6 }} /> Lưu thay đổi
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function DepartmentsTab({ toast }) {
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newName, setNewName] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [creating, setCreating] = useState(false);

    // State cho Modal sửa phòng ban
    const [editingDept, setEditingDept] = useState(null);
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [updating, setUpdating] = useState(false);

    // State cho Modal xác nhận xóa phòng ban
    const [deleteDept, setDeleteDept] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const fetchDepts = () => {
        setLoading(true);
        adminAPI.departmentsList().then(res => setDepartments(res.data)).catch(console.error).finally(() => setLoading(false));
    };

    useEffect(() => { fetchDepts(); }, []);

    const handleCreate = async () => {
        if (!newName.trim()) return toast('Nhập tên phòng ban', 'warning');
        setCreating(true);
        try {
            await adminAPI.createDepartment({ name: newName.trim(), description: newDesc.trim() });
            toast('Thêm phòng ban thành công', 'success');
            setNewName(''); setNewDesc('');
            fetchDepts();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setCreating(false);
        }
    };

    const openEditModal = (dept) => {
        setEditingDept(dept);
        setEditName(dept.name || '');
        setEditDesc(dept.description || '');
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        if (!editName.trim()) return toast('Tên phòng ban không được để trống', 'warning');
        setUpdating(true);
        try {
            await adminAPI.updateDepartment(editingDept.id, {
                name: editName.trim(),
                description: editDesc.trim(),
            });
            toast('Cập nhật thông tin phòng ban thành công', 'success');
            setEditingDept(null);
            fetchDepts();
        } catch (err) {
            toast(err.message || 'Lỗi cập nhật phòng ban', 'error');
        } finally {
            setUpdating(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteDept) return;
        setDeleting(true);
        try {
            await adminAPI.deleteDepartment(deleteDept.id);
            toast(`Đã xóa phòng ban "${deleteDept.name}"`, 'success');
            setDeleteDept(null);
            fetchDepts();
        } catch (err) {
            toast(err.message || 'Lỗi xóa phòng ban', 'error');
        } finally {
            setDeleting(false);
        }
    };

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h3>Quản lý Phòng Ban</h3>
            </div>

            <div className="policy-card" style={{ marginBottom: 24 }}>
                <h4 style={{ marginBottom: 12 }}>Thêm mới phòng ban</h4>
                <div className="dept-add-row">
                    <input type="text" className="form-input" placeholder="Tên phòng ban..." value={newName} onChange={e => setNewName(e.target.value)} style={{ flex: 1 }} />
                    <input type="text" className="form-input" placeholder="Mô tả..." value={newDesc} onChange={e => setNewDesc(e.target.value)} style={{ flex: 2 }} />
                    <button className="btn btn-primary" onClick={handleCreate} disabled={creating}><Plus size={16} /> Thêm</button>
                </div>
            </div>

            <table className="data-table">
                <thead>
                    <tr>
                        <th>Tên phòng ban</th>
                        <th>Mô tả</th>
                        <th>Nhân sự</th>
                        <th>Ngày tạo</th>
                        <th style={{ width: 110 }}>Công cụ</th>
                    </tr>
                </thead>
                <tbody>
                    {departments.map(d => (
                        <tr key={d.id}>
                            <td style={{ fontWeight: 600 }}>{d.name}</td>
                            <td style={{ color: 'var(--color-text-secondary)' }}>{d.description || '—'}</td>
                            <td><span className="badge badge-info">{d._count?.users || 0}</span></td>
                            <td style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>{new Date(d.createdAt).toLocaleDateString('vi-VN')}</td>
                            <td>
                                <div className="dept-actions">
                                    <button
                                        className="btn btn-sm btn-secondary"
                                        onClick={() => openEditModal(d)}
                                        title="Sửa thông tin phòng ban"
                                    >
                                        <Pencil size={14} />
                                    </button>
                                    <button
                                        className="btn btn-sm btn-danger"
                                        onClick={() => setDeleteDept(d)}
                                        disabled={d._count?.users > 0}
                                        title={d._count?.users > 0 ? 'Phòng ban đang có nhân sự, không thể xóa' : 'Xóa phòng ban'}
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                    {departments.length === 0 && (
                        <tr><td colSpan={5} style={{ textAlign: 'center', padding: 20 }}>Chưa có phòng ban nào</td></tr>
                    )}
                </tbody>
            </table>

            {/* Modal sửa thông tin phòng ban */}
            {editingDept && (
                <div className="modal-overlay" onClick={() => !updating && setEditingDept(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title">Sửa thông tin phòng ban</h2>
                            <button className="modal-close" onClick={() => !updating && setEditingDept(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <form className="modal-body" onSubmit={handleUpdate}>
                            <div className="form-group" style={{ marginBottom: 14 }}>
                                <label>Tên phòng ban *</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="Nhập tên phòng ban..."
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    autoFocus
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>Mô tả</label>
                                <textarea
                                    className="form-input"
                                    rows={3}
                                    placeholder="Nhập mô tả chức năng phòng ban..."
                                    value={editDesc}
                                    onChange={(e) => setEditDesc(e.target.value)}
                                />
                            </div>
                            <div className="dept-modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setEditingDept(null)} disabled={updating}>
                                    Hủy
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={updating}>
                                    <Save size={14} /> {updating ? 'Đang lưu...' : 'Lưu thay đổi'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal xác nhận xóa phòng ban */}
            {deleteDept && (
                <div className="modal-overlay" onClick={() => !deleting && setDeleteDept(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title">Xác nhận xóa phòng ban</h2>
                            <button className="modal-close" onClick={() => !deleting && setDeleteDept(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="dept-delete-warning">
                                <AlertTriangle size={20} className="dept-delete-warning__icon" />
                                <div>
                                    Bạn có chắc chắn muốn xóa phòng ban <strong>{deleteDept.name}</strong> không?
                                    <div style={{ marginTop: 4, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                                        Hành động này không thể hoàn tác.
                                    </div>
                                </div>
                            </div>
                            <div className="dept-modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setDeleteDept(null)} disabled={deleting}>
                                    Hủy
                                </button>
                                <button type="button" className="btn btn-danger" onClick={handleConfirmDelete} disabled={deleting}>
                                    <Trash2 size={14} /> {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


function AuditLogTab({ toast }) {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        adminAPI.auditLogs().then(res => setLogs(res.data)).catch(console.error).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    const ACTION_MAP = {
        'APPROVE_EXPENSE': { label: 'Duyệt chi phí', color: '#10b981' },
        'RETRY_EXPENSE_BLOCKCHAIN': { label: 'Thử lại Blockchain', color: '#8b5cf6' },
        'REJECT_EXPENSE': { label: 'Từ chối chi phí', color: '#ef4444' },
        'UPDATE_POLICY': { label: 'Cập nhật hạn mức', color: '#f59e0b' },
        'CREATE_USER': { label: 'Tạo tài khoản', color: '#3b82f6' },
    };

    /** Chuyển details JSON sang tiếng Việt dễ đọc */
    const formatDetails = (details) => {
        if (!details || typeof details !== 'object') return null;
        const labelMap = {
            amount: 'Số tiền',
            newStatus: 'Trạng thái mới',
            reason: 'Lý do',
            role: 'Vai trò',
            dailyLimit: 'Hạn mức/ngày',
            perInvoiceLimit: 'Hạn mức/hóa đơn',
            totalPerTripLimit: 'Hạn mức/chuyến',
        };
        const statusMap = {
            APPROVED: 'Đã duyệt',
            REIMBURSED: 'Đã hoàn ứng',
            REJECTED: 'Bị từ chối',
            PENDING: 'Đang chờ duyệt',
        };
        const entries = Object.entries(details).filter(([, v]) => v != null);
        if (entries.length === 0) return null;
        return entries.map(([key, value]) => {
            const label = labelMap[key] || key;
            let display = value;
            if (key === 'amount' || key === 'dailyLimit' || key === 'perInvoiceLimit' || key === 'totalPerTripLimit') {
                display = Number(value).toLocaleString('vi-VN') + 'đ';
            } else if (key === 'newStatus') {
                display = statusMap[value] || value;
            }
            return `${label}: ${display}`;
        }).join(' · ');
    };

    return (
        <div>
            <h3 style={{ marginBottom: 20 }}>Lịch sử hoạt động Hệ thống</h3>
            {logs.length === 0 ? (
                <div className="empty-state">
                    <ShieldAlert size={40} style={{ opacity: 0.5 }} />
                    <div className="empty-state__text">Chưa có bản ghi nhật ký</div>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {logs.map(log => {
                        const act = ACTION_MAP[log.action] || { label: log.action, color: '#64748b' };
                        const detailStr = formatDetails(log.details);
                        return (
                            <div key={log.id} style={{ padding: 16, border: '1px solid var(--color-border)', borderRadius: 12, display: 'flex', gap: 16, alignItems: 'center' }}>
                                <div style={{ minWidth: 140 }}>
                                    <div style={{ fontWeight: 600, color: act.color, fontSize: 13, marginBottom: 4 }}>{act.label}</div>
                                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{new Date(log.createdAt).toLocaleString('vi-VN')}</div>
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 500, fontSize: 14 }}>{log.user?.name || 'Hệ thống'} <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}>({log.user?.email})</span></div>
                                    {detailStr && (
                                        <div style={{ marginTop: 6, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                                            {detailStr}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    );
}

function DomainsTab({ toast }) {
    const [domains, setDomains] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newDomain, setNewDomain] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [deleting, setDeleting] = useState(null);

    const fetchDomains = async () => {
        try {
            const res = await adminAPI.domains();
            if (res.success && res.data) {
                setDomains(res.data);
            }
        } catch (err) {
            console.error('Lỗi tải danh sách domain:', err);
            toast('Không thể tải danh sách tên miền: ' + (err.message || ''), 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDomains();
    }, []);

    const handleAdd = async (e) => {
        e.preventDefault();
        const trimmed = newDomain.trim();
        if (!trimmed) {
            toast('Vui lòng nhập tên miền', 'warning');
            return;
        }

        setSubmitting(true);
        try {
            const res = await adminAPI.addDomain(trimmed);
            if (res.success) {
                toast(res.message || 'Đã cấp phép tên miền thành công!', 'success');
                setDomains(res.data);
                setNewDomain('');
            }
        } catch (err) {
            toast(err.message || 'Lỗi khi thêm tên miền', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (domain) => {
        if (!window.confirm(`Bạn có chắc muốn xóa quyền truy cập của tên miền @${domain}? Người dùng email đuôi này sẽ không thể đăng nhập Google SSO nữa.`)) {
            return;
        }

        setDeleting(domain);
        try {
            const res = await adminAPI.removeDomain(domain);
            if (res.success) {
                toast(res.message || `Đã xóa tên miền @${domain}`, 'success');
                setDomains(res.data);
            }
        } catch (err) {
            toast(err.message || 'Lỗi khi xóa tên miền', 'error');
        } finally {
            setDeleting(null);
        }
    };

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: 40 }}>
                <span className="spinner" style={{ width: 24, height: 24 }} />
                <div style={{ marginTop: 12, color: 'var(--color-text-muted)', fontSize: 13 }}>Đang tải danh sách tên miền...</div>
            </div>
        );
    }

    return (
        <div>
            <div style={{ marginBottom: 24 }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 8px 0' }}>
                    <Globe size={18} color="var(--color-primary)" /> Quản lý Tên miền Google SSO (Domain Whitelist)
                </h3>
                <p style={{ color: 'var(--color-text-muted)', fontSize: 13, margin: 0, lineHeight: 1.5 }}>
                    Chỉ cho phép các tài khoản email thuộc các tên miền dưới đây đăng nhập bằng <strong>Google Identity Services (OAuth 2.0)</strong>. Hệ thống tự động chặn mọi email cá nhân lạ (như @gmail.com). Khi thêm hoặc xóa ở đây, hệ thống <strong>áp dụng tức thì theo thời gian thực mà không cần khởi động lại máy chủ</strong>.
                </p>
            </div>

            {/* Form thêm domain */}
            <form onSubmit={handleAdd} style={{ display: 'flex', gap: 12, marginBottom: 28, maxWidth: 580 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                    <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', fontWeight: 600 }}>@</span>
                    <input
                        type="text"
                        className="form-input"
                        placeholder="Nhập tên miền mới (ví dụ: vku.udn.vn, fpt.edu.vn, company.vn)"
                        value={newDomain}
                        onChange={(e) => setNewDomain(e.target.value)}
                        style={{ paddingLeft: 32 }}
                        disabled={submitting}
                    />
                </div>
                <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting || !newDomain.trim()}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}
                >
                    {submitting ? (
                        <>
                            <span className="spinner" style={{ width: 14, height: 14 }} />
                            <span>Đang thêm...</span>
                        </>
                    ) : (
                        <>
                            <Plus size={16} />
                            <span>Cấp phép Domain</span>
                        </>
                    )}
                </button>
            </form>

            {/* Danh sách domain đang cấp phép */}
            <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 12 }}>
                    Tên miền đang được cấp phép ({domains.length}):
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
                    {domains.map((dom) => (
                        <div
                            key={dom}
                            style={{
                                border: '1px solid var(--color-border)',
                                borderRadius: 10,
                                padding: '14px 16px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                background: 'var(--color-bg-secondary, #f8fafc)',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
                                    <ShieldCheck size={18} />
                                </div>
                                <div>
                                    <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-text)' }}>
                                        @{dom}
                                    </div>
                                    <div style={{ fontSize: 11, color: '#10b981', display: 'flex', alignItems: 'center', gap: 4 }}>
                                        ● Đang kích hoạt
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleDelete(dom)}
                                disabled={deleting === dom}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: 6,
                                    borderRadius: 6,
                                    color: 'var(--color-text-muted)',
                                    transition: 'all 0.2s',
                                }}
                                title={`Xóa quyền truy cập của tên miền @${dom}`}
                                onMouseEnter={(e) => e.currentTarget.style.color = '#ef4444'}
                                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-text-muted)'}
                            >
                                {deleting === dom ? (
                                    <span className="spinner" style={{ width: 14, height: 14 }} />
                                ) : (
                                    <Trash2 size={16} />
                                )}
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function CompanyTab({ toast }) {
    const [form, setForm] = useState({
        companyName: '',
        taxCode: '',
        address: '',
        email: '',
        phone: '',
        website: '',
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        adminAPI.company()
            .then(res => {
                if (res.data) setForm(res.data);
            })
            .catch(err => toast(err.message, 'error'))
            .finally(() => setLoading(false));
    }, [toast]);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await adminAPI.updateCompany(form);
            toast('Đã cập nhật thông tin doanh nghiệp thành công!', 'success');
            if (res.data) setForm(res.data);
        } catch (err) {
            toast(err.message || 'Lỗi khi cập nhật', 'error');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <div>
                    <h3 style={{ margin: 0, fontSize: 16 }}>Định danh doanh nghiệp (Enterprise Identity)</h3>
                    <p style={{ margin: '4px 0 0', color: 'var(--color-text-muted)', fontSize: 13 }}>
                        Thông tin doanh nghiệp sẽ tự động hiển thị trên toàn bộ biểu mẫu báo cáo tài chính (PDF, Excel, bản in).
                    </p>
                </div>
                <span className="badge badge-success">Dedicated Instance</span>
            </div>

            <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, maxWidth: 800 }}>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Tên doanh nghiệp / Đơn vị chủ quản *</label>
                    <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="VD: Công ty Cổ phần Công nghệ VKU Global"
                        value={form.companyName}
                        onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    />
                </div>

                <div className="form-group">
                    <label>Mã số thuế (MST)</label>
                    <input
                        type="text"
                        className="form-input"
                        placeholder="VD: 0402123456"
                        value={form.taxCode || ''}
                        onChange={(e) => setForm({ ...form, taxCode: e.target.value })}
                    />
                </div>

                <div className="form-group">
                    <label>Số điện thoại liên hệ</label>
                    <input
                        type="text"
                        className="form-input"
                        placeholder="VD: 0236 3667 117"
                        value={form.phone || ''}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Địa chỉ trụ sở chính</label>
                    <input
                        type="text"
                        className="form-input"
                        placeholder="VD: 470 Đường Trần Đại Nghĩa, Khu đô thị Đại học Đà Nẵng"
                        value={form.address || ''}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                    />
                </div>

                <div className="form-group">
                    <label>Email liên hệ công vụ</label>
                    <input
                        type="email"
                        className="form-input"
                        placeholder="VD: contact@vku.udn.vn"
                        value={form.email || ''}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                </div>

                <div className="form-group">
                    <label>Website doanh nghiệp</label>
                    <input
                        type="text"
                        className="form-input"
                        placeholder="VD: https://vku.udn.vn"
                        value={form.website || ''}
                        onChange={(e) => setForm({ ...form, website: e.target.value })}
                    />
                </div>

                <div style={{ gridColumn: '1 / -1', marginTop: 12 }}>
                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={saving}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                        <Save size={15} /> {saving ? 'Đang lưu...' : 'Lưu thông tin doanh nghiệp'}
                    </button>
                </div>
            </form>
        </div>
    );
}
