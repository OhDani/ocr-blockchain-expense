/**
 * domainService.js
 * Quản lý danh sách tên miền email được phép đăng nhập Google SSO (Dynamic Domain Whitelist).
 * Hỗ trợ bật/tắt trạng thái hoạt động cho từng domain theo thời gian thực.
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const CONFIG_FILE = join(__dirname, '..', 'config', 'allowed-domains.json');
const DEFAULT_DOMAINS = ['vku.udn.vn', 'company.vn'];

// Lưu danh sách [{ domain: string, active: boolean }]
let memoryDomainConfigs = null;

function normalizeEntries(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
        const domain = typeof item === 'string'
            ? item.replace(/^@/, '').trim().toLowerCase()
            : String(item?.domain || '').replace(/^@/, '').trim().toLowerCase();
        if (!domain || seen.has(domain)) continue;
        seen.add(domain);
        const active = typeof item === 'object' && item !== null && 'active' in item
            ? Boolean(item.active)
            : true;
        out.push({ domain, active });
    }
    return out;
}

function persistConfigs(configs) {
    try {
        writeFileSync(CONFIG_FILE, JSON.stringify(configs, null, 2), 'utf8');
    } catch (writeErr) {
        console.warn('⚠️ Ghi file allowed-domains.json không thành công, lưu tạm bộ nhớ:', writeErr.message);
    }
}

/**
 * Đọc toàn bộ cấu hình domain (bao gồm cả trạng thái bật/tắt)
 */
export function getDomainConfigs() {
    if (memoryDomainConfigs && memoryDomainConfigs.length > 0) {
        return memoryDomainConfigs.map(d => ({ ...d }));
    }

    try {
        if (existsSync(CONFIG_FILE)) {
            const content = readFileSync(CONFIG_FILE, 'utf8');
            const parsed = JSON.parse(content);
            const normalized = normalizeEntries(parsed);
            if (normalized.length > 0) {
                memoryDomainConfigs = normalized;
                return normalized.map(d => ({ ...d }));
            }
        }
    } catch (err) {
        console.warn('⚠️ Lỗi đọc allowed-domains.json:', err.message);
    }

    const envDomains = (process.env.ALLOWED_EMAIL_DOMAINS || '')
        .split(',')
        .map(d => d.trim().toLowerCase())
        .filter(Boolean);

    const initialDomains = Array.from(new Set([...DEFAULT_DOMAINS, ...envDomains]));
    memoryDomainConfigs = initialDomains.map(domain => ({ domain, active: true }));
    persistConfigs(memoryDomainConfigs);
    return memoryDomainConfigs.map(d => ({ ...d }));
}

/**
 * Đọc danh sách các domain ĐANG BẬT cho luồng đăng nhập & tạo tài khoản
 */
export function getAllowedDomains() {
    return getDomainConfigs()
        .filter(item => item.active)
        .map(item => item.domain);
}

/**
 * Thêm một domain mới vào danh sách Whitelist
 * @param {string} rawDomain - ví dụ "fpt.edu.vn" hoặc "@fpt.edu.vn"
 */
export function addAllowedDomain(rawDomain) {
    if (!rawDomain || typeof rawDomain !== 'string') {
        throw new Error('Vui lòng nhập tên miền hợp lệ');
    }

    const domain = rawDomain.replace(/^@/, '').trim().toLowerCase();
    const domainRegex = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
    if (!domainRegex.test(domain)) {
        throw new Error('Định dạng tên miền không hợp lệ (ví dụ: vku.udn.vn, company.vn)');
    }

    const current = getDomainConfigs();
    if (current.some(item => item.domain === domain)) {
        throw new Error(`Tên miền @${domain} đã tồn tại trong danh sách`);
    }

    const updated = [...current, { domain, active: true }];
    memoryDomainConfigs = updated;
    persistConfigs(updated);
    return updated.map(d => ({ ...d }));
}

/**
 * Bật / tắt trạng thái hoạt động của một domain
 */
export function toggleAllowedDomain(rawDomain) {
    const domain = String(rawDomain || '').replace(/^@/, '').trim().toLowerCase();
    const current = getDomainConfigs();
    const target = current.find(item => item.domain === domain);

    if (!target) {
        throw new Error(`Tên miền @${domain} không tồn tại trong danh sách`);
    }

    const activeCount = current.filter(item => item.active).length;
    if (target.active && activeCount <= 1) {
        throw new Error('Phải giữ ít nhất 1 tên miền đang hoạt động để người dùng có thể đăng nhập');
    }

    const updated = current.map(item =>
        item.domain === domain ? { ...item, active: !item.active } : item
    );
    memoryDomainConfigs = updated;
    persistConfigs(updated);
    return updated.map(d => ({ ...d }));
}

/**
 * Xóa một domain khỏi danh sách Whitelist
 * @param {string} rawDomain
 */
export function removeAllowedDomain(rawDomain) {
    const domain = String(rawDomain || '').replace(/^@/, '').trim().toLowerCase();
    const current = getDomainConfigs();
    const target = current.find(item => item.domain === domain);

    if (!target) {
        throw new Error(`Tên miền @${domain} không tồn tại trong danh sách`);
    }

    if (current.length <= 1) {
        throw new Error('Hệ thống phải có ít nhất 1 tên miền. Không thể xóa hết!');
    }

    const remainingActive = current.filter(item => item.domain !== domain && item.active);
    if (remainingActive.length === 0) {
        throw new Error('Phải còn ít nhất 1 tên miền đang hoạt động trước khi xóa tên miền này');
    }

    const updated = current.filter(item => item.domain !== domain);
    memoryDomainConfigs = updated;
    persistConfigs(updated);
    return updated.map(d => ({ ...d }));
}
