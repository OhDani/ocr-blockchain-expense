# FlexiTrip — Design System & UI Redesign Specification (`DESIGN.md`)

> Tài liệu chuẩn hóa toàn bộ giao diện **FlexiTrip (Quản lý Chi phí Công tác & Hoàn ứng Blockchain)** theo phong cách **Enterprise Fintech Treasury** (tham chiếu chuẩn Ramp / Brex / Stripe Treasury), loại bỏ hoàn toàn giao diện cũ mờ nhạt/pastel (anti-UI-slop) và đáp ứng 100% góp ý từ leader.

---

## 1. Triết lý thiết kế & Quy chuẩn Anti-Slop

- **Mục tiêu thẩm mỹ:** Sáng, sắc nét, mật độ thông tin tài chính cao, độ tin cậy cấp doanh nghiệp (institutional clarity).
- **Danh sách CẤM tuyệt đối (Ban List):**
  - Không dùng nền kính mờ (`backdrop-filter: blur` trên card nội dung), không dùng gradient tím/xanh neon làm nền trang.
  - Không dùng Unicode emoji (`✅`, `⚠️`, `🔒`, `💡`, `🏢`, `🚀`) hoặc ký tự trang trí (`●`, `○`, `✓`, `➔`) trong giao diện. **100% icon dùng `lucide-react` đồng bộ độ dày nét (`strokeWidth={1.75}` hoặc `2`).**
  - Không lặp lại cùng một thông tin/số liệu ở 2 chỗ liền kề (ví dụ không vừa ghi số `60` trong vòng tròn vừa ghi `Rủi ro: 60/100` ngay bên cạnh).
  - Không bịa số liệu, ngày giờ, hay trạng thái giả lập — mọi chỉ số và mốc Timeline phải lấy từ Backend/Blockchain thật.

---

## 2. Hệ thống màu sắc & Design Tokens

| Nhóm | Token | Giá trị | Mục đích sử dụng |
|---|---|---|---|
| **Nền ứng dụng** | `--bg-canvas` | `#F8FAFC` | Nền tổng thể vùng nội dung |
| **Bề mặt Card** | `--bg-surface` | `#FFFFFF` | Card, Modal, Bảng dữ liệu (đặc 100%, không trong suốt) |
| **Bề mặt phụ** | `--bg-subtle` | `#F1F5F9` | Header bảng, ô thông số phụ, thanh tiến trình |
| **Viền chuẩn** | `--border-default` | `#E2E8F0` | Viền 1px sắc nét phân tách Card / Input / Bảng |
| **Chữ chính** | `--text-primary` | `#0F172A` | Tiêu đề, số tiền, nội dung chính |
| **Chữ phụ** | `--text-secondary` | `#475569` | Mô tả, label bảng |
| **Chữ mờ** | `--text-muted` | `#64748B` | Phụ chú, timestamp (vẫn đảm bảo tương phản WCAG AA) |
| **Brand Teal (Chính)** | `--brand-primary` | `#0F766E` | Nút hành động chính, active nav, highlight thương hiệu |
| **Brand Hover** | `--brand-primary-hover` | `#115E59` | Hover trạng thái nút chính |
| **Brand Tint** | `--brand-tint` | `#F0FDFA` | Nền badge / tab đang chọn |
| **Success** | `--status-success` | `#059669` / nền `#ECFDF5` / viền `#A7F3D0` | Đã hoàn ứng, hợp lệ, đã kết nối |
| **Warning** | `--status-warning` | `#D97706` / nền `#FFFBEB` / viền `#FDE68A` | Chờ duyệt, cần đối chiếu |
| **Danger & `*` Đỏ** | `--status-danger` | `#DC2626` / nền `#FEF2F2` / viền `#FECACA` | Từ chối, bất thường, nút Xóa, dấu `*` bắt buộc |
| **Info / L2 Rollup** | `--status-info` | `#2563EB` / nền `#EFF6FF` / viền `#BFDBFE` | Đã duyệt, Block/Batch Linea L2 |

---

## 3. Typography & Số liệu tài chính

- **Font UI:** `'Inter', -apple-system, BlinkMacSystemFont, sans-serif` (cỡ chữ tiêu đề trang gọn `22px` semi-bold, tránh hero text quá khổ).
- **Font Kỹ thuật / Blockchain:** `'JetBrains Mono', ui-monospace, SFMono-Regular, monospace` cho TX Hash, địa chỉ ví, Block L2, SHA-256 Hash.
- **Quy tắc bắt buộc cho số tiền:** Toàn bộ cột số tiền `VNĐ`, số dư `vVND`, ngày tháng, và tỷ lệ phần trăm phải áp dụng:
  ```css
  font-variant-numeric: tabular-nums;
  ```
  để các cột số căn thẳng hàng tuyệt đối, không bị xô lệch.

---

## 4. Quy chuẩn Component & UX bắt buộc (Khắc phục 100% review của Leader)

