/**
 * client.js — Axios-style fetch wrapper với JWT interceptor.
 */

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
export const API_HOST = API_BASE.replace(/\/api\/?$/, '');

export function getAssetUrl(path) {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `${API_HOST}${path.startsWith('/') ? '' : '/'}${path}`;
}

/**
 * Gọi API với JWT token tự động và cơ chế auto-retry 1 lần nếu đứt kết nối mạng/socket.
 */
async function request(endpoint, options = {}, retries = 1) {
    const token = sessionStorage.getItem('token');

    const config = {
        headers: {
            'Content-Type': 'application/json',
            ...(token && { Authorization: `Bearer ${token}` }),
            ...options.headers,
        },
        ...options,
    };

    // Nếu body là FormData, không set Content-Type (browser tự set boundary)
    if (options.body instanceof FormData) {
        delete config.headers['Content-Type'];
    }

    try {
        const response = await fetch(`${API_BASE}${endpoint}`, config);
        const data = await response.json();

        if (!response.ok) {
            // Token hết hạn → logout (nhưng không áp dụng cho route đăng nhập)
            if (response.status === 401 && endpoint !== '/auth/login') {
                sessionStorage.removeItem('token');
                sessionStorage.removeItem('user');
                window.location.href = '/login';
            }
            throw new Error(data.error || 'Có lỗi xảy ra');
        }

        return data;
    } catch (err) {
        // Tự động thử lại 1 lần nếu gặp lỗi mạng rớt socket (Failed to fetch / connection reset)
        const isNetworkError = err.name === 'TypeError' || err.message?.toLowerCase().includes('fetch');
        const isUpload = options.body instanceof FormData;
        if (retries > 0 && isNetworkError && !isUpload) {
            return request(endpoint, options, retries - 1);
        }
        throw err;
    }
}

// ──────── Auth ────────
export const authAPI = {
    login: (email, password) =>
        request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        }),

    googleLogin: (payload) =>
        request('/auth/google', {
            method: 'POST',
            body: JSON.stringify(payload),
        }),

    getMe: () => request('/auth/me'),
};

