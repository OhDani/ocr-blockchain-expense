/**
 * AuthContext.jsx — Quản lý state đăng nhập.
 */

import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, userAPI } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Kiểm tra token khi app load & đồng bộ thông tin user mới nhất từ server (walletAddress, phòng ban...)
    useEffect(() => {
        const token = sessionStorage.getItem('token');
        const savedUser = sessionStorage.getItem('user');

        if (token && savedUser) {
            try {
                setUser(JSON.parse(savedUser));
            } catch {
                sessionStorage.removeItem('user');
            }
        }
        setLoading(false);

        if (token) {
            userAPI.me()
                .then((res) => {
                    if (res?.success && res?.data) {
                        sessionStorage.setItem('user', JSON.stringify(res.data));
                        setUser(res.data);
                    }
                })
                .catch(() => {
                    // Bỏ qua nếu mạng lỗi tạm thời; 401 đã được client.js tự xử lý
                });
        }
    }, []);

    const login = async (email, password) => {
        const result = await authAPI.login(email, password);
        sessionStorage.setItem('token', result.data.token);
        sessionStorage.setItem('user', JSON.stringify(result.data.user));
        setUser(result.data.user);
        return result.data.user;
    };

    const loginWithGoogle = async (payload) => {
        const result = await authAPI.googleLogin(payload);
        sessionStorage.setItem('token', result.data.token);
        sessionStorage.setItem('user', JSON.stringify(result.data.user));
        setUser(result.data.user);
        return result.data.user;
    };

    const logout = () => {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        setUser(null);
    };

    const updateUser = (newData) => {
        const updated = { ...user, ...newData };
        sessionStorage.setItem('user', JSON.stringify(updated));
        setUser(updated);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, logout, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth phải dùng trong AuthProvider');
    }
    return context;
}
