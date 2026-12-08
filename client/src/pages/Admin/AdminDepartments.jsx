/**
 * AdminDepartments.jsx — Enterprise Department Spend Analytics
 */

import { useState, useEffect, useMemo } from 'react';
import { adminAPI } from '../../api/client.js';
import { BarChart3, Search, X } from 'lucide-react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Cell, PieChart, Pie, Legend,
} from 'recharts';

const DEPT_COLORS = ['#0F766E', '#0D9488', '#2563EB', '#D97706', '#059669', '#475569', '#0284C7'];

const formatVND = (v) => (v != null ? Number(v).toLocaleString('vi-VN') + 'đ' : '—');

export default function AdminDepartments() {
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState('amount_desc'); // 'amount_desc' | 'count_desc' | 'name_asc'

    useEffect(() => {
        adminAPI.departments()
            .then((res) => setDepartments(res.data || []))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const filteredDepts = useMemo(() => {
        return departments
            .filter((d) => {
                if (search.trim()) {
                    return (d.department || '').toLowerCase().includes(search.trim().toLowerCase());
                }
                return true;
            })
            .sort((a, b) => {
                if (sortBy === 'count_desc') return (b.count || 0) - (a.count || 0);
                if (sortBy === 'name_asc') return (a.department || '').localeCompare(b.department || '');
                return (b.totalAmount || 0) - (a.totalAmount || 0);
            });
    }, [departments, search, sortBy]);

    if (loading) return <div className="loading-center"><div className="spinner" /></div>;

    const totalAll = filteredDepts.reduce((sum, d) => sum + (d.totalAmount || 0), 0);
    const totalShareBase = totalAll || 1;
    const totalCount = filteredDepts.reduce((sum, d) => sum + (d.count || 0), 0);

    const pieData = filteredDepts.map((d, i) => ({
        name: d.department,
        value: d.totalAmount,
        color: DEPT_COLORS[i % DEPT_COLORS.length],
    }));

    const barData = filteredDepts.map((d, i) => ({
        name: d.department,
        amount: d.totalAmount,
        count: d.count,
        fill: DEPT_COLORS[i % DEPT_COLORS.length],
    }));

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="page-header" style={{ marginBottom: 0 }}>
                <div>
                    <h1>Chi phí theo phòng ban</h1>
                    <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                        Phân bổ ngân sách công tác · <span className="tabular-nums">{filteredDepts.length}</span> phòng ban ·{' '}
                        <span className="tabular-nums">{totalCount}</span> hóa đơn ({formatVND(totalAll)})
                    </p>
                </div>
            </div>

            {/* Filter & Sort Toolbar */}
            <div className="workbench-toolbar">
                <div className="search-field" style={{ flex: 1, minWidth: 220, maxWidth: 340 }}>
                    <Search size={15} className="search-field__icon" aria-hidden="true" />
                    <input
                        className="search-field__input"
                        placeholder="Tìm tên phòng ban..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ paddingRight: search ? 32 : 12 }}
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            aria-label="Xóa tìm kiếm"
                            style={{
                                position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                                background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                                color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
                            }}
                        >
                            <X size={14} aria-hidden="true" />
                        </button>
                    )}
                </div>

                <div className="workbench-toolbar__group">
                    <select
                        className="form-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        aria-label="Sắp xếp phòng ban"
                    >
                        <option value="amount_desc">Chi phí cao đến thấp</option>
                        <option value="count_desc">Số hóa đơn nhiều nhất</option>
                        <option value="name_asc">Tên phòng ban (A-Z)</option>
                    </select>
                </div>
            </div>

            {filteredDepts.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <div className="empty-state__icon"><BarChart3 size={48} strokeWidth={1.25} /></div>
                        <div className="empty-state__text">
                            {departments.length > 0 ? 'Không tìm thấy phòng ban phù hợp bộ lọc' : 'Chưa có dữ liệu chi phí'}
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                        <div className="card">
                            <h3 style={{ marginBottom: 16, fontSize: 15.5, fontWeight: 600 }}>So sánh tổng chi phí</h3>
                            <ResponsiveContainer width="100%" height={270}>
                                <BarChart data={barData} barCategoryGap="28%">
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                                    <XAxis
                                        dataKey="name"
                                        tick={{ fontSize: 11.5, fill: '#64748B' }}
                                        axisLine={{ stroke: '#E2E8F0' }}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        width={48}
                                        tickFormatter={(v) => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(0)}K` : v}
                                        tick={{ fontSize: 11, fill: '#64748B' }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        cursor={false}
                                        formatter={(value, _name, props) => [`${formatVND(value)} (${props.payload?.count || 0} HĐ)`, 'Chi phí']}
                                        contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.08)', fontSize: 12.5 }}
                                    />
                                    <Bar dataKey="amount" maxBarSize={48} radius={[6, 6, 0, 0]}>
                                        {barData.map((entry, i) => (
                                            <Cell key={i} fill={entry.fill} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="card">
                            <h3 style={{ marginBottom: 16, fontSize: 15.5, fontWeight: 600 }}>Tỷ lệ phân bổ ngân sách</h3>
                            <ResponsiveContainer width="100%" height={270}>
                                <PieChart>
                                    <Pie
                                        data={pieData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={54}
                                        outerRadius={86}
                                        paddingAngle={3}
                                        dataKey="value"
                                        strokeWidth={0}
                                    >
                                        {pieData.map((entry, i) => (
                                            <Cell key={i} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value) => [formatVND(value), 'Chi phí']}
                                        contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.08)', fontSize: 12.5 }}
                                    />
                                    <Legend verticalAlign="bottom" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="card">
                        <h3 style={{ marginBottom: 14, fontSize: 15.5, fontWeight: 600 }}>Bảng kê chi tiết theo phòng ban</h3>
                        <div className="table-responsive">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Phòng ban</th>
                                        <th style={{ textAlign: 'right' }}>Số hóa đơn</th>
                                        <th style={{ textAlign: 'right' }}>Tổng chi phí</th>
                                        <th>Tỷ trọng chi tiêu</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredDepts.map((dept, i) => (
                                        <tr key={dept.department}>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                                    <span style={{ width: 10, height: 10, borderRadius: 3, background: DEPT_COLORS[i % DEPT_COLORS.length], flexShrink: 0 }} />
                                                    <span style={{ fontWeight: 600 }}>{dept.department}</span>
                                                </div>
                                            </td>
                                            <td className="tabular-nums" style={{ textAlign: 'right' }}>{dept.count}</td>
                                            <td className="tabular-nums" style={{ fontWeight: 600, textAlign: 'right' }}>{formatVND(dept.totalAmount)}</td>
                                            <td style={{ minWidth: 180 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                    <div className="trip-progress-track" style={{ flex: 1 }}>
                                                        <div
                                                            className="trip-progress-fill"
                                                            style={{
                                                                width: `${((dept.totalAmount || 0) / totalShareBase) * 100}%`,
                                                                background: DEPT_COLORS[i % DEPT_COLORS.length],
                                                            }}
                                                        />
                                                    </div>
                                                    <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', minWidth: 38, textAlign: 'right' }}>
                                                        {(((dept.totalAmount || 0) / totalShareBase) * 100).toFixed(0)}%
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
