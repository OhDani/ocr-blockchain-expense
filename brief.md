# 📋 FlexiTrip — Project Brief & System Architecture Brainstorm

> **FlexiTrip**: Hệ thống quản lý chi phí công tác doanh nghiệp tự động hóa end-to-end, tích hợp **Google SSO**, **AI Multimodal OCR (Gemini Vision)**, **Fraud Detection Engine** và **Blockchain Smart Contracts (vVND)**.

---

## 1. Bối Cảnh & Bài Toán Doanh Nghiệp (Problem Statement)

### 1.1. Nỗi đau thực tế trong doanh nghiệp (Pain Points)
1. **Quy trình thủ công, tốn kém thời gian**:
   - Nhân viên phải thu thập hóa đơn giấy, hóa đơn điện tử rời rạc suốt chuyến công tác.
   - Nhập liệu thủ công vào bảng tính dễ sai sót (nhầm số tiền, nhầm ngày, nhầm mã số thuế).
2. **Kẽ hở gian lận chi phí (Expense Fraud)**:
   - **Nộp trùng hóa đơn**: Cùng một hóa đơn ăn uống/khách sạn nộp nhiều lần hoặc chia cho đồng nghiệp cùng nộp.
   - **Hóa đơn bất thường**: Ăn uống lúc nửa đêm (1h-5h sáng), hóa đơn phát sinh ngoài thời gian/địa điểm công tác.
   - **Sửa chữa chứng từ**: Kê khống số tiền hoặc gian lận chi phí cá nhân thành chi phí công ty.
3. **Quy trình phê duyệt và giải ngân chậm trễ**:
   - Hồ sơ thanh toán mất từ 14 - 30 ngày để luân chuyển qua nhiều phòng ban.
   - Nhân viên bị chiếm dụng vốn cá nhân trong thời gian dài.
4. **Thiếu minh bạch và rủi ro kiểm toán nội bộ**:
   - Dữ liệu kế toán lưu trong cơ sở dữ liệu tập trung (SQL/NoSQL) có thể bị sửa đổi hoặc xóa lịch sử bởi người có quyền quản trị tối cao (Admin / DBA).

### 1.2. Giải pháp FlexiTrip
FlexiTrip chuyển đổi mô hình từ **"Thủ công - Chậm trễ - Dễ gian lận"** sang **"Tự động hóa - Thời gian thực - Minh bạch bất biến"**:
- **Google Workspace SSO**: Đăng nhập 1-click bằng tài khoản công vụ, tự động nhận diện nhân sự công ty.
- **AI OCR (Gemini 2.0 Flash Vision)**: Bóc tách hóa đơn JSON chính xác trong 2 giây.
- **Policy Engine**: Đối chiếu tức thì hạn mức tài chính theo chức danh.
- **Fraud Detection Engine**: Kiểm tra chéo đa lớp (AI Anomaly Score + Kiểm tra trùng lặp 3 tầng, phát hiện hàng cấm, sai lệch toán học, lệch địa bàn công tác, sai ngày, giờ khuya, số tiền tròn).
- **Blockchain Smart Contract (vVND)**: Tự động hóa hoàn ứng qua hợp đồng thông minh, ghi nhận bằng chứng bất biến (Immutable Audit Trail) trên sổ cái phân tán.

---

## 2. Quản Lý Danh Tính Doanh Nghiệp Với Google Login (Company Identity)

> **CÂU HỎI NGHIỆP VỤ**: *Khi người dùng đăng nhập bằng Google, làm thế nào Admin và Kế toán xác định họ thuộc công ty để quản lý, tránh người ngoài dùng Gmail lạ truy cập?*

FlexiTrip áp dụng mô hình bảo mật kết hợp **3 lớp nhận diện**:

