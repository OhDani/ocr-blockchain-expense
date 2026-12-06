/**
 * riskHelper.js — Chuẩn hóa phân loại & nhãn hiển thị Rủi ro AI thống nhất toàn hệ thống.
 */

export const RISK_THRESHOLDS = {
    HIGH: 40,
    ATTENTION: 1,
};

/**
 * Phân loại mức độ rủi ro theo điểm AI + Rule (0 - 100).
 * - 0 điểm: Bình thường
 * - 1..39 điểm: Một số trường thông tin cần đối chiếu
 * - >= 40 điểm: Cảnh báo bất thường
 */
export function classifyRisk(rawScore = 0) {
    const score = Math.max(0, Math.min(100, Math.round(Number(rawScore) || 0)));

    if (score >= RISK_THRESHOLDS.HIGH) {
        return {
            score,
            level: 'HIGH',
            statusLabel: 'Cảnh báo bất thường',
            description: 'Cần kiểm tra kỹ các cảnh báo bên dưới trước khi phê duyệt.',
            scoreText: `${score}/100`,
        };
    }

    if (score >= RISK_THRESHOLDS.ATTENTION) {
        return {
            score,
            level: 'ATTENTION',
            statusLabel: 'Một số trường thông tin cần đối chiếu',
            description: 'Vui lòng đối chiếu thêm thông tin trên hóa đơn gốc.',
            scoreText: `${score}/100`,
        };
    }

    return {
        score: 0,
        level: 'NORMAL',
        statusLabel: 'Hóa đơn bình thường',
        description: 'Không phát hiện dấu hiệu chỉnh sửa hay gian lận.',
        scoreText: '0/100',
    };
}

const EXACT_FLAG_DICT = {
    manual_entry: 'Hóa đơn nhập thủ công (không có ảnh gốc để quét OCR)',
    duplicate_invoice: 'Hóa đơn trùng lặp với bản ghi đã tồn tại trong hệ thống',
    duplicate_check: 'Trùng lặp với hóa đơn khác trong hệ thống',
    high_amount: 'Số tiền chi tiêu cao bất thường so với mức thông thường',
    round_number: 'Số tiền được làm tròn chẵn bất thường',
    rounded_amount: 'Số tiền dịch vụ được làm tròn chẵn bất thường',
    rounded_taxi_amount: 'Số tiền cước di chuyển/taxi được làm tròn chẵn bất thường',
    weekend_expense: 'Hóa đơn phát sinh vào ngày nghỉ cuối tuần ngoài lịch trình',
    night_expense: 'Hóa đơn dịch vụ xuất vào khung giờ đêm muộn (1h - 5h sáng)',
    night_time_restaurant: 'Hóa đơn ăn uống xuất vào ban đêm (1h - 5h sáng)',
    unusual_time: 'Thời gian xuất hóa đơn bất thường',
    foreign_currency: 'Đơn vị tiền tệ nước ngoài hoặc quy đổi chưa được xác thực',
    tax_id_mismatch: 'Mã số thuế không khớp với cơ sở dữ liệu doanh nghiệp',
    photoshop_edited: 'Phát hiện dấu hiệu chỉnh sửa hình ảnh bằng phần mềm đồ họa',
    ai_generated: 'Ảnh hóa đơn có dấu hiệu tạo giả bằng AI',
    font_inconsistency: 'Kiểu chữ (font) trên hóa đơn không đồng nhất, nghi ngờ chỉnh sửa số tiền',
    pixel_distortion: 'Vùng số tiền có dấu hiệu sai lệch cấu trúc ảnh so với nền giấy',
};

/**
 * Chuẩn hóa & dịch mọi cờ cảnh báo rủi ro (kể cả dữ liệu tiếng Anh cũ trong DB) sang tiếng Việt tự nhiên.
 */
