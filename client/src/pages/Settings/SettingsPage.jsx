/**
 * SettingsPage.jsx — Enterprise Account, Security & Web3 Treasury Vault
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { userAPI, getAssetUrl } from '../../api/client.js';
import { getAddressUrl, VVND_TOKEN_ADDRESS, fetchOnChainVNDBalance } from '../../utils/explorer.js';
import {
    Briefcase, Building2, Wallet, Shield, Camera, Edit2, Check,
    ExternalLink, Copy, CheckCircle2, AlertCircle, Link2, Loader2,
    RefreshCw, X, HelpCircle, PlusCircle, BookOpen, Info, Lock, Cpu,
} from 'lucide-react';
import './SettingsPage.css';

const ROLE_LABELS = {
    ADMIN: 'Giám đốc / Quản trị viên',
    MANAGER: 'Trưởng phòng',
    EMPLOYEE: 'Nhân viên',
};

export default function SettingsPage() {
    const { user, updateUser } = useAuth();
    const toast = useToast();
    const [uploading, setUploading] = useState(false);
    const fileRef = useRef(null);

    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [changingPwd, setChangingPwd] = useState(false);

    const [editingDept, setEditingDept] = useState(false);
    const [selectedDeptId, setSelectedDeptId] = useState('');
    const [depts, setDepts] = useState([]);
    const [policyLimits, setPolicyLimits] = useState(null);

    const [walletStatus, setWalletStatus] = useState(null);
    const [loadingWalletStatus, setLoadingWalletStatus] = useState(false);
    const [linkingWallet, setLinkingWallet] = useState(false);
    const [copiedAddress, setCopiedAddress] = useState(false);
    const [showNoMetaMaskModal, setShowNoMetaMaskModal] = useState(false);
    const [showGuideModal, setShowGuideModal] = useState(false);
    const [guideTab, setGuideTab] = useState('steps');
    const [vvndAdded, setVvndAdded] = useState(false);

    const addedTokenStorageKey = user?.walletAddress
        ? `vvnd_added_${user.walletAddress.toLowerCase()}_${VVND_TOKEN_ADDRESS.toLowerCase()}`
        : null;

    useEffect(() => {
        setVvndAdded(Boolean(addedTokenStorageKey && localStorage.getItem(addedTokenStorageKey) === '1'));
    }, [addedTokenStorageKey]);

    const fetchWalletStatus = useCallback(async (manual = false) => {
        setLoadingWalletStatus(true);
        try {
            const addrHint = user?.walletAddress;
            const [apiRes, preDirectBalance] = await Promise.all([
                userAPI.walletStatus(manual),
                addrHint ? fetchOnChainVNDBalance(addrHint) : Promise.resolve(null),
            ]);

            if (apiRes.success && apiRes.data) {
                if (!apiRes.data.hasWallet) {
                    setWalletStatus(apiRes.data);
                    if (manual) {
                        toast('Tài khoản chưa liên kết ví MetaMask.', 'warning');
                    }
                    return;
                }
                const resolvedAddr = apiRes.data.address || apiRes.data.walletAddress || addrHint;
                const directBalance = preDirectBalance !== null
                    ? preDirectBalance
                    : (resolvedAddr ? await fetchOnChainVNDBalance(resolvedAddr) : null);

                if (
                    apiRes.data.tokenContract &&
                    apiRes.data.tokenContract.toLowerCase() !== VVND_TOKEN_ADDRESS.toLowerCase()
                ) {
                    console.warn(
                        `[WalletSync] Server VVND_CONTRACT_ADDRESS=${apiRes.data.tokenContract} != Frontend=${VVND_TOKEN_ADDRESS}`
                    );
                }

                const finalBalance = directBalance !== null ? directBalance : apiRes.data.balance;
                const finalSyncError = directBalance !== null
                    ? false
                    : Boolean(apiRes.data.syncError || finalBalance == null);

                setWalletStatus({
                    ...apiRes.data,
                    balance: finalBalance,
                    tokenBalance: finalBalance,
                    syncError: finalSyncError,
                });

                if (manual) {
                    if (finalSyncError || finalBalance == null) {
                        toast('Mạng Blockchain đang phản hồi chậm, vui lòng thử lại sau vài giây.', 'warning');
                    } else {
                        toast(`Đã đồng bộ số dư ví: ${Number(finalBalance).toLocaleString('vi-VN')} vVND`, 'success');
                    }
                }
            }
        } catch (err) {
            console.warn('Lỗi kiểm tra ví on-chain:', err.message);
            if (user?.walletAddress) {
                const directBalance = await fetchOnChainVNDBalance(user.walletAddress);
                if (directBalance !== null) {
                    setWalletStatus(prev => ({
                        ...(prev || {}),
                        hasWallet: true,
                        address: user.walletAddress,
                        walletAddress: user.walletAddress,
                        balance: directBalance,
                        tokenBalance: directBalance,
                        syncError: false,
                    }));
                    if (manual) {
                        toast(`Đã đồng bộ số dư ví: ${Number(directBalance).toLocaleString('vi-VN')} vVND`, 'success');
                    }
                    return;
                }
            }
            if (manual) {
                toast(err.message || 'Không thể đồng bộ số dư từ Blockchain', 'error');
            }
        } finally {
            setLoadingWalletStatus(false);
        }
    }, [toast, user?.walletAddress]);

    useEffect(() => {
        userAPI.departments().then(res => setDepts(res.data || [])).catch(console.error);
        userAPI.policyLimits().then(res => setPolicyLimits(res.data)).catch(console.error);
    }, []);

    useEffect(() => {
        fetchWalletStatus();
    }, [fetchWalletStatus]);

    const handleCopyAddress = (addr) => {
        if (!addr) return;
        navigator.clipboard.writeText(addr);
        setCopiedAddress(true);
        toast('Đã sao chép địa chỉ ví!', 'success');
        setTimeout(() => setCopiedAddress(false), 2000);
    };

    const handleConnectWallet = async () => {
        if (typeof window === 'undefined' || !window.ethereum) {
            setShowNoMetaMaskModal(true);
            return;
        }

        setLinkingWallet(true);
        try {
            let selectedAddress = null;
            try {
                await window.ethereum.request({
                    method: 'wallet_requestPermissions',
                    params: [{ eth_accounts: {} }],
                });
                const accs = await window.ethereum.request({ method: 'eth_accounts' });
                if (accs && accs.length > 0) selectedAddress = accs[0];
            } catch (permErr) {
                if (permErr.code === 4001) throw permErr;
                const accs = await window.ethereum.request({ method: 'eth_requestAccounts' });
                if (accs && accs.length > 0) selectedAddress = accs[0];
            }

            if (!selectedAddress) {
                throw new Error('Không có tài khoản nào được chọn trong ví MetaMask.');
            }

            const nonceRes = await userAPI.getWalletNonce(selectedAddress);
            if (!nonceRes.success || !nonceRes.data) {
                throw new Error('Không thể tạo mã xác thực từ máy chủ.');
            }
            const { message } = nonceRes.data;

            const signature = await window.ethereum.request({
                method: 'personal_sign',
                params: [message, selectedAddress],
            });

            const linkRes = await userAPI.linkWallet({
                address: selectedAddress,
                signature,
                message,
            });

            if (linkRes.success && linkRes.data) {
                if (updateUser) updateUser(linkRes.data);
                fetchWalletStatus();
                toast('Liên kết ví MetaMask thành công! Chữ ký mật mã đã được xác thực an toàn.', 'success');
            }
        } catch (err) {
            if (err.code === 4001) {
                toast('Bạn đã hủy yêu cầu ký xác thực trên MetaMask.', 'warning');
            } else {
                toast(err.message || 'Lỗi khi liên kết ví', 'error');
            }
        } finally {
            setLinkingWallet(false);
        }
    };

    const formatLimit = (val) => {
        if (!val && val !== 0) return 'Không giới hạn';
        return Number(val).toLocaleString('vi-VN') + 'đ';
    };

    const handleAddTokenToMetaMask = async () => {
        if (vvndAdded) return;
        if (typeof window === 'undefined' || !window.ethereum) {
            toast('Không tìm thấy tiện ích MetaMask trên trình duyệt.', 'warning');
            return;
        }
        try {
            const added = await window.ethereum.request({
                method: 'wallet_watchAsset',
                params: {
                    type: 'ERC20',
                    options: {
                        address: VVND_TOKEN_ADDRESS,
                        symbol: 'vVND',
                        decimals: 0,
                    },
                },
            });
            if (added) {
                if (addedTokenStorageKey) {
                    localStorage.setItem(addedTokenStorageKey, '1');
                }
                setVvndAdded(true);
                toast('Đã thêm token vVND vào ví MetaMask thành công!', 'success');
            }
        } catch (err) {
            console.warn('Lỗi thêm token vVND vào MetaMask:', err);
            toast('Lỗi khi thêm token vào MetaMask: ' + (err.message || 'Lỗi không xác định'), 'error');
        }
    };

    if (!user) return null;

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            toast('Chỉ chấp nhận file ảnh', 'error');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            toast('File quá lớn (tối đa 2MB)', 'error');
            return;
        }

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('avatar', file);
            const res = await userAPI.uploadAvatar(formData);
            if (updateUser) updateUser(res.data);
            toast('Đổi avatar thành công!', 'success');
        } catch (err) {
            toast(err.message || 'Lỗi upload avatar', 'error');
        } finally {
            setUploading(false);
        }
    };

    const avatarSrc = user.avatarUrl ? getAssetUrl(user.avatarUrl) : null;

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            return toast('Mật khẩu mới không khớp!', 'error');
        }
        setChangingPwd(true);
        try {
            await userAPI.changePassword({
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword,
            });
            toast('Đổi mật khẩu thành công!', 'success');
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (err) {
            toast(err.message || 'Lỗi đổi mật khẩu', 'error');
        } finally {
            setChangingPwd(false);
        }
    };

    const handleSaveDept = async () => {
        try {
            const res = await userAPI.updateProfile({ departmentId: selectedDeptId });
            if (updateUser) updateUser(res.data);
            setEditingDept(false);
            toast('Cập nhật phòng ban thành công!', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    };

    return (
        <div className="settings-page">
            <div className="page-header">
                <div>
                    <h1>Cài đặt tài khoản &amp; Ví Web3</h1>
                    <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 2 }}>
                        Quản lý thông tin hồ sơ, bảo mật mật khẩu và địa chỉ ví hoàn ứng MetaMask trên mạng Linea Sepolia.
                    </p>
                </div>
            </div>

            <div className="settings-grid">
                {/* Left Column: Account Profile + Web3 Treasury Vault */}
                <div className="settings-col">
                    <div className="card">
                        <div className="settings-card-head">
                            <h3><Shield size={16} aria-hidden="true" /> Hồ sơ tài khoản</h3>
                            <span className="badge badge-info">{ROLE_LABELS[user.role] || user.role}</span>
                        </div>

                        <div className="profile-row">
                            <div
                                className="profile-avatar"
                                style={avatarSrc ? { backgroundImage: `url(${avatarSrc})` } : undefined}
                                onClick={() => fileRef.current?.click()}
                                title="Bấm để đổi ảnh đại diện"
                            >
                                {!avatarSrc && (user.name?.charAt(0) || '?')}
                                <div className="profile-avatar__overlay">
                                    <Camera size={12} color="white" aria-hidden="true" />
                                </div>
                            </div>
                            <div style={{ flex: 1, minWidth: 180 }}>
                                <div style={{ fontWeight: 700, fontSize: 17, color: 'var(--color-text)' }}>{user.name}</div>
                                <div style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>{user.email}</div>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-secondary"
                                    style={{ marginTop: 8 }}
                                    onClick={() => fileRef.current?.click()}
                                    disabled={uploading}
                                >
                                    {uploading ? (
                                        <><Loader2 size={13} className="spin" aria-hidden="true" /> Đang tải ảnh...</>
                                    ) : (
                                        'Đổi ảnh đại diện'
                                    )}
                                </button>
                            </div>
                            <input
                                ref={fileRef}
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={handleAvatarChange}
                            />
                        </div>

                        <div className="detail-grid">
                            <div className="detail-row" style={{ alignItems: 'center' }}>
                                <div className="detail-row__label"><Building2 size={14} aria-hidden="true" /> Phòng ban</div>
                                <div className="detail-row__value" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    {editingDept ? (
                                        <>
                                            <select
                                                className="form-input"
                                                style={{ width: 'auto', minHeight: 34, paddingTop: 5, paddingBottom: 5, fontSize: 13 }}
                                                value={selectedDeptId}
                                                onChange={e => setSelectedDeptId(e.target.value)}
                                            >
                                                <option value="">-- Chọn phòng ban --</option>
                                                {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                            </select>
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-primary"
                                                onClick={handleSaveDept}
                                                title="Lưu phòng ban"
                                            >
                                                <Check size={14} aria-hidden="true" /> Lưu
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            {user.department?.name ? (
                                                <>
                                                    <span>{user.department.name}</span>
                                                    <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                                                        ({user.departmentSelfSelected ? 'Tự chọn' : 'Được phân công'})
                                                    </span>
                                                </>
                                            ) : (
                                                <span style={{ color: 'var(--color-text-muted)' }}>Chưa phân phòng</span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => { setEditingDept(true); setSelectedDeptId(user.department?.id || ''); }}
                                                style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: 4 }}
                                                title="Chọn/Đổi phòng ban"
                                                aria-label="Chọn hoặc đổi phòng ban"
                                            >
                                                <Edit2 size={14} aria-hidden="true" />
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {user.role !== 'ADMIN' && (
                        <div className="card">
                            <div className="settings-card-head">
                                <h3><Wallet size={16} aria-hidden="true" /> Ví nhận hoàn ứng Web3</h3>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-secondary"
                                        onClick={() => setShowGuideModal(true)}
                                    >
                                        <BookOpen size={13} aria-hidden="true" /> Cẩm nang ví
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-secondary"
                                        onClick={() => fetchWalletStatus(true)}
                                        disabled={loadingWalletStatus}
                                    >
                                        <RefreshCw size={13} className={loadingWalletStatus ? 'spin' : ''} aria-hidden="true" />
                                        <span>{loadingWalletStatus ? 'Đang đồng bộ...' : 'Đồng bộ số dư'}</span>
                                    </button>
                                </div>
                            </div>

                            <div className="vault-note">
                                <Info size={16} style={{ color: 'var(--color-primary)', flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                                <div style={{ flex: 1 }}>
                                    Hệ thống giải ngân hoàn ứng tự động bằng Smart Contract. Chỉ cần liên kết ví MetaMask cá nhân một lần qua chữ ký <strong>EIP-191 (miễn phí 0đ)</strong>.
                                </div>
                            </div>

                            <div className="vault-box">
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)' }}>
                                        Địa chỉ ví nhận hoàn ứng
                                    </span>
                                    {user.walletAddress ? (
                                        <span className="badge badge-success">
                                            <CheckCircle2 size={11} aria-hidden="true" /> Đã kết nối
                                        </span>
                                    ) : (
                                        <span className="badge badge-neutral">
                                            <AlertCircle size={11} aria-hidden="true" /> Chưa kết nối ví
                                        </span>
                                    )}
                                </div>

                                <div className="vault-addr-box">
                                    <span style={{ flex: 1 }}>{user.walletAddress || 'Chưa kết nối ví'}</span>
                                    {user.walletAddress && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                                            <button
                                                type="button"
                                                onClick={() => handleCopyAddress(user.walletAddress)}
                                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: copiedAddress ? 'var(--color-success)' : 'var(--color-text-muted)' }}
                                                title="Sao chép địa chỉ ví"
                                                aria-label="Sao chép địa chỉ ví"
                                            >
                                                {copiedAddress ? <Check size={14} color="#059669" /> : <Copy size={14} />}
                                            </button>
                                            <a
                                                href={getAddressUrl(user.walletAddress)}
                                                target="_blank"
                                                rel="noreferrer"
                                                style={{ color: 'var(--color-text-muted)', padding: 4, display: 'inline-flex' }}
                                                title="Xem ví trên Lineascan"
                                                aria-label="Xem ví trên Lineascan"
                                            >
                                                <ExternalLink size={14} aria-hidden="true" />
                                            </a>
                                        </div>
                                    )}
                                </div>

                                <div className="vault-metrics">
                                    <div>
                                        <div className="vault-metric-label">Số dư hiện có (1 vVND = 1 VNĐ)</div>
                                        <div className="vault-metric-val tabular-nums">
                                            {walletStatus?.balance != null
                                                ? `${Number(walletStatus.balance).toLocaleString('vi-VN')} vVND`
                                                : user.walletAddress
                                                    ? <span style={{ fontSize: 13, color: 'var(--color-text-muted)', fontWeight: 500 }}>Đang đồng bộ...</span>
                                                    : '0 vVND'}
                                        </div>
                                        {user.walletAddress && (
                                            <button
                                                type="button"
                                                onClick={handleAddTokenToMetaMask}
                                                disabled={vvndAdded}
                                                className={`vault-add-token-btn ${vvndAdded ? 'vault-add-token-btn--done' : ''}`}
                                                title={vvndAdded
                                                    ? 'Đã thêm token vVND vào ví MetaMask này rồi'
                                                    : 'Thêm token vVND vào ví MetaMask để hiển thị số dư trực tiếp trong ví'}
                                            >
                                                {vvndAdded ? (
                                                    <><CheckCircle2 size={12} aria-hidden="true" /> Đã thêm vVND vào MetaMask</>
                                                ) : (
                                                    <><PlusCircle size={12} aria-hidden="true" /> Thêm vVND vào MetaMask</>
                                                )}
                                            </button>
                                        )}
                                    </div>

                                    <div>
                                        <div className="vault-metric-label">Trạng thái Smart Contract</div>
                                        <div style={{ marginTop: 4 }}>
                                            {!user.walletAddress ? (
                                                <span className="badge badge-neutral">
                                                    <AlertCircle size={12} aria-hidden="true" /> Chưa kết nối ví
                                                </span>
                                            ) : walletStatus?.isRegisteredOnChain === true ? (
                                                <span className="badge badge-success">
                                                    <CheckCircle2 size={12} aria-hidden="true" /> Đã đăng ký nhận hoàn ứng
                                                </span>
                                            ) : walletStatus?.isRegisteredOnChain === false ? (
                                                <span className="badge badge-warning">
                                                    <AlertCircle size={12} aria-hidden="true" /> Chờ đăng ký Smart Contract
                                                </span>
                                            ) : (
                                                <span className="badge badge-neutral">
                                                    <AlertCircle size={12} aria-hidden="true" /> Đang đồng bộ Blockchain
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={handleConnectWallet}
                                    disabled={linkingWallet}
                                >
                                    {linkingWallet ? (
                                        <><Loader2 size={15} className="spin" aria-hidden="true" /> <span>Đang ký xác thực...</span></>
                                    ) : (
                                        <><Link2 size={15} aria-hidden="true" /> <span>{user.walletAddress ? 'Đổi sang ví MetaMask cá nhân' : 'Liên kết ví MetaMask cá nhân'}</span></>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Right Column: Policy Limits, Password Change, Platform Spec */}
                <div className="settings-col">
                    <div className="card">
                        <div className="settings-card-head">
                            <h3><Briefcase size={16} aria-hidden="true" /> Hạn mức chi tiêu</h3>
                        </div>
                        <div className="detail-grid">
                            {user.role === 'ADMIN' ? (
                                <div style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>
                                    Quản trị viên không áp dụng hạn mức chi tiêu cá nhân.
                                </div>
                            ) : (
                                <>
                                    <InfoRow label="Hạn mức / ngày" value={policyLimits ? formatLimit(policyLimits.dailyLimit) : '—'} tabular />
                                    <InfoRow label="Hạn mức / hóa đơn" value={policyLimits ? formatLimit(policyLimits.perInvoiceLimit) : '—'} tabular />
                                    <InfoRow label="Hạn mức / chuyến" value={policyLimits ? formatLimit(policyLimits.totalPerTripLimit) : '—'} tabular />
                                </>
                            )}
                        </div>
                        <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 12 }}>
                            Hạn mức được áp dụng theo chính sách phòng ban bởi Quản trị viên.
                        </p>
                    </div>

                    <div className="card">
                        <div className="settings-card-head">
                            <h3><Lock size={16} aria-hidden="true" /> Đổi mật khẩu</h3>
                        </div>
                        <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div className="form-group">
                                <label>Mật khẩu hiện tại <span className="required-star">*</span></label>
                                <input
                                    className="form-input"
                                    type="password"
                                    required
                                    value={passwordForm.currentPassword}
                                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Mật khẩu mới <span className="required-star">*</span></label>
                                <input
                                    className="form-input"
                                    type="password"
                                    required
                                    minLength={6}
                                    value={passwordForm.newPassword}
                                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Xác nhận mật khẩu mới <span className="required-star">*</span></label>
                                <input
                                    className="form-input"
                                    type="password"
                                    required
                                    minLength={6}
                                    value={passwordForm.confirmPassword}
                                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                />
                            </div>
                            <button type="submit" className="btn btn-primary" disabled={changingPwd} style={{ alignSelf: 'flex-start' }}>
                                {changingPwd ? (
                                    <><Loader2 size={14} className="spin" aria-hidden="true" /> Đang cập nhật...</>
                                ) : (
                                    'Cập nhật mật khẩu'
                                )}
                            </button>
                        </form>
                    </div>

                    <div className="card">
                        <div className="settings-card-head">
                            <h3><Cpu size={16} aria-hidden="true" /> Thông số hạ tầng</h3>
                        </div>
                        <div className="detail-grid">
                            <InfoRow label="Phiên bản" value="FlexiTrip v1.0.0" />
                            <InfoRow label="AI Engine" value="Google Gemini 2.5 Flash" />
                            <InfoRow label="Blockchain" value="Linea Sepolia (Layer 2 zkEVM)" />
                            <InfoRow label="Smart Contract" value="ExpenseManager + MockVND (vVND)" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal hướng dẫn khi chưa cài MetaMask */}
            {showNoMetaMaskModal && (
                <div className="settings-modal-backdrop" onClick={() => setShowNoMetaMaskModal(false)}>
                    <div className="card" style={{ maxWidth: 500, width: '100%', margin: 0, boxShadow: 'var(--shadow-lg)' }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <HelpCircle size={18} color="var(--color-primary)" /> Chưa cài đặt ví Web3
                            </h3>
                            <button type="button" onClick={() => setShowNoMetaMaskModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4 }}>
                                <X size={18} />
                            </button>
                        </div>
                        <div style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--color-text)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <p style={{ margin: 0 }}>
                                Trình duyệt chưa cài tiện ích mở rộng ví Web3 (ví dụ: <strong>MetaMask</strong>).
                            </p>
                            <div style={{ background: 'var(--color-bg)', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 13 }}>
                                <strong style={{ color: 'var(--color-primary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                    <Info size={14} aria-hidden="true" /> Lưu ý khi chưa cài MetaMask
                                </strong>
                                <p style={{ margin: '6px 0 0 0', color: 'var(--color-text-secondary)' }}>
                                    Bạn vẫn tạo chuyến công tác và tải hóa đơn bình thường. Khi cần nhận giải ngân token <strong>vVND</strong>, hãy cài MetaMask và liên kết ví một lần.
                                </p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => { setShowNoMetaMaskModal(false); setShowGuideModal(true); }}
                            >
                                <BookOpen size={14} /> Mở cẩm nang
                            </button>
                            <a href="https://metamask.io/download/" target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                                <ExternalLink size={14} /> Tải MetaMask
                            </a>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowNoMetaMaskModal(false)}>
                                Đã hiểu
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Cẩm nang liên kết ví */}
            {showGuideModal && (
                <div className="settings-modal-backdrop" onClick={() => setShowGuideModal(false)}>
                    <div className="card" style={{ maxWidth: 520, width: '100%', maxHeight: '85vh', overflowY: 'auto', margin: 0, boxShadow: 'var(--shadow-lg)' }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12, borderBottom: '1px solid var(--color-border)', marginBottom: 14 }}>
                            <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <BookOpen size={17} /> Cẩm nang liên kết ví nhận hoàn ứng
                            </h3>
                            <button type="button" onClick={() => setShowGuideModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4 }}>
                                <X size={18} />
                            </button>
                        </div>

                        <div className="segmented-tabs" style={{ marginBottom: 14 }}>
                            <button
                                type="button"
                                className={`segmented-tab ${guideTab === 'steps' ? 'segmented-tab--active' : ''}`}
                                onClick={() => setGuideTab('steps')}
                            >
                                Các bước liên kết (1 phút)
                            </button>
                            <button
                                type="button"
                                className={`segmented-tab ${guideTab === 'faq' ? 'segmented-tab--active' : ''}`}
                                onClick={() => setGuideTab('faq')}
                            >
                                Giải đáp thắc mắc
                            </button>
                        </div>

                        {guideTab === 'steps' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, lineHeight: 1.5 }}>
                                <div style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid var(--color-border)', background: 'var(--color-bg)' }}>
                                    <div style={{ fontWeight: 600, marginBottom: 4 }}>1. Cài đặt tiện ích MetaMask</div>
                                    <p style={{ margin: '0 0 6px 0', color: 'var(--color-text-secondary)', fontSize: 12.5 }}>
                                        Cài extension MetaMask trên Chrome / Edge / Brave và sao lưu 12 từ khóa khôi phục bí mật.
                                    </p>
                                    <a href="https://metamask.io/download/" target="_blank" rel="noreferrer" style={{ color: 'var(--color-primary)', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                        Tải MetaMask chính thức <ExternalLink size={12} />
                                    </a>
                                </div>
                                <div style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid var(--color-border)', background: 'var(--color-bg)' }}>
                                    <div style={{ fontWeight: 600, marginBottom: 4 }}>2. Bấm &quot;Liên kết ví MetaMask cá nhân&quot;</div>
                                    <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 12.5 }}>
                                        Bấm nút liên kết, sau đó chọn <strong>Ký (Sign)</strong> trên popup MetaMask để xác thực chủ quyền ví (<strong>miễn phí 0đ</strong>).
                                    </p>
                                </div>
                                <div style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid var(--color-border)', background: 'var(--color-bg)' }}>
                                    <div style={{ fontWeight: 600, marginBottom: 4 }}>3. Thêm token vVND vào ví</div>
                                    <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 12.5 }}>
                                        Bấm <strong>&quot;+ Thêm vVND vào MetaMask&quot;</strong> dưới mục số dư để ví hiển thị số tiền hoàn ứng mỗi khi Kế toán duyệt chi.
                                    </p>
                                </div>
                            </div>
                        )}

                        {guideTab === 'faq' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.5 }}>
                                <div style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                    <strong style={{ fontSize: 12.5 }}>Tại sao phải liên kết ví?</strong>
                                    <div style={{ color: 'var(--color-text-secondary)', fontSize: 12.5, marginTop: 3 }}>
                                        Smart Contract bắt buộc cần địa chỉ ví của bạn để chuyển token vVND trực tiếp khi hóa đơn được duyệt.
                                    </div>
                                </div>
                                <div style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                    <strong style={{ fontSize: 12.5 }}>Token vVND là gì?</strong>
                                    <div style={{ color: 'var(--color-text-secondary)', fontSize: 12.5, marginTop: 3 }}>
                                        Token hoàn ứng theo tỷ lệ 1 vVND = 1 VNĐ trên mạng Linea Sepolia. Hoàn ứng 500.000đ sẽ nhận 500.000 vVND.
                                    </div>
                                </div>
                                <div style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                    <strong style={{ fontSize: 12.5 }}>Có bị mất phí hay lộ khóa bí mật không?</strong>
                                    <div style={{ color: 'var(--color-text-secondary)', fontSize: 12.5, marginTop: 3 }}>
                                        Hoàn toàn không. Hệ thống chỉ dùng chữ ký mật mã EIP-191 để xác nhận chủ quyền địa chỉ ví.
                                    </div>
                                </div>
                            </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--color-border)' }}>
                            <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowGuideModal(false)}>
                                Đã hiểu
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function InfoRow({ label, value, tabular = false }) {
    return (
        <div className="detail-row">
            <div className="detail-row__label">{label}</div>
            <div className={`detail-row__value ${tabular ? 'tabular-nums' : ''}`}>{value}</div>
        </div>
    );
}