```
[Đăng nhập bằng Google]
           │
           ▼
[Lớp 1: Domain Whitelist] ──(Khác Domain công ty)──▶ [CHẶN ĐĂNG NHẬP NGAY]
(VD: @company.com / @fpt.edu.vn)
           │ (Khớp Domain)
           ▼
[Lớp 2: Kiểm tra Danh sách Nhân sự (Pre-registration / Invite)]
           │
     ┌─────┴───────────────────────────────────┐
     ▼                                         ▼
[Đã được tạo sẵn trong hệ thống]     [Chưa có trong danh sách phòng ban]
(Admin/Trưởng phòng đã add trước)              │
     │                                         ▼
     │                               [Lớp 3: Trạng thái PENDING_ASSIGNMENT]
     │                               (Chờ Trưởng phòng/Admin duyệt phòng ban)
     │                                         │
     └───────────────────┬─────────────────────┘
                         ▼
             [VÀO HỆ THỐNG LÀM VIỆC]
```

1. **Lớp 1 — Domain Whitelisting (Khuyên dùng)**: Hệ thống chỉ chấp nhận email có đuôi tên miền công ty (ví dụ `@company.vn` hoặc `@fpt.edu.vn`). Email cá nhân `@gmail.com` thông thường sẽ bị từ chối ngay ở bước xác thực.
2. **Lớp 2 — Pre-registration (Tạo trước danh sách)**: Admin hoặc Trưởng phòng tạo trước danh sách nhân viên kèm email công vụ. Khi nhân viên bấm "Sign in with Google", hệ thống tự động khớp email và kích hoạt tài khoản.
3. **Lớp 3 — Phê duyệt thành viên mới (Self-service + Approval)**: Nếu doanh nghiệp dùng email linh hoạt, khi nhân viên mới đăng nhập lần đầu, tài khoản ở trạng thái `PENDING_ASSIGNMENT`. Trưởng phòng hoặc Admin chỉ cần 1-click gán vào phòng ban tương ứng là nhân viên bắt đầu hoạt động.

---

## 3. Chân Dung 3 Cấp Phân Quyền Cốt Lõi (3-Tier RBAC Architecture)

Hệ thống thiết kế theo đúng mô hình quản trị tài chính doanh nghiệp 3 cấp bậc chuẩn:

| Vai trò (Role) | Trách nhiệm chính | Đặc quyền & Chức năng nổi bật |
|---|---|---|
| **1. ADMIN**<br>*(Ban Giám Đốc kiêm Kế toán trưởng / Finance Controller)* | **Kiểm soát tài chính tối cao & Thực thi giải ngân on-chain**. | • Quản lý phòng ban, toàn bộ nhân sự công ty.<br>• Thiết lập định mức chi tiêu theo chức danh (Policy Limits).<br>• Nạp quỹ Smart Contract Pool.<br>• **Thẩm định chi phí, duyệt hóa đơn & Ký lệnh hoàn ứng on-chain (Linea Sepolia L2)**.<br>• Xuất báo cáo tài chính kiểm toán (PDF, Excel) & Nhật ký kiểm toán. |
| **2. MANAGER**<br>*(Trưởng phòng / Quản lý bộ phận)* | **Quản lý kế hoạch công tác & Hoạt động của phòng ban**.<br>*(Lưu ý: Không can thiệp quỹ tiền on-chain)*. | • Duyệt trạng thái chuyến công tác cho nhân viên phòng mình (`PLANNED` ➔ `ONGOING` ➔ `COMPLETED`).<br>• Thêm, chỉnh sửa, theo dõi lịch trình hoạt động (Activities) của chuyến đi.<br>• Theo dõi tiến độ công tác và các chuyến đi của phòng ban.<br>• Đôn đốc nhân viên nộp chứng từ và hoàn thành kế hoạch. |
| **3. EMPLOYEE**<br>*(Nhân viên / Người đi công tác)* | Thực thi công tác & Nộp chứng từ hoàn ứng. | • Đăng nhập Google SSO (Domain Whitelist) hoặc tài khoản nội bộ.<br>• Tạo chuyến công tác, đặt dự trù kinh phí.<br>• Chụp ảnh hóa đơn, hệ thống tự nén Full HD Canvas và kích hoạt Gemini AI OCR trích xuất.<br>• **Liên kết ví MetaMask cá nhân qua Chữ ký số mật mã EIP-191** (Zero Private-Key Leakage).<br>• Nhận tiền hoàn ứng vVND trực tiếp vào ví sau khi được duyệt. |