// ──────── Trips ────────
export const tripAPI = {
    list: () => request('/trips'),

    get: (id) => request(`/trips/${id}`),

    create: (data) =>
        request('/trips', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    update: (id, data) =>
        request(`/trips/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    remove: (id) => request(`/trips/${id}`, { method: 'DELETE' }),

    // Activities (kế hoạch chuyến đi)
    addActivity: (tripId, data) =>
        request(`/trips/${tripId}/activities`, {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    updateActivity: (tripId, actId, data) =>
        request(`/trips/${tripId}/activities/${actId}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    deleteActivity: (tripId, actId) =>
        request(`/trips/${tripId}/activities/${actId}`, { method: 'DELETE' }),
};

// ──────── Expenses ────────
export const expenseAPI = {
    list: () => request('/expenses'),

    get: (id) => request(`/expenses/${id}`),

    upload: (formData) =>
        request('/expenses/upload', {
            method: 'POST',
            body: formData,
        }),

    approve: (id) =>
        request(`/expenses/${id}/approve`, { method: 'PATCH' }),

    // Retry = gọi lại approve cho expense đã APPROVED nhưng blockchain fail
    retry: (id) =>
        request(`/expenses/${id}/approve`, { method: 'PATCH' }),

    reject: (id, reason) =>
        request(`/expenses/${id}/reject`, {
            method: 'PATCH',
            body: JSON.stringify({ reason }),
        }),

    appeal: (id, note) =>
        request(`/expenses/${id}/appeal`, {
            method: 'PATCH',
            body: JSON.stringify({ note }),
        }),

    remove: (id) =>
        request(`/expenses/${id}`, { method: 'DELETE' }),

    // Lấy ảnh hóa đơn (trả binary từ DB)
    getImageUrl: (id) => {
        const token = sessionStorage.getItem('token');
        return `${API_BASE}/expenses/${id}/image?token=${token}`;
    },

    verifyBlockchain: (id) => request(`/expenses/${id}/blockchain-verify`),

    manual: (data) =>
        request('/expenses/manual', {
            method: 'POST',
            body: JSON.stringify(data),
        }),
};

// ──────── Admin ────────
export const adminAPI = {
    dashboard: () => request('/admin/dashboard'),

    expenses: (params = {}) => {
        const query = new URLSearchParams(params).toString();
        return request(`/admin/expenses?${query}`);
    },

    departments: () => request('/admin/departments'), // statistics

    // Config management
    departmentsList: () => request('/admin/departments/list'),
    createDepartment: (data) => request('/admin/departments', { method: 'POST', body: JSON.stringify(data) }),
    updateDepartment: (id, data) => request(`/admin/departments/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    deleteDepartment: (id) => request(`/admin/departments/${id}`, { method: 'DELETE' }),

    policyLimits: () => request('/admin/policy-limits'),
    updatePolicyLimit: (id, data) => request(`/admin/policy-limits/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

    auditLogs: () => request('/admin/audit-logs'),

    // Company Profile
    company: () => request('/admin/company'),
    updateCompany: (data) => request('/admin/company', { method: 'PUT', body: JSON.stringify(data) }),

    // Google SSO Domain Whitelist
    domains: () => request('/admin/domains'),
    domainsConfig: () => request('/admin/domains?all=1'),
    addDomain: (domain) => request('/admin/domains', { method: 'POST', body: JSON.stringify({ domain }) }),
    toggleDomain: (domain) => request(`/admin/domains/${encodeURIComponent(domain)}`, { method: 'PATCH' }),
    removeDomain: (domain) => request(`/admin/domains/${encodeURIComponent(domain)}`, { method: 'DELETE' }),

    users: () => request('/admin/users'),
    createUser: (data) => request('/admin/users', { method: 'POST', body: JSON.stringify(data) }),
    bulkCreateUsers: (data) => request('/admin/users/bulk', { method: 'POST', body: JSON.stringify(data) }),

    updateUser: (id, data) =>
        request(`/admin/users/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    deleteUser: (id) =>
        request(`/admin/users/${id}`, { method: 'DELETE' }),

    registerBlockchain: (id) =>
        request(`/admin/users/${id}/register-blockchain`, { method: 'POST' }),

    reports: () => request('/admin/reports'),
    reportsPersonal: () => request('/admin/reports/personal'),
    reportsDepartment: (deptIdOrParams, period) => {
        let query = '';
        if (typeof deptIdOrParams === 'object' && deptIdOrParams !== null) {
            query = new URLSearchParams(deptIdOrParams).toString();
        } else {
            const p = {};
            if (deptIdOrParams) p.departmentId = deptIdOrParams;
            if (period && period !== 'all') p.period = period;
            query = new URLSearchParams(p).toString();
        }
        return request(`/admin/reports/department${query ? `?${query}` : ''}`);
    },
    downloadReport: async (format = 'xlsx', deptIdOrParams, period) => {
        const p = new URLSearchParams({ format });
        if (typeof deptIdOrParams === 'object' && deptIdOrParams !== null) {
            Object.entries(deptIdOrParams).forEach(([k, v]) => { if (v) p.set(k, v); });
        } else {
            if (deptIdOrParams) p.set('departmentId', deptIdOrParams);
            if (period && period !== 'all') p.set('period', period);
        }
        const token = sessionStorage.getItem('token');
        const res = await fetch(`${API_BASE}/admin/reports/export?${p.toString()}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            throw new Error(errJson.error || 'Xuất báo cáo thất bại');
        }
        const blob = await res.blob();
        const disp = res.headers.get('Content-Disposition') || '';
        const match = disp.match(/filename="?([^"]+)"?/i);
        const filename = match?.[1] || `bao-cao-${new Date().toISOString().slice(0, 10)}.${format}`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    },
    blockchain: () => request('/admin/blockchain'),
};

// ──────── User ────────
export const userAPI = {
    uploadAvatar: (formData) =>
        request('/user/avatar', {
            method: 'PATCH',
            body: formData,
        }),

    departments: () => request('/user/departments'),

    changePassword: (data) =>
        request('/user/password', {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    updateProfile: (data) =>
        request('/user/profile', {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    me: () => request('/user/me'),
    activity: () => request('/user/activity'),
    policyLimits: () => request('/user/policy-limits'),
    getWalletNonce: (address) =>
        request(`/user/wallet/nonce${address ? `?address=${encodeURIComponent(address)}` : ''}`),
    linkWallet: (data) =>
        request('/user/wallet/link', {
            method: 'POST',
            body: JSON.stringify(data),
        }),
    walletStatus: (forceRefresh = false) =>
        request(`/user/wallet/status${forceRefresh ? '?refresh=1' : ''}`),
};

// ──────── Notifications ────────
export const notificationAPI = {
    list: () => request('/notifications'),
    readAll: () => request('/notifications/read-all', { method: 'PATCH' }),
    read: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
};
