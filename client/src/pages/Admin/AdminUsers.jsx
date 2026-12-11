/**
 * AdminUsers.jsx — Quản lý danh sách nhân viên (Admin & Manager)
 * Hỗ trợ tạo đơn lẻ với đuôi domain công ty, tạo hàng loạt (Excel/Dán) & giám sát ví Web3
 */

import { useState, useEffect, useMemo } from 'react';
import { adminAPI, getAssetUrl } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
    Users, Shield, UserCheck, Search, Plus, X, Trash2,
    FileSpreadsheet, Download, UploadCloud, CheckCircle2, AlertTriangle,
} from 'lucide-react';
import Pagination, { usePagination } from '../../components/Pagination/Pagination.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const ROLE_MAP = {
    ADMIN: { label: 'Quản trị viên', icon: Shield, badgeClass: 'badge-danger', color: '#DC2626' },
    MANAGER: { label: 'Trưởng phòng', icon: UserCheck, badgeClass: 'badge-warning', color: '#D97706' },
    EMPLOYEE: { label: 'Nhân viên', icon: Users, badgeClass: 'badge-info', color: '#2563EB' },
};

export default function AdminUsers() {
    const { user: currentUser } = useAuth();
    const isAdmin = currentUser?.role === 'ADMIN';
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterRole, setFilterRole] = useState('');
    const [filterDept, setFilterDept] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const toast = useToast();

    // Modal & Form State
    const [showForm, setShowForm] = useState(false);
    const [activeTab, setActiveTab] = useState('single'); // 'single' | 'bulk'
    const [creating, setCreating] = useState(false);
    const [deleteTargetUser, setDeleteTargetUser] = useState(null);
    const [deletingUser, setDeletingUser] = useState(false);
    const [dbDepartments, setDbDepartments] = useState([]);
    const [allowedDomains, setAllowedDomains] = useState(['company.vn', 'vku.udn.vn']);

    // Form Tạo đơn lẻ
    const [form, setForm] = useState({
        name: '',
        emailPrefix: '',
        domain: 'company.vn',
        password: 'employee123',
        role: 'EMPLOYEE',
        departmentId: '',
    });

    // Form Tạo hàng loạt
    const [bulkText, setBulkText] = useState('');
    const [bulkDepartmentId, setBulkDepartmentId] = useState('');
    const [bulkRole, setBulkRole] = useState('EMPLOYEE');
    const [bulkDomain, setBulkDomain] = useState('company.vn');
    const [bulkPassword, setBulkPassword] = useState('employee123');
    const [bulkCreating, setBulkCreating] = useState(false);

    const fetchUsers = () => {
        setLoading(true);
        adminAPI.users()
            .then((res) => {
                setUsers(res.data || []);
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        fetchUsers();
        adminAPI.departmentsList()
            .then(res => setDbDepartments(res.data || []))
            .catch(console.error);

        adminAPI.domains()
            .then(res => {
                if (res.data && res.data.length > 0) {
                    setAllowedDomains(res.data);
                    setForm(prev => ({ ...prev, domain: res.data[0] }));
                    setBulkDomain(res.data[0]);
                }
            })
            .catch(() => {});
    }, []);

    // Danh sách phòng ban unique cho bộ lọc
    const departments = useMemo(() => {
        const depts = [...new Set(users.map(u => u.department?.name).filter(Boolean))];
        return depts.sort();
    }, [users]);

    // Lọc danh sách
    const filtered = useMemo(() => {
        return users.filter(u => {
            if (filterRole && u.role !== filterRole) return false;
            if (filterDept && u.department?.name !== filterDept) return false;
            if (search) {
                const q = search.toLowerCase();
                if (!u.name?.toLowerCase().includes(q) && !u.email?.toLowerCase().includes(q)) return false;
            }
            return true;
        });
    }, [users, filterRole, filterDept, search]);

    useEffect(() => { setPage(1); }, [filterRole, filterDept, search]);

    const { totalPages, getPage } = usePagination(filtered, 10);
    const paginatedUsers = getPage(page);

    // Thống kê vai trò
    const roleCounts = users.reduce((acc, u) => {
        acc[u.role] = (acc[u.role] || 0) + 1;
        return acc;
    }, {});

    // Xử lý tạo 1 nhân viên
    const handleCreateUser = async (e) => {
        e.preventDefault();
        setCreating(true);
        try {
            const domainClean = form.domain.replace(/^@/, '');
            const fullEmail = `${form.emailPrefix.trim().toLowerCase()}@${domainClean}`;

            const payload = {
                name: form.name.trim(),
                email: fullEmail,
                password: form.password || 'employee123',
                role: isAdmin ? form.role : 'EMPLOYEE',
                departmentId: isAdmin ? (form.departmentId || null) : (currentUser?.departmentId || null),
            };

            await adminAPI.createUser(payload);
            toast('Tạo tài khoản nhân viên thành công!', 'success');
            setShowForm(false);
            setForm({
                name: '',
                emailPrefix: '',
                domain: allowedDomains[0] || 'company.vn',
                password: 'employee123',
                role: 'EMPLOYEE',
                departmentId: '',
            });
            fetchUsers();
        } catch (err) {
            toast(err.message || 'Lỗi tạo nhân viên', 'error');
        } finally {
            setCreating(false);
        }
    };

    // Phân tích danh sách nhập hàng loạt (từ Textarea hoặc Excel)
    const parsedBulkUsers = useMemo(() => {
        if (!bulkText.trim()) return [];
        const lines = bulkText.split('\n').map(l => l.trim()).filter(Boolean);
        const existingEmails = new Set(users.map(u => u.email.toLowerCase()));
        const seenInBatch = new Set();
        const domainClean = bulkDomain.replace(/^@/, '');

        return lines.map((line, idx) => {
            const parts = line.split(/[,\t;]/).map(p => p.trim()).filter(Boolean);
            let name = parts[0] || '';
            let rawEmail = parts[1] || '';

            if (parts.length === 1) {
                if (parts[0].includes('@')) {
                    rawEmail = parts[0];
                    name = parts[0].split('@')[0];
                } else {
                    name = parts[0];
                    rawEmail = parts[0].toLowerCase().replace(/\s+/g, '.');
                }
            }

            let fullEmail = rawEmail;
            if (!fullEmail.includes('@')) {
                fullEmail = `${rawEmail.replace(/@.*$/, '')}@${domainClean}`;
            }
            fullEmail = fullEmail.toLowerCase();

            let status = 'VALID';
            let statusMessage = 'Hợp lệ';

            if (!name) {
                status = 'INVALID';
                statusMessage = 'Thiếu họ tên';
            } else if (!rawEmail) {
                status = 'INVALID';
                statusMessage = 'Thiếu email';
            } else if (existingEmails.has(fullEmail)) {
                status = 'DUPLICATE';
                statusMessage = 'Email đã tồn tại';
            } else if (seenInBatch.has(fullEmail)) {
                status = 'DUPLICATE_BATCH';
                statusMessage = 'Trùng trong danh sách';
            } else {
                seenInBatch.add(fullEmail);
            }

            return {
                id: idx + 1,
                name,
                email: fullEmail,
                status,
                statusMessage,
            };
        });
    }, [bulkText, bulkDomain, users]);

    // Tải file mẫu Excel
    const handleDownloadTemplate = async () => {
        const XLSX = await import('xlsx');
        const domainClean = bulkDomain.replace(/^@/, '');
        const wsData = [
            ['Họ và tên', 'Email hoặc Tên đăng nhập', 'Ghi chú'],
            ['Nguyễn Văn A', 'nguyenvana', `Có thể nhập username (tự ghép @${domainClean})`],
            ['Trần Thị B', `tranthib@${domainClean}`, 'Hoặc nhập email đầy đủ'],
            ['Lê Văn C', 'levanc', 'Mật khẩu khởi tạo chung: employee123'],
        ];
        const ws = XLSX.utils.aoa_to_sheet(wsData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'DanhSachNhanVien');
        XLSX.writeFile(wb, 'mau_nhap_nhan_vien.xlsx');
        toast('Đã tải xuống file mẫu mau_nhap_nhan_vien.xlsx', 'info');
    };

    // Đọc file Excel tải lên
    const handleFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (evt) => {
            try {
                const XLSX = await import('xlsx');
                const bstr = evt.target.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
                if (!rows || rows.length < 2) {
                    toast('File không chứa dòng dữ liệu nhân viên', 'warning');
                    return;
                }
                const dataRows = rows.slice(1);
                const lines = dataRows
                    .filter(r => r && (r[0] || r[1]))
                    .map(r => `${r[0] || ''}, ${r[1] || ''}`);
                setBulkText(lines.join('\n'));
                toast(`Đã đọc ${lines.length} dòng dữ liệu từ file Excel!`, 'success');
            } catch (err) {
                toast('Lỗi đọc file Excel: ' + err.message, 'error');
            }
        };
        reader.readAsBinaryString(file);
        e.target.value = '';
    };

    // Gửi yêu cầu tạo hàng loạt
    const handleBulkSubmit = async () => {
        const validItems = parsedBulkUsers.filter(u => u.status === 'VALID');
        if (validItems.length === 0) {
            toast('Không có nhân viên hợp lệ nào để tạo', 'warning');
            return;
        }
        setBulkCreating(true);
        try {
            const payload = {
                users: validItems.map(u => ({ name: u.name, email: u.email })),
                defaultDepartmentId: isAdmin ? (bulkDepartmentId || null) : (currentUser?.departmentId || null),
                defaultRole: isAdmin ? bulkRole : 'EMPLOYEE',
                defaultPassword: bulkPassword || 'employee123',
            };
            const res = await adminAPI.bulkCreateUsers(payload);
            toast(res.message || `Đã tạo ${validItems.length} nhân viên thành công!`, 'success');
            setShowForm(false);
            setBulkText('');
            fetchUsers();
        } catch (err) {
            toast(err.message || 'Lỗi tạo nhân viên hàng loạt', 'error');
        } finally {
            setBulkCreating(false);
        }
    };

    // Xóa nhân viên
    const confirmDeleteUser = async () => {
        if (!deleteTargetUser) return;
        setDeletingUser(true);
        try {
            await adminAPI.deleteUser(deleteTargetUser.id);
            toast(`Đã xóa nhân viên ${deleteTargetUser.name}`, 'success');
            setDeleteTargetUser(null);
            fetchUsers();
        } catch (err) {
            toast(err.message || 'Lỗi xóa nhân viên', 'error');
        } finally {
            setDeletingUser(false);
        }
    };

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    const validBulkCount = parsedBulkUsers.filter(u => u.status === 'VALID').length;

    return (
        <div>
            {/* ── Tiêu đề trang ── */}
            <div className="page-header">
                <div>
                    <h1>Danh sách nhân viên</h1>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>
                        {users.length} người dùng hệ thống
                    </span>
                </div>
                <button className="btn btn-primary" onClick={() => setShowForm(true)}>
                    <Plus size={16} /> Thêm nhân viên
                </button>
            </div>

            {/* ── Modal Thêm nhân viên (2 Tabs: Đơn lẻ & Hàng loạt) ── */}
            {showForm && (
                <div className="modal-overlay" onClick={() => setShowForm(false)}>
                    <div
                        className="modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{ maxWidth: activeTab === 'bulk' ? 680 : 520, transition: 'max-width 0.25s ease' }}
                    >
                        <div className="modal-header">
                            <h2 className="modal-header__title">Tạo tài khoản nhân viên</h2>
                            <button className="modal-close" onClick={() => setShowForm(false)}><X size={20} /></button>
                        </div>

                        {/* Tabs chuyển đổi hình thức */}
                        <div style={{ padding: '12px 24px 0' }}>
                            <div className="segmented-tabs">
                                <button
                                    type="button"
                                    className={`segmented-tab ${activeTab === 'single' ? 'segmented-tab--active' : ''}`}
                                    onClick={() => setActiveTab('single')}
                                >
                                    Thêm 1 nhân viên
                                </button>
                                <button
                                    type="button"
                                    className={`segmented-tab ${activeTab === 'bulk' ? 'segmented-tab--active' : ''}`}
                                    onClick={() => setActiveTab('bulk')}
                                >
                                    <FileSpreadsheet size={14} aria-hidden="true" /> Thêm hàng loạt (Excel / Dán)
                                </button>
                            </div>
                        </div>

                        <div className="modal-body">
                            {/* ── Tab 1: Thêm 1 nhân viên ── */}
                            {activeTab === 'single' ? (
                                <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    <div className="form-group">
                                        <label>Họ và tên <span className="required-star">*</span></label>
                                        <input
                                            className="form-input"
                                            required
                                            placeholder="ví dụ: Nguyễn Văn An"
                                            value={form.name}
                                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        />
                                    </div>

                                    {/* Email với đuôi Domain chọn lọc */}
                                    <div className="form-group">
                                        <label>Email công tác <span className="required-star">*</span></label>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                            <input
                                                className="form-input"
                                                type="text"
                                                required
                                                placeholder="tên đăng nhập (vd: nguyenvana)"
                                                value={form.emailPrefix}
                                                onChange={(e) => setForm({ ...form, emailPrefix: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                                                style={{ flex: 1 }}
                                            />
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                background: 'var(--color-bg)',
                                                border: '1px solid var(--color-border)',
                                                borderRadius: 8,
                                                padding: '0 8px',
                                                height: 38,
                                            }}>
                                                <span style={{ color: 'var(--color-text-muted)', fontWeight: 600, marginRight: 2 }}>@</span>
                                                <select
                                                    value={form.domain}
                                                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                                                    style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 13, fontWeight: 500, color: 'var(--color-text)', cursor: 'pointer' }}
                                                >
                                                    {allowedDomains.map(d => (
                                                        <option key={d} value={d}>{d}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        <small style={{ color: 'var(--color-text-muted)', fontSize: 11, marginTop: 4 }}>
                                            Tên miền email chuẩn theo cấu hình cho phép của tổ chức
                                        </small>
                                    </div>

                                    <div className="form-group">
                                        <label>Mật khẩu khởi tạo <span className="required-star">*</span></label>
                                        <input
                                            className="form-input"
                                            type="text"
                                            required
                                            minLength={6}
                                            value={form.password}
                                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                                        />
                                        <small style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>
                                            Mặc định: <strong>employee123</strong> (nhân viên tự đổi sau khi đăng nhập)
                                        </small>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                        <div className="form-group">
                                            <label>Vai trò <span className="required-star">*</span></label>
                                            {isAdmin ? (
                                                <select className="form-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                                                    <option value="EMPLOYEE">Nhân viên</option>
                                                    <option value="MANAGER">Trưởng phòng</option>
                                                    <option value="ADMIN">Quản trị viên</option>
                                                </select>
                                            ) : (
                                                <input className="form-input" value="Nhân viên" disabled />
                                            )}
                                        </div>
                                        <div className="form-group">
                                            <label>Phòng ban</label>
                                            {isAdmin ? (
                                                <select className="form-input" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                                                    <option value="">-- Chưa phân phòng --</option>
                                                    {dbDepartments.map(d => (
                                                        <option key={d.id} value={d.id}>{d.name}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <input className="form-input" value={dbDepartments.find(d => d.id === currentUser?.departmentId)?.name || 'Phòng ban của bạn'} disabled />
                                            )}
                                        </div>
                                    </div>

                                    <button type="submit" className="btn btn-primary" disabled={creating} style={{ marginTop: 8 }}>
                                        {creating ? 'Đang tạo...' : 'Lưu tài khoản'}
                                    </button>
                                </form>
                            ) : (
                                /* ── Tab 2: Thêm hàng loạt ── */
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    {/* Cấu hình chung cho mẻ tạo */}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: 12, background: 'var(--color-bg)', borderRadius: 8 }}>
                                        <div className="form-group" style={{ margin: 0 }}>
                                            <label style={{ fontSize: 12 }}>Phòng ban phân bổ</label>
                                            {isAdmin ? (
                                                <select
                                                    className="form-input"
                                                    value={bulkDepartmentId}
                                                    onChange={(e) => setBulkDepartmentId(e.target.value)}
                                                    style={{ height: 36, fontSize: 12 }}
                                                >
                                                    <option value="">-- Chưa phân phòng --</option>
                                                    {dbDepartments.map(d => (
                                                        <option key={d.id} value={d.id}>{d.name}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <input
                                                    className="form-input"
                                                    value={dbDepartments.find(d => d.id === currentUser?.departmentId)?.name || 'Phòng ban của bạn'}
                                                    disabled
                                                    style={{ height: 36, fontSize: 12 }}
                                                />
                                            )}
                                        </div>

                                        <div className="form-group" style={{ margin: 0 }}>
                                            <label style={{ fontSize: 12 }}>Đuôi domain mặc định</label>
                                            <select
                                                className="form-input"
                                                value={bulkDomain}
                                                onChange={(e) => setBulkDomain(e.target.value)}
                                                style={{ height: 36, fontSize: 12 }}
                                            >
                                                {allowedDomains.map(d => (
                                                    <option key={d} value={d}>@{d}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    {/* Công cụ hỗ trợ tải mẫu & upload file */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <label style={{ fontWeight: 600, fontSize: 13 }}>Danh sách nhân viên (Dán hoặc Nhập từ Excel):</label>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <button
                                                type="button"
                                                onClick={handleDownloadTemplate}
                                                className="btn btn-sm btn-secondary"
                                                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}
                                            >
                                                <Download size={13} /> Tải file mẫu .xlsx
                                            </button>
                                            <label
                                                className="btn btn-sm btn-secondary"
                                                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, cursor: 'pointer' }}
                                            >
                                                <UploadCloud size={13} /> Nhập từ Excel
                                                <input
                                                    type="file"
                                                    accept=".xlsx,.xls,.csv"
                                                    onChange={handleFileUpload}
                                                    style={{ display: 'none' }}
                                                />
                                            </label>
                                        </div>
                                    </div>

                                    {/* Textarea dán trực tiếp */}
                                    <textarea
                                        rows={4}
                                        className="form-input"
                                        placeholder={`Dán danh sách (mỗi dòng: Họ tên, email_hoặc_username):\nVí dụ:\nNguyễn Văn An, nguyenvana\nTrần Thị Bích, tranthib@company.vn`}
                                        value={bulkText}
                                        onChange={(e) => setBulkText(e.target.value)}
                                        style={{ fontFamily: 'monospace', fontSize: 12 }}
                                    />

                                    {/* Bảng Xem trước (Preview) */}
                                    {parsedBulkUsers.length > 0 && (
                                        <div style={{ border: '1px solid var(--color-border)', borderRadius: 8, overflow: 'hidden' }}>
                                            <div style={{ padding: '8px 12px', background: 'var(--color-bg)', fontSize: 12, fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
                                                <span>Xem trước danh sách ({parsedBulkUsers.length} dòng)</span>
                                                <span style={{ color: validBulkCount > 0 ? '#10b981' : '#ef4444' }}>
                                                    {validBulkCount} hợp lệ
                                                </span>
                                            </div>
                                            <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                                    <tbody>
                                                        {parsedBulkUsers.map((item) => (
                                                            <tr key={item.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                                                                <td style={{ padding: '6px 10px', color: 'var(--color-text-muted)' }}>#{item.id}</td>
                                                                <td style={{ padding: '6px 10px', fontWeight: 500 }}>{item.name}</td>
                                                                <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{item.email}</td>
                                                                <td style={{ padding: '6px 10px', textAlign: 'right' }}>
                                                                    {item.status === 'VALID' ? (
                                                                        <span className="badge badge-success" style={{ fontSize: 10 }}>
                                                                            <CheckCircle2 size={11} aria-hidden="true" /> Hợp lệ
                                                                        </span>
                                                                    ) : (
                                                                        <span className="badge badge-danger" style={{ fontSize: 10 }}>{item.statusMessage}</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}

                                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                                        Mật khẩu khởi tạo mặc định cho toàn bộ danh sách là: <strong>employee123</strong>
                                    </div>

                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        disabled={bulkCreating || validBulkCount === 0}
                                        onClick={handleBulkSubmit}
                                        style={{ marginTop: 4 }}
                                    >
                                        {bulkCreating ? 'Đang tạo danh sách...' : `Xác nhận tạo ${validBulkCount} nhân viên`}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ── Thống kê vai trò ── */}
            <div className="role-kpi-grid">
                {Object.entries(ROLE_MAP).map(([role, info]) => {
                    const Icon = info.icon;
                    const active = filterRole === role;
                    return (
                        <div
                            key={role}
                            className="kpi-tile"
                            onClick={() => setFilterRole(active ? '' : role)}
                            style={{
                                cursor: 'pointer',
                                borderColor: active ? 'var(--color-primary)' : undefined,
                                background: active ? 'var(--color-primary-bg)' : undefined,
                            }}
                        >
                            <div className="kpi-tile__head">
                                <span className="kpi-tile__label">{info.label}</span>
                                <span className="kpi-tile__icon" style={{ color: info.color }}><Icon size={15} aria-hidden="true" /></span>
                            </div>
                            <div className="kpi-tile__value tabular-nums">{roleCounts[role] || 0}</div>
                            <div className="kpi-tile__foot">{active ? 'Đang lọc theo vai trò này' : 'Nhấn để lọc danh sách'}</div>
                        </div>
                    );
                })}
            </div>

            {/* ── Bộ lọc ── */}
            <div className="workbench-toolbar">
                <div className="search-field" style={{ flex: 1, minWidth: 220, maxWidth: 380 }}>
                    <Search size={15} className="search-field__icon" aria-hidden="true" />
                    <input
                        type="text"
                        className="search-field__input"
                        placeholder="Tìm theo tên hoặc email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <div className="workbench-toolbar__group">
                    <select
                        className="form-select"
                        value={filterRole}
                        onChange={(e) => setFilterRole(e.target.value)}
                    >
                        <option value="">Tất cả vai trò</option>
                        <option value="EMPLOYEE">Nhân viên</option>
                        <option value="MANAGER">Trưởng phòng</option>
                        <option value="ADMIN">Quản trị viên</option>
                    </select>
                    <select
                        className="form-select"
                        value={filterDept}
                        onChange={(e) => setFilterDept(e.target.value)}
                    >
                        <option value="">Tất cả phòng ban</option>
                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                    {(filterRole || filterDept || search) && (
                        <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => { setFilterRole(''); setFilterDept(''); setSearch(''); }}
                        >
                            Xóa lọc
                        </button>
                    )}
                </div>
            </div>

            {/* ── Bảng danh sách nhân viên ── */}
            <div className="card">
                <div className="table-responsive">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Người dùng</th>
                                <th>Email</th>
                                <th>Vai trò</th>
                                <th>Phòng ban</th>
                                <th>Ví Web3</th>
                                <th style={{ textAlign: 'center' }}>Hóa đơn</th>
                                <th style={{ textAlign: 'center' }}>Chuyến CT</th>
                                <th style={{ textAlign: 'right', width: 90 }}>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-muted)' }}>
                                        Không tìm thấy nhân viên phù hợp
                                    </td>
                                </tr>
                            ) : paginatedUsers.map((u) => {
                                const roleInfo = ROLE_MAP[u.role] || ROLE_MAP.EMPLOYEE;
                                return (
                                    <tr key={u.id}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <div style={{
                                                    width: 32, height: 32, borderRadius: 8,
                                                    background: 'var(--color-primary-bg)', color: 'var(--color-primary)',
                                                    border: '1px solid var(--color-primary-bg-solid)',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    fontWeight: 700, fontSize: 13, flexShrink: 0, overflow: 'hidden',
                                                }}>
                                                    {u.avatarUrl ? (
                                                        <img src={getAssetUrl(u.avatarUrl)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                    ) : u.name?.charAt(0)}
                                                </div>
                                                <span style={{ fontWeight: 600 }}>{u.name}</span>
                                            </div>
                                        </td>
                                        <td style={{ color: 'var(--color-text-secondary)' }}>{u.email}</td>
                                        <td>
                                            <span className={`badge ${roleInfo.badgeClass}`}>
                                                {roleInfo.label}
                                            </span>
                                        </td>
                                        <td>
                                            <span style={{ color: u.department?.name ? 'inherit' : 'var(--color-text-muted)' }}>
                                                {u.department?.name || '—'}
                                            </span>
                                        </td>

                                        <td>
                                            {u.role === 'ADMIN' ? (
                                                <span className="badge badge-neutral">Quản trị viên</span>
                                            ) : u.walletAddress ? (
                                                <span className="badge badge-success">Đã kết nối</span>
                                            ) : (
                                                <span className="badge badge-warning">Chưa kết nối</span>
                                            )}
                                        </td>

                                        <td className="tabular-nums" style={{ textAlign: 'center' }}>{u._count?.expenses || 0}</td>
                                        <td className="tabular-nums" style={{ textAlign: 'center' }}>{u._count?.trips || 0}</td>

                                        <td style={{ textAlign: 'right' }}>
                                            {u.id !== currentUser?.id && (
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-danger"
                                                    onClick={(e) => { e.stopPropagation(); setDeleteTargetUser(u); }}
                                                    title="Xóa nhân viên"
                                                >
                                                    <Trash2 size={13} aria-hidden="true" /> Xóa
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
                {filtered.length > 0 && (
                    <div className="tabular-nums" style={{ padding: '10px 4px 0', fontSize: 12, color: 'var(--color-text-muted)' }}>
                        Hiển thị {filtered.length} / {users.length} nhân viên
                    </div>
                )}
            </div>

            {/* ── Modal xác nhận xóa nhân viên ── */}
            {deleteTargetUser && (
                <div className="modal-overlay" onClick={() => !deletingUser && setDeleteTargetUser(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
                        <div className="modal-header">
                            <h2 className="modal-header__title" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-danger)' }}>
                                <AlertTriangle size={18} aria-hidden="true" />
                                Xác nhận xóa nhân viên
                            </h2>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={() => !deletingUser && setDeleteTargetUser(null)}
                                aria-label="Đóng"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn xóa nhân viên <strong>{deleteTargetUser.name}</strong> ({deleteTargetUser.email})?
                            </p>
                            <div style={{
                                padding: '12px 14px',
                                borderRadius: 10,
                                background: 'var(--color-danger-bg)',
                                border: '1px solid var(--color-danger-border)',
                                fontSize: 13,
                                color: 'var(--color-text-secondary)',
                                lineHeight: 1.5,
                            }}>
                                Tất cả dữ liệu (hóa đơn, chuyến công tác) của nhân viên này sẽ bị xóa vĩnh viễn và không thể khôi phục.
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setDeleteTargetUser(null)}
                                    disabled={deletingUser}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={confirmDeleteUser}
                                    disabled={deletingUser}
                                >
                                    <Trash2 size={14} aria-hidden="true" />
                                    {deletingUser ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