---

## 4. Ma Trận Phân Quyền Chi Tiết (RBAC Matrix)

> **Nguyên tắc phân quyền**: Trưởng phòng (**Manager**) tập trung vào quản lý kế hoạch và công việc phòng ban; Kế toán trưởng / Giám đốc (**Admin**) nắm quyền kiểm soát tài chính, chính sách hạn mức và ký lệnh giải ngân on-chain; Nhân viên (**Employee**) tạo chuyến và nộp chứng từ.

| Mã Quyền Hạn (Permission Code) | Mô Tả Quyền | ADMIN | MANAGER | EMPLOYEE |
|---|---|:---:|:---:|:---:|
| `trip:create_own` | Tạo chuyến công tác cho chính mình | ✅ | ✅ | ✅ |
| `trip:manage_dept` | Duyệt trạng thái chuyến đi (`ONGOING`, `COMPLETED`) cho nhân viên phòng ban | ✅ | ✅ | ❌ |
| `trip:view_dept` | Xem toàn bộ chuyến đi trong phòng ban | ✅ | ✅ | ❌ |
| `trip:view_all` | Xem toàn bộ chuyến công tác công ty | ✅ | ❌ | ❌ |
| `expense:upload` | Tải lên hóa đơn & chạy Nén ảnh + AI Vision OCR | ✅ | ✅ | ✅ |
| `expense:view_own` | Xem chi phí cá nhân | ✅ | ✅ | ✅ |
| `expense:view_all` | Xem toàn bộ chi phí toàn công ty | ✅ | ❌ | ❌ |
| `expense:approve` | **Duyệt hóa đơn & Ký lệnh giải ngân Blockchain L2** | ✅ | ❌ *(Không can thiệp ví quỹ)* | ❌ |
| `expense:reject` | **Từ chối hóa đơn & ghi rõ lý do** | ✅ | ❌ | ❌ |
| `policy:manage` | Cấu hình hạn mức chi tiêu theo chức danh (Policy Limits) | ✅ | ❌ | ❌ |
| `pool:fund` | Nạp tiền vào quỹ Smart Contract Pool trên Linea L2 | ✅ | ❌ | ❌ |
| `report:export` | Xuất báo cáo tài chính PDF & Excel | ✅ | ✅ *(Phòng mình)* | ❌ |
| `user:manage_all` | Quản lý người dùng, phân quyền phòng ban | ✅ | ❌ | ❌ |
| `wallet:link_eip191` | Ký xác thực chữ ký số liên kết ví MetaMask cá nhân | ✅ | ✅ | ✅ |

---

## 5. Luồng Xử Lý Hóa Đơn & Hoàn Ứng Chuẩn Doanh Nghiệp