### 4.1. Toast Notification (Chống đè nút & trùng màu)
- **Vị trí:** Cố định góc **`bottom-right`** (`bottom: 24px; right: 24px;`) — tuyệt đối **không** đặt ở `top-right` gây che nút hành động góc phải trên header (như `Tạo mới`, `Lưu`, `In / Xuất báo cáo`).
- **Màu sắc:** Nền **đặc hoàn toàn (`#FFFFFF`)**, viền `1px solid #E2E8F0` + thanh nhấn trái `4px` theo ngữ nghĩa (`#059669` / `#DC2626` / `#D97706` / `#2563EB`) + `box-shadow` rõ ràng. Không bao giờ hòa lẫn vào màu nút bên dưới.

### 4.2. Trường bắt buộc (`*` màu đỏ)
- Dùng component/class chuẩn `.required-star { color: #DC2626; font-weight: 600; margin-left: 3px; }` cho **tất cả** trường có dấu `*` trong form (Tạo/Sửa chuyến công tác, Upload hóa đơn, Thêm/Sửa nhân sự, Phòng ban, Setup...).

### 4.3. Phản hồi Loading cho mọi thao tác bất đồng bộ
- Mọi nút thực thi API (Đăng nhập thường, Đăng nhập Google, Tải lên & OCR, Duyệt / Từ chối / Thử lại Blockchain, Đồng bộ số dư ví, Tạo/Sửa/Xóa chuyến, Xuất `.xlsx`/`.csv`/PDF, Lưu cấu hình) đều phải:
  - Khóa nút (`disabled`) tránh bấm đúp.
  - Hiện `<Loader2 className="spin" size={15} />` + nhãn trạng thái rõ ràng (`Đang xử lý...`, `Đang ghi nhận Blockchain...`, `Đang xuất file...`).

### 4.4. Chuẩn hóa ngữ nghĩa tiếng Việt & Thuật ngữ Ví Web3
- Trạng thái liên kết ví của nhân viên: **`Đã kết nối`** / **`Chưa kết nối ví`** *(bỏ hoàn toàn chữ `"Đang kích hoạt"` sai ngữ nghĩa)*.
- Trạng thái hợp đồng thông minh cho ví: **`Đã đăng ký nhận hoàn ứng`** / **`Chờ đăng ký trên Smart Contract`**.
- Trạng thái mạng Blockchain (Admin): **`Linea Sepolia (L2 zkEVM)`** / **`Chưa kết nối mạng`** (kèm icon Lucide, bỏ ký tự `●` / `○`).
- Nhãn Rủi ro AI (đồng bộ 1 chuẩn duy nhất từ Backend `riskHelper.js`):
  - `0/100`: **Hóa đơn bình thường**
  - `1–39/100`: **Một số trường thông tin cần đối chiếu**
  - `≥ 40/100`: **Cảnh báo bất thường**
  - Cảnh báo chi tiết tách rõ nguồn (`AI Gemini` / `Kiểm tra hệ thống`) bằng pill tag gọn, **100% tiếng Việt, không lặp dấu `:`**.

### 4.5. Timeline trạng thái chi tiết hóa đơn (`ExpenseDetailModal`)
- Bổ sung thanh **Timeline tiến trình** (dạng stepper ngang trên desktop, dọc trên mobile) ngay phần đầu modal chi tiết:
  1. **Tải lên & Đọc OCR** (`expense.createdAt`)
  2. **Kiểm tra Chính sách & AI** (`policyCheck.createdAt` / `fraudAnalysis.createdAt`)
  3. **Phê duyệt / Từ chối / Khiếu nại** (`expense.reviews[]` — hiện rõ người duyệt/lý do thật nếu có)
  4. **Đối soát & Hoàn ứng Linea L2** (`blockchainTx.createdAt` — hiện trạng thái `SUCCESS` / `FAILED` / `Chờ thực hiện`)

---

## 5. Kiến trúc Điều hướng (Information Architecture) mới

### Admin
- **Tổng quan & Phê duyệt**
  - `Bảng quản trị` (`/`)
  - `Duyệt chi phí` (`/admin/expenses`)
  - `Báo cáo tài chính` (`/reports`)
- **Giám sát & Tổ chức**
  - `Nhân sự` (`/admin/users`)
  - `Phòng ban` (`/admin/departments`)
  - `Sổ cái Blockchain` (`/admin/blockchain`) *(đưa trực tiếp ra Sidebar, có link TX, Block L2, Batches L2, Ví vVND)*
  - `Nhật ký hoạt động` (`/admin/audit-logs`) *(tách hẳn khỏi trang Cấu hình hệ thống thành 1 trang độc lập có bộ lọc)*
- **Hệ thống**
  - `Thông báo` (`/notifications`)
  - `Cấu hình hệ thống` (`/admin/settings`) *(chỉ giữ 4 tab cấu hình: Thông tin doanh nghiệp, Hạn mức chi tiêu, Phòng ban, Tên miền Google SSO)*
  - `Hồ sơ cá nhân` (`/settings`)

