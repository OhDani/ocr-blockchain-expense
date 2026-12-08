/**
 * SetupPage.jsx — Institutional SaaS Enterprise Setup
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Building2, User, Mail, Lock, ArrowRight, CheckCircle2,
    Loader2, ScanLine,
} from 'lucide-react';
import AuthBrandShowcase from '../Login/AuthBrandShowcase.jsx';
import '../Login/LoginPage.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export default function SetupPage() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        companyName: '', adminName: '', email: '', password: '', confirmPassword: '',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [step, setStep] = useState(1);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (form.password !== form.confirmPassword) {
            setError('Mật khẩu xác nhận không khớp');
            return;
        }
        if (form.password.length < 6) {
            setError('Mật khẩu tối thiểu 6 ký tự');
            return;
        }

        setLoading(true);
        setError('');
        try {
            const res = await fetch(`${API_BASE}/auth/setup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    companyName: form.companyName,
                    adminName: form.adminName,
                    email: form.email,
                    password: form.password,
                }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);

            navigate('/login', { state: { setupSuccess: true } });
        } catch (err) {
            setError(err.message || 'Lỗi khởi tạo hệ thống');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-split">
            <AuthBrandShowcase
                networkLabel="Khởi tạo lần đầu"
                eyebrow="Enterprise Onboarding"
                headline="Thiết lập không gian quản trị doanh nghiệp"
                description="Khởi tạo hồ sơ tổ chức và tài khoản Quản trị viên để cấu hình phòng ban, định mức và giải ngân hoàn ứng."
                footerLeft="FlexiTrip Setup"
                footerRight="v1.0.0"
            />

            <main className="auth-form-panel">
                <div className="auth-form-box">
                    <div className="auth-form-header">
                        <h1>Khởi tạo FlexiTrip</h1>
                        <p>Hoàn tất 2 bước để kích hoạt hệ thống cho doanh nghiệp.</p>
                    </div>

                    <div className="setup-steps" aria-label="Tiến trình thiết lập">
                        <div className={`setup-step-pill ${step === 1 ? 'setup-step-pill--active' : 'setup-step-pill--done'}`}>
                            <ScanLine size={14} aria-hidden="true" />
                            <span>1. Doanh nghiệp</span>
                        </div>
                        <div className={`setup-step-pill ${step === 2 ? 'setup-step-pill--active' : ''}`}>
                            <User size={14} aria-hidden="true" />
                            <span>2. Quản trị viên</span>
                        </div>
                    </div>

                    {error && <div className="auth-error">{error}</div>}

                    <form className="auth-form" onSubmit={handleSubmit}>
                        {step === 1 ? (
                            <>
                                <div className="form-group">
                                    <label htmlFor="companyName">
                                        Tên công ty <span className="required-star">*</span>
                                    </label>
                                    <input
                                        id="companyName"
                                        type="text"
                                        className="form-input"
                                        required
                                        value={form.companyName}
                                        onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                                        placeholder="VD: Công ty TNHH Công nghệ ABC"
                                    />
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-primary auth-submit-btn"
                                    onClick={() => {
                                        if (!form.companyName.trim()) {
                                            setError('Vui lòng nhập tên công ty');
                                            return;
                                        }
                                        setError('');
                                        setStep(2);
                                    }}
                                >
                                    <span>Tiếp tục</span>
                                    <ArrowRight size={16} aria-hidden="true" />
                                </button>
                            </>
                        ) : (
                            <>
                                <div className="setup-company-chip">
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <Building2 size={15} aria-hidden="true" />
                                        {form.companyName}
                                    </span>
                                    <button type="button" onClick={() => setStep(1)}>Sửa</button>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="adminName">
                                        Tên quản trị viên <span className="required-star">*</span>
                                    </label>
                                    <input
                                        id="adminName"
                                        type="text"
                                        className="form-input"
                                        required
                                        value={form.adminName}
                                        onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                                        placeholder="Nguyễn Văn Admin"
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="adminEmail">
                                        <Mail size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />
                                        Email <span className="required-star">*</span>
                                    </label>
                                    <input
                                        id="adminEmail"
                                        type="email"
                                        className="form-input"
                                        required
                                        value={form.email}
                                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                                        placeholder="admin@company.vn"
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="adminPassword">
                                        <Lock size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />
                                        Mật khẩu <span className="required-star">*</span>
                                    </label>
                                    <input
                                        id="adminPassword"
                                        type="password"
                                        className="form-input"
                                        required
                                        minLength={6}
                                        value={form.password}
                                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                                        placeholder="Tối thiểu 6 ký tự"
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="adminConfirmPassword">
                                        Xác nhận mật khẩu <span className="required-star">*</span>
                                    </label>
                                    <input
                                        id="adminConfirmPassword"
                                        type="password"
                                        className="form-input"
                                        required
                                        minLength={6}
                                        value={form.confirmPassword}
                                        onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                                        placeholder="Nhập lại mật khẩu"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="btn btn-primary auth-submit-btn"
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 size={16} className="spin" aria-hidden="true" />
                                            <span>Đang khởi tạo...</span>
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={16} aria-hidden="true" />
                                            <span>Khởi tạo hệ thống</span>
                                        </>
                                    )}
                                </button>
                            </>
                        )}
                    </form>
                </div>
            </main>
        </div>
    );
}