```
[Nhân viên Upload Hóa đơn]
           │
           ▼
[AI Vision OCR bóc tách JSON + Tính SHA-256 Hash]
           │
           ▼
┌──────────────────────────────────────────────┐
│  KIỂM TRA TỰ ĐỘNG (POLICY & FRAUD DETECTION) │
│  - Kiểm tra định mức chức vụ & ngân sách trip│
│  - Trùng lặp 3 tầng (SHA-256, Số HĐ, Bán lẻ) │
│  - Hàng cấm, sai số học, lệch địa bàn/ngày   │
│  - Giờ khuya (1AM-5AM) & số tiền tròn        │
└──────────────────────┬───────────────────────┘
                       │
       ┌───────────────┴───────────────┐
       ▼                               ▼
[HỢP LỆ 100% & KHÔNG RỦI RO]   [CÓ CỜ RỦI RO / GIAN LẬN]
(FraudScore = 0 & Policy VALID)(FraudScore > 0 hoặc Vi phạm Policy)
       │                               │
       │                               ▼
       │                    [Trạng thái: PENDING REVIEW]
       │                               │
       │                    [Kế toán thẩm định chứng từ]
       │                               │
       │                    ┌──────────┴──────────┐
       │                    ▼                     ▼
       │               [TỪ CHỐI]             [DUYỆT ĐẶC CÁCH]
       │                    │                     │
       │                    ▼                     │
       │             (Status: REJECTED)           │
       │             (Ghi chú lý do)              │
       │                                          │
       └────────────────────┬─────────────────────┘
                            ▼
             [Kế toán bấm xác nhận giải ngân]
                            │
                            ▼
           [Backend Relayer ký Smart Contract]
                            │
         ┌──────────────────┴──────────────────┐
         ▼                                     ▼
submitExpenseFor()                    validateExpense()
 (Ghi nhận On-chain)                 (Smart Contract tự trừ quỹ)
                                               │
                                               ▼
                                      _reimburse() Thực thi
                                     (Chuyển vVND về ví NV)
                                               │
                                               ▼
                                   [Trạng thái: REIMBURSED]
                                   (Lưu TxHash + Link Explorer)
```

---

## 6. Trả Lời: Nên Để Admin Hay Trưởng Phòng Thêm Nhân Viên?

👉 **Giải pháp tối ưu: PHÂN CẤP THEO MÔ HÌNH HYBRID**:
1. **Admin**: Có quyền thêm nhân viên vào **bất kỳ phòng ban nào**, chỉ định vai trò (`MANAGER`, `EMPLOYEE`), và khóa/mở khóa tài khoản.
2. **Trưởng phòng (Manager)**: Được quyền quản lý nhân viên và duyệt chuyến công tác trong phòng ban của mình.
3. **Cơ chế tự đăng nhập Google (Self-Registration)**:
   - Nhân viên công ty có thể tự đăng nhập bằng Google.
   - Khi đăng nhập lần đầu, tài khoản ở trạng thái `CHỜ XẾP PHÒNG`.
   - Trưởng phòng chỉ cần bấm nút **"Tiếp nhận vào phòng"** là hoàn tất, không cần gõ tay họ tên hay email của nhân viên.

---

## 7. Bộ Kịch Bản Demo Đầy Đủ (Demo Scenarios)

Bộ kịch bản dưới đây bao phủ toàn bộ luồng nghiệp vụ từ khởi tạo, phân quyền RBAC, AI OCR, phát hiện gian lận đa tầng đến hoàn ứng Blockchain Linea Sepolia và báo cáo tài chính.

### Chuẩn bị tài khoản & dữ liệu mẫu
- **Tài khoản seed mặc định** (hoặc dùng tài khoản đã cấu hình trong DB):
  - **Admin**: `admin@company.vn` / `admin123`
  - **Trưởng phòng (Manager)**: `tranthib@company.vn` / `employee123`
  - **Nhân viên (Employee)**: `nguyenvana@company.vn` / `employee123`
- **Ảnh hóa đơn test có sẵn** trong thư mục `test-invoices/`:
  - `01_nha_hang_210k.png`
  - `02_taxi_125k.png`
  - `03_cafe_157k.png`

---