export function translateFraudFlagToVi(flag) {
    if (!flag) return '';
    const raw = String(flag).trim();

    let prefix = '';
    let content = raw;
    if (content.startsWith('[AI]')) {
        prefix = '[AI] ';
        content = content.replace(/^\[AI\]\s*/, '');
    } else if (content.startsWith('[Rule]')) {
        prefix = '[Rule] ';
        content = content.replace(/^\[Rule\]\s*/, '');
    }

    const dictKey = content.toLowerCase().replace(/\s+/g, '_');
    if (EXACT_FLAG_DICT[dictKey]) {
        return `${prefix}${EXACT_FLAG_DICT[dictKey]}`;
    }

    if (/identical customer and seller phone/i.test(content)) {
        return `${prefix}Số điện thoại người mua và người bán trùng nhau bất thường`;
    }
    if (/generic customer address|placeholder-like/i.test(content)) {
        return `${prefix}Địa chỉ khách hàng ghi chung chung, có dấu hiệu điền mẫu giữ chỗ`;
    }
    if (/digitally generated|synthetic image|template.*rather than a scanned/i.test(content)) {
        return `${prefix}Ảnh giống mẫu hóa đơn tạo trên máy tính hoặc AI thay vì ảnh chụp hóa đơn giấy thật`;
    }
    if (/minor discrepancy in change calculation/i.test(content)) {
        const diffMatch = content.match(/difference of\s*([\d.,]+)\s*VND/i);
        const expMatch = content.match(/expected\s*(-?\d[\d.]*)/i);
        const actMatch = content.match(/actual\s*(-?\d[\d.]*)/i);
        if (diffMatch && expMatch && actMatch) {
            const fmt = (v) => Number(String(v).replace(/,/g, '')).toLocaleString('vi-VN');
            return `${prefix}Tiền thừa trả lại lệch ${fmt(diffMatch[1])}đ (tính đúng ${fmt(expMatch[1])}đ nhưng trên phiếu ghi ${fmt(actMatch[1])}đ)`;
        }
        return `${prefix}Tiền thừa trả lại trên hóa đơn tính chưa khớp`;
    }
    if (/discount calculation inconsistency/i.test(content)) {
        const nums = content.match(/([\d.,]+)\s*VND/gi);
        const pct = content.match(/(\d+(?:\.\d+)?%)/);
        if (nums && nums.length >= 3 && pct) {
            return `${prefix}Tiền giảm giá tính chưa khớp (${pct[1]} của ${nums[0].replace(/VND/i, 'đ').trim()} phải là ${nums[1].replace(/VND/i, 'đ').trim()}, nhưng trên phiếu ghi ${nums[2].replace(/VND/i, 'đ').trim()})`;
        }
        return `${prefix}Số tiền giảm giá không khớp với tỷ lệ chiết khấu ghi trên hóa đơn`;
    }
    if (/inconsistent unit of measurement/i.test(content)) {
        if (/cigarette|thuốc/i.test(content)) {
            return `${prefix}Đơn vị tính bất hợp lý (dùng 'ly' cho mặt hàng thuốc lá thay vì 'gói' hoặc 'bao')`;
        }
        return `${prefix}Đơn vị tính không phù hợp với các mặt hàng trên hóa đơn`;
    }
    if (/check-in time.*check-out time.*identical|identical.*check-?in.*check-?out/i.test(content)) {
        const timeMatch = content.match(/\((\d{1,2}:\d{2})\)/);
        return `${prefix}Giờ vào và giờ ra trùng nhau${timeMatch ? ` (${timeMatch[1]})` : ''} nhưng vẫn tính phí theo giờ`;
    }
    if (/cigarette|tobacco|cigar/i.test(content) && /alcohol|beer|wine|liquor|prohibited|not allowed|personal/i.test(content)) {
        return `${prefix}Có mặt hàng không thuộc diện thanh toán công tác phí (thuốc lá, đồ uống có cồn)`;
    }
    if (/photoshop|tamper|manipulat|altered|overwritten/i.test(content)) {
        return `${prefix}Có dấu hiệu chỉnh sửa hình ảnh hoặc sửa đổi số liệu trên hóa đơn`;
    }
    if (/font inconsistency|mismatched font/i.test(content)) {
        return `${prefix}Kiểu chữ (font) không đồng nhất, nghi ngờ chỉnh sửa số tiền`;
    }
    if (/pixel artifact|blurry|illegible|low resolution/i.test(content)) {
        return `${prefix}Ảnh mờ hoặc vùng số liệu có dấu hiệu bị can thiệp`;
    }
    if (/missing tax id|no tax id/i.test(content)) {
        return `${prefix}Thiếu mã số thuế người bán trên hóa đơn`;
    }
    if (/date mismatch|outside trip|future date/i.test(content)) {
        return `${prefix}Ngày trên hóa đơn không khớp với lịch trình công tác`;
    }
    if (/arithmetic|calculation|sum of items|total mismatch|subtotal mismatch|vat mismatch/i.test(content)) {
        return `${prefix}Tổng tiền các món hoặc thuế VAT tính chưa khớp với tổng thanh toán`;
    }

    return `${prefix}${content}`;
}

export function normalizeFraudFlags(flags) {
    if (!Array.isArray(flags)) return [];
    return flags.map(translateFraudFlagToVi).filter(Boolean);
}
