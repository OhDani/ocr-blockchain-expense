/**
 * Layout.jsx — Enterprise Treasury Shell (Sidebar + Sticky Topbar + Main Canvas)
 */
import { useState } from 'react';
import { Outlet, Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getAssetUrl } from '../../api/client.js';
import Sidebar from '../Sidebar/Sidebar.jsx';
import NotificationBell from '../NotificationBell/NotificationBell.jsx';
import { Menu, X, ChevronRight, Plus, ClipboardCheck } from 'lucide-react';
import './Layout.css';

function getPageMeta(pathname, role) {
    if (pathname === '/') {
        return role === 'ADMIN'
            ? { section: 'Quản trị hệ thống', title: 'Bảng quản trị' }
            : { section: 'Không gian làm việc', title: 'Tổng quan chi phí' };
    }
    const map = {
        '/trips': { section: 'Công tác & Chi phí', title: 'Chuyến công tác' },
        '/expenses': { section: 'Công tác & Chi phí', title: 'Chi phí của tôi' },
        '/upload': { section: 'Công tác & Chi phí', title: 'Tạo & Quét hóa đơn OCR' },
        '/settings': { section: 'Tài khoản & Web3', title: 'Cài đặt & Ví Web3' },
        '/reports': { section: 'Tài chính', title: 'Báo cáo tài chính' },
        '/admin/reports': { section: 'Tài chính', title: 'Báo cáo tài chính' },
        '/notifications': { section: 'Hệ thống', title: 'Trung tâm thông báo' },
        '/activity': { section: 'Cá nhân', title: 'Lịch sử hoạt động' },
        '/admin/expenses': { section: 'Phê duyệt', title: 'Hàng chờ duyệt chi phí' },
        '/admin/users': { section: 'Tổ chức', title: 'Quản lý nhân sự' },
        '/admin/departments': { section: 'Tổ chức', title: 'Phòng ban & Ngân sách' },
        '/admin/blockchain': { section: 'On-chain', title: 'Sổ cái Blockchain' },
        '/admin/audit-logs': { section: 'Giám sát', title: 'Nhật ký hoạt động' },
        '/admin/settings': { section: 'Hệ thống', title: 'Cấu hình hệ thống' },
    };
    return map[pathname] || { section: 'FlexiTrip', title: 'Tổng quan' };
}

export default function Layout() {
    const { user, loading } = useAuth();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const location = useLocation();

    if (loading) {
        return (
            <div className="loading-center" style={{ height: '100vh' }}>
                <div className="spinner" />
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    const pageMeta = getPageMeta(location.pathname, user.role);
    const isAdmin = user.role === 'ADMIN';

    return (
        <div className="layout">
            {/* Overlay for mobile */}
            {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

            <div className="layout__shell">
                <header className="topbar">
                    <div className="topbar__left">
                        <button
                            type="button"
                            className="topbar__menu-btn"
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            aria-label={sidebarOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
                        >
                            {sidebarOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
                        </button>

                        <nav className="topbar__breadcrumb" aria-label="Vị trí trang">
                            <span className="topbar__section">{pageMeta.section}</span>
                            <ChevronRight size={14} className="topbar__sep" aria-hidden="true" />
                            <span className="topbar__title">{pageMeta.title}</span>
                        </nav>
                    </div>

                    <div className="topbar__right">
                        <div className="topbar__network" title="Mạng thanh toán Linea Sepolia Testnet (L2)">
                            <span className="topbar__network-dot" aria-hidden="true" />
                            <span>Linea Sepolia</span>
                        </div>

                        {isAdmin ? (
                            location.pathname !== '/admin/expenses' && (
                                <Link to="/admin/expenses" className="topbar__action-btn">
                                    <ClipboardCheck size={14} aria-hidden="true" />
                                    <span>Hàng chờ duyệt</span>
                                </Link>
                            )
                        ) : (
                            location.pathname !== '/upload' && (
                                <Link to="/upload" className="topbar__action-btn">
                                    <Plus size={14} aria-hidden="true" />
                                    <span>Quét hóa đơn</span>
                                </Link>
                            )
                        )}

                        <NotificationBell />

                        <Link to="/settings" className="topbar__profile" title="Hồ sơ & Ví Web3">
                            <span className="topbar__avatar">
                                {user.avatarUrl ? (
                                    <img src={getAssetUrl(user.avatarUrl)} alt="" />
                                ) : (
                                    user.name?.charAt(0) || '?'
                                )}
                            </span>
                            <span className="topbar__user-name">{user.name}</span>
                        </Link>
                    </div>
                </header>

                <main className="layout__main">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