### Nhóm A — Xác thực, Phân quyền & Khởi tạo
| Mã | Kịch bản | Các bước thực hiện | Kết quả mong đợi |
|---|---|---|---|
| **S01** | **Đăng nhập tài khoản nội bộ & Phân quyền UI** | Đăng nhập lần lượt bằng Admin, Manager, Employee. | Admin thấy đủ mục quản trị (Duyệt chi phí, Quản lý nhân sự, Cấu hình hệ thống, Báo cáo). Manager chỉ quản lý phòng ban & chuyến đi phòng mình. Employee chỉ thấy Dashboard cá nhân, Chuyến công tác, Tải hóa đơn, Lịch sử chi phí. |
| **S02** | **Google SSO & Chặn tên miền lạ (Domain Whitelist)** | 1. Thử đăng nhập bằng tài khoản `@gmail.com` cá nhân.<br>2. Admin vào **Cấu hình hệ thống ➔ Tên miền Google SSO**, thêm domain công ty/trường rồi đăng nhập lại bằng email thuộc domain đó. | Email cá nhân ngoài danh sách bị chặn ngay lập tức (`403`). Email thuộc domain hợp lệ được tự động tạo tài khoản (`EMPLOYEE`) và vào hệ thống tức thì. |
| **S03** | **Liên kết ví MetaMask (Chữ ký số EIP-191)** | Vào **Cài đặt cá nhân** của Employee ➔ Bấm **Liên kết ví MetaMask** ➔ Ký message xác thực (không tốn gas). | Hệ thống verify chữ ký EIP-191, lưu `walletAddress` chính chủ và đăng ký địa chỉ ví nhân viên lên Smart Contract. |

---

### Nhóm B — Quản lý Chuyến công tác & Hạn mức
| Mã | Kịch bản | Các bước thực hiện | Kết quả mong đợi |
|---|---|---|---|
| **S04** | **Tạo chuyến công tác & Lịch trình** | Employee (hoặc Manager tạo hộ cho nhân viên phòng mình) vào **Chuyến công tác ➔ Tạo mới** (VD: Điểm đến *Đà Nẵng*, ngày đi/về hợp lệ, ngân sách dự kiến *5.000.000đ*). Thêm hoạt động vào kế hoạch. | Chuyến đi tạo ở trạng thái `PLANNED`. Khi có hóa đơn đầu tiên nộp vào chuyến này, hệ thống tự động chuyển sang `ONGOING`. |
| **S05** | **Cập nhật hạn mức động (Dynamic Policy Limits)** | Admin vào **Cấu hình hệ thống ➔ Hạn mức chi tiêu**, điều chỉnh hạn mức theo ngày / hóa đơn / chuyến cho `EMPLOYEE` và lưu lại. | Database cập nhật ngay lập tức (`PolicyLimit`) và ghi `AuditLog`; các hóa đơn nộp sau đó đối chiếu theo hạn mức mới ngay không cần restart server. |

---

### Nhóm C — Luồng AI OCR, Chính sách & Hoàn ứng Blockchain (Happy Path)
| Mã | Kịch bản | Các bước thực hiện | Kết quả mong đợi |
|---|---|---|---|
| **S06** | **Hóa đơn hợp lệ 100% ➔ Tự động duyệt & Hoàn ứng vVND** | Employee (đã liên kết ví MetaMask) vào **Tải lên hóa đơn**, chọn chuyến đi hợp lệ (ngân sách đủ, đúng điểm đến & khoảng ngày), upload ảnh `02_taxi_125k.png` hoặc `03_cafe_157k.png`. | • AI OCR bóc tách đúng tên quán, ngày, số tiền.<br>• `PolicyCheck` trả `VALID`, `FraudScore = 0`.<br>• Trạng thái hóa đơn tự động lên `APPROVED` ➔ Backend ký Smart Contract (`submitExpenseOnChain` + `validateExpenseOnChain`) ➔ Chuyển vVND về ví nhân viên ➔ Trạng thái thành `REIMBURSED` kèm `txHash` tra cứu được trên Lineascan Sepolia. |
| **S07** | **Nhân viên chưa có ví MetaMask nộp hóa đơn hợp lệ** | Dùng tài khoản Employee chưa liên kết ví nộp hóa đơn hợp lệ (`VALID`, `FraudScore = 0`). | Hóa đơn được `APPROVED` nhưng giữ nguyên ở trạng thái `APPROVED` (chờ nhân viên liên kết ví), không lỗi giao dịch; sau khi nhân viên liên kết ví, Admin có thể bấm nút **Thử lại** ở trang Duyệt chi phí để giải ngân on-chain. |

