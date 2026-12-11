/**
 * LoginPage.jsx — Institutional SaaS Split-Screen Login
 */

import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { LogIn, Eye, EyeOff, CheckCircle2, Loader2, Lock } from 'lucide-react';
import AuthBrandShowcase from './AuthBrandShowcase.jsx';
import './LoginPage.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function LoginPage() {
    const { login, loginWithGoogle } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const setupSuccess = location.state?.setupSuccess;

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        fetch(`${API_BASE}/auth/check-setup`, { signal: controller.signal })
            .then(res => res.json())
            .then(data => {
                if (data.data?.needSetup) {
                    navigate('/setup', { replace: true });
                }
            })
            .catch(() => {})
            .finally(() => clearTimeout(timer));

        if (typeof window !== 'undefined' && !document.getElementById('google-gsi-client')) {
            const script = document.createElement('script');
            script.id = 'google-gsi-client';
            script.src = 'https://accounts.google.com/gsi/client';
            script.async = true;
            script.defer = true;
            document.body.appendChild(script);
        }

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await login(email, password);
        } catch (err) {
            setError(err.message || 'Đăng nhập thất bại');
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleClick = () => {
        setError('');

        if (!GOOGLE_CLIENT_ID) {
            setError('Chưa cấu hình VITE_GOOGLE_CLIENT_ID trong file client/.env.');
            return;
        }

        if (!window.google?.accounts?.oauth2) {
            setError('Đang kết nối thư viện Google, vui lòng thử lại sau 1 giây...');
            return;
        }

        setGoogleLoading(true);

        const onWindowFocus = () => {
            window.removeEventListener('focus', onWindowFocus);
            setTimeout(() => {
                setGoogleLoading(false);
            }, 1200);
        };
        window.addEventListener('focus', onWindowFocus);

        try {
            const tokenClient = window.google.accounts.oauth2.initTokenClient({
                client_id: GOOGLE_CLIENT_ID,
                scope: 'email profile openid',
                callback: async (tokenResponse) => {
                    window.removeEventListener('focus', onWindowFocus);
                    if (tokenResponse.error) {
                        setGoogleLoading(false);
                        if (tokenResponse.error !== 'access_denied') {
                            setError(`Lỗi Google: ${tokenResponse.error_description || tokenResponse.error}`);
                        }
                        return;
                    }

                    try {
                        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                            headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                        });
                        const profile = await res.json();

                        await loginWithGoogle({
                            email: profile.email,
                            name: profile.name,
                            picture: profile.picture,
                        });
                    } catch (err) {
                        setError(err.message || 'Đăng nhập Google thất bại');
                    } finally {
                        setGoogleLoading(false);
                    }
                },
                error_callback: (err) => {
                    window.removeEventListener('focus', onWindowFocus);
                    setGoogleLoading(false);
                    if (err?.type === 'popup_failed_to_open') {
                        setError('Trình duyệt đã chặn popup Google.');
                    }
                },
            });

            tokenClient.requestAccessToken({ prompt: 'select_account' });
        } catch (err) {
            window.removeEventListener('focus', onWindowFocus);
            setGoogleLoading(false);
            setError(err.message || 'Không thể khởi động Google OAuth');
        }
    };

    return (
        <div className="auth-split">
            <AuthBrandShowcase />

            <main className="auth-form-panel">
                <div className="auth-form-box">
                    {setupSuccess && (
                        <div className="auth-setup-banner">
                            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                            <span>Khởi tạo thành công! Đăng nhập bằng tài khoản Admin vừa tạo.</span>
                        </div>
                    )}

                    <div className="auth-form-header">
                        <h1>Đăng nhập hệ thống</h1>
                        <p>Sử dụng email doanh nghiệp hoặc Google Workspace được cấp phép.</p>
                    </div>

                    {error && <div className="auth-error">{error}</div>}

                    <form className="auth-form" onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="email">
                                Email công việc <span className="required-star">*</span>
                            </label>
                            <input
                                id="email"
                                type="email"
                                className="form-input"
                                placeholder="name@company.vn"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                autoComplete="email"
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="password">
                                Mật khẩu <span className="required-star">*</span>
                            </label>
                            <div className="auth-password-wrap">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    className="form-input"
                                    placeholder="Nhập mật khẩu"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className="auth-password-toggle"
                                    onClick={() => setShowPassword(!showPassword)}
                                    title={showPassword ? 'Ẩn mật khẩu' : 'Xem mật khẩu'}
                                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Xem mật khẩu'}
                                >
                                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary auth-submit-btn"
                            disabled={loading || googleLoading}
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={16} className="spin" aria-hidden="true" />
                                    <span>Đang đăng nhập...</span>
                                </>
                            ) : (
                                <>
                                    <LogIn size={16} aria-hidden="true" />
                                    <span>Đăng nhập</span>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="auth-divider">
                        <span>hoặc tiếp tục với</span>
                    </div>

                    <button
                        type="button"
                        className="btn-google-login"
                        onClick={handleGoogleClick}
                        disabled={googleLoading || loading}
                    >
                        {googleLoading ? (
                            <Loader2 size={18} className="spin" aria-hidden="true" />
                        ) : (
                            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                            </svg>
                        )}
                        <span>{googleLoading ? 'Đang kết nối Google...' : 'Đăng nhập với Google'}</span>
                    </button>

                    <div className="auth-role-foot">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Lock size={12} aria-hidden="true" /> Bảo mật phiên JWT &amp; Google SSO
                        </span>
                        <span>Nhân viên · Trưởng phòng · Admin</span>
                    </div>
                </div>
            </main>
        </div>
    );
}