### Nhân viên / Trưởng phòng (Manager)
- **Công tác & Chi phí**
  - `Tổng quan` (`/`) *(hiển thị rõ Số dư ví vVND on-chain & Hoàn ứng chuyến gần nhất)*
  - `Chuyến công tác` (`/trips`) *(có Tạo, Xem, Sửa modal, Xóa modal có khóa khi đã có hóa đơn)*
  - `Upload hóa đơn` (`/upload`)
  - `Chi phí của tôi` (`/expenses`) *(kèm nút kiểm tra nhanh Đối soát Blockchain & Lịch sử Block/Batch cho từng khoản)*
- **Quản lý phòng ban** *(chỉ Manager)*
  - `Nhân sự phòng ban` (`/admin/users`)
  - `Báo cáo phòng ban` (`/reports`)
- **Cá nhân**
  - `Lịch sử hoạt động` (`/activity`)
  - `Thông báo` (`/notifications`)
  - `Cài đặt & Ví Web3` (`/settings`)

---

## 7. Tiêu chuẩn kiểm định từ `ui-ux-pro-max-skill` & `tasteskill` (Pre-Delivery Gate)

- **Tương phản & Accessibility (WCAG AA ≥ 4.5:1):** Chữ phụ dùng `#475569` / `#64748B` trên nền `#FFFFFF` hoặc `#F8FAFC`; tuyệt đối không dùng chữ xám quá nhạt (`#94A3B8`) cho nội dung cần đọc. Icon đứng cạnh chữ gắn `aria-hidden="true"`, nút chỉ có icon bắt buộc có `aria-label` và `title`. Luôn giữ `:focus-visible` ring (`2px solid #0F766E`).
- **Thứ bậc nút hành động (Primary CTA discipline):** Mỗi header / modal chỉ có **1 nút chính** (`.btn-primary`), các nút phụ dùng `.btn-secondary` hoặc `.btn-ghost` để tránh loãng điểm tập trung.
- **Nhịp khoảng cách `4px / 8px` & Độ rộng ổn định:** Toàn bộ padding/gap/margin dùng bội số `4px` (`8 / 12 / 16 / 20 / 24 / 32px`), không dịch chuyển bố cục (zero layout jitter) khi hover/active, hỗ trợ `@media (prefers-reduced-motion: reduce)`.
- **Responsive không tràn ngang:** Kiểm soát bảng qua `.table-responsive`, lưới co giãn chuẩn ở `390px / 768px / 1024px / 1440px`, không tràn màn hình mobile.
- **Số liệu chuẩn kế toán:** Bắt buộc `font-variant-numeric: tabular-nums` trên toàn bộ số tiền, số dư `vVND`, gas, block và ngày tháng.

1. **Nền tảng Design System (`index.css`, Components dùng chung):**
   - Viết lại hệ thống CSS tokens, Typography (`tabular-nums`), Card/Table/Badge/Modal/Button/Form `.required-star`, và Toast góc `bottom-right`.
   - Cập nhật `Sidebar.jsx`, `Layout.jsx`, `App.jsx` theo kiến trúc điều hướng mới (tách `AdminAuditLogs.jsx` và đưa `Sổ cái Blockchain` ra Sidebar Admin).
2. **Các màn hình Auth & Core User:**
   - `LoginPage.jsx` & `SetupPage.jsx` (sạch emoji, loading rõ ràng).
   - `DashboardPage.jsx` (số dư `vVND` vs hoàn ứng chuyến gần nhất, hành động nhanh).
   - `TripsPage.jsx` (bảng cân đối, `*` đỏ, modal Tạo/Sửa/Xóa).
   - `UploadPage.jsx` & `ExpensesPage.jsx` (loading OCR/Submit rõ ràng, `*` đỏ, cột truy xuất Block/TX).
   - `SettingsPage.jsx` (chuẩn từ ngữ *"Đã kết nối"*, nút thêm vVND khóa sau khi thêm, số dư on-chain trực tiếp).
3. **Các màn hình Admin & Modal chi tiết:**
   - `ExpenseDetailModal.jsx` (bổ sung **Timeline** thực tế + Tab Rủi ro sạch + Tab Đối soát Blockchain trực quan).
   - `AdminDashboard.jsx`, `AdminExpenses.jsx`, `AdminBlockchain.jsx`, `AdminAuditLogs.jsx`, `AdminUsers.jsx`, `AdminDepartments.jsx`, `AdminSettings.jsx`, `ReportsPage.jsx`, `NotificationsPage.jsx`, `ActivityPage.jsx`.
4. **Audit cuối trước khi merge `main`:**
   - Quét sạch toàn bộ file JSX đảm bảo `0` emoji/dingbat, `0` toast che nút, `0` lỗi lint/build, và kiểm tra thực tế trên Cloudflare Preview URL của nhánh `feat/ui-redesign`.