---

### Nhóm D — Phát hiện Gian lận, Hàng cấm & Vi phạm Chính sách (Fraud & Policy Cases)
| Mã | Kịch bản | Các bước thực hiện | Kết quả mong đợi |
|---|---|---|---|
| **S08** | **Trùng lặp hóa đơn — Tầng 1 (Trùng 100% file ảnh SHA-256)** | Upload lại chính xác file ảnh hóa đơn đã từng nộp trước đó (VD: upload lại `01_nha_hang_210k.png`). | • `FraudScore` tăng `+70` điểm.<br>• `PolicyCheck` gắn `status = DUPLICATE`, `duplicate_ok = false`.<br>• Modal Chi tiết tab **Chính sách** hiện khung đỏ **"Trùng lặp hóa đơn"** và chỉ rõ `#ID`, tên người đã nộp, ngày nộp, số tiền hóa đơn gốc.<br>• Hóa đơn chuyển sang `PENDING` chờ Admin xem xét/từ chối. |
| **S09** | **Trùng lặp hóa đơn — Tầng 2 & 3 (Chụp lại / Khác file ảnh nhưng cùng Số hóa đơn hoặc Cửa hàng + Ngày + Tiền)** | Chụp lại màn hình/cắt viền nhẹ 1 hóa đơn đã nộp (để khác hash ảnh) nhưng giữ nguyên Số hóa đơn hoặc Tên cửa hàng + Ngày + Số tiền rồi upload. | Hệ thống vẫn bắt được trùng lặp qua Tầng 2 (`INVOICE_NUMBER`, `+55` điểm) hoặc Tầng 3 (`TRANSACTION_MATCH`, `+45` điểm) và chỉ rõ hóa đơn gốc bị trùng. |
| **S10** | **Phát hiện hàng hóa/dịch vụ cấm hoàn ứng** | Upload hóa đơn ăn uống/siêu thị có chứa các mục như: *Thuốc lá (555, Marlboro, Thuốc Mèo, Thuốc Jet, Vape), Rượu mạnh (Chivas, Vodka, Soju), hoặc Karaoke / Massage / Spa*. | • AI & Rule 6 quét danh mục `items`, gắn cờ tiếng Việt cụ thể tên mặt hàng bị cấm.<br>• Cộng điểm rủi ro (`+25` điểm/mặt hàng, tối đa `60`), chuyển hóa đơn về `PENDING` để Admin từ chối. |
| **S11** | **Gian lận sửa tổng tiền (Sai lệch toán học)** | Upload hóa đơn có tổng các món chi tiết lệch hơn `15%` và lệch trên `30.000đ` so với số Tổng thanh toán in dưới đáy hóa đơn. | Rule 7 phát hiện chênh lệch `itemsSum` vs `grandTotal`, gắn cờ nghi vấn chỉnh sửa số tiền (`+30` điểm) và giữ ở `PENDING`. |
| **S12** | **Lệch địa bàn công tác / Sai ngày / Giờ khuya / Số tiền tròn** | • Chọn chuyến đi *Đà Nẵng*, upload hóa đơn có địa chỉ tại *TP.HCM* hoặc *Hà Nội*.<br>• Hoặc hóa đơn có ngày nằm ngoài `startDate`–`endDate`, ăn uống lúc `01:00–05:00` sáng, hoặc tiền taxi/nhà hàng chẵn trăm nghìn (`>= 200.000đ`). | Hệ thống tự động gắn các cờ cảnh báo tương ứng bằng tiếng Việt (`+25` lệch địa bàn, `+30` ngoài ngày, `+20` giờ khuya, `+15` số tiền tròn) và chuyển `PENDING`. |
| **S13** | **Vượt ngân sách chuyến đi hoặc Vượt hạn mức cấp bậc** | Upload hóa đơn có số tiền lớn hơn ngân sách chuyến đi (`budget`), hoặc vượt `perInvoiceLimit` / `dailyLimit` / `totalPerTripLimit`. | `PolicyCheck` trả `OVER_BUDGET` (cảnh báo vàng **"Vượt hạn mức"**), chỉ rõ vượt bao nhiêu tiền, giữ ở `PENDING` chờ Admin quyết định. |
| **S14** | **Sai định dạng Mã số thuế (MST)** | Upload hóa đơn (hoặc nhập tay) có `tax_id` không đủ 10 hoặc 13 chữ số. | `PolicyCheck` trả `INVALID_TAX_ID`, `tax_id_ok = false`, giữ ở `PENDING`. |
| **S15** | **Ảnh không đọc được (Chặn ngay từ đầu)** | Upload ảnh mờ hoàn toàn, ảnh phong cảnh không phải hóa đơn, hoặc file sai định dạng / > 5MB. | Backend chặn ngay (`400` hoặc `422: Không thể đọc hóa đơn`), **không tạo bản ghi chờ duyệt** trong hệ thống. |
| **S16** | **Nhập hóa đơn thủ công (Không có ảnh)** | Vào **Tải lên hóa đơn ➔ Nhập thủ công**, nhập thông tin chi phí. | Gắn cờ `manual_entry` (*Hóa đơn nhập thủ công*), vẫn chạy kiểm tra trùng lặp & hạn mức chính sách đầy đủ. |

---

### Nhóm E — Thẩm định, Khiếu nại & Báo cáo Tài chính
| Mã | Kịch bản | Các bước thực hiện | Kết quả mong đợi |
|---|---|---|---|
| **S17** | **Admin Từ chối ➔ Employee Khiếu nại ➔ Admin Duyệt lại** | 1. Admin vào **Duyệt chi phí**, bấm nút **Từ chối** (`X`) 1 đơn `PENDING` và nhập lý do.<br>2. Employee vào **Lịch sử chi phí**, bấm nút **Khiếu nại** (`!`), nhập giải trình.<br>3. Admin xem giải trình trong Modal Chi tiết và bấm **Duyệt** (`✓`). | • Từ chối ghi `ExpenseReview(REJECT)` và gửi thông báo cho Employee.<br>• Khiếu nại chuyển đơn lại về `PENDING` kèm `ExpenseReview(APPEAL)`.<br>• Khi Admin duyệt lại, đơn thực thi hoàn ứng Blockchain bình thường. |
| **S18** | **Xem trước, In A4, Xuất PDF & Excel (Lọc nhân sự 0đ)** | Admin (hoặc Manager xem phòng mình) vào **Báo cáo & Đối soát**, lọc theo phòng ban / kỳ thời gian, bấm **In / Xuất báo cáo**. | • Hiển thị bản xem trước khổ A4 kèm thông tin doanh nghiệp và khung chữ ký.<br>• Khi bấm **Tải PDF** hoặc **In ngay**, danh sách nhân viên chỉ xuất những người có tổng chi `> 0đ` (loại bỏ nhân sự `0đ`). |
| **S19** | **Quản lý Phòng ban (Thêm / Sửa / Xóa an toàn)** | Admin vào **Cấu hình hệ thống ➔ Phòng ban**: thêm phòng mới, bấm nút Sửa (icon bút chì) đổi tên/mô tả, thử xóa phòng có nhân viên vs phòng trống. | Chặn xóa phòng đang có nhân viên; phòng trống hiện Modal xác nhận xóa an toàn trước khi xóa khỏi DB. |
