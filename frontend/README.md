# AN Hotel — giao diện đặt phòng v2.1

Frontend React + TypeScript cho bản thiết kế theo các màn hình và nghiệp vụ trong Báo cáo v2.1. Phần backend đang được phát triển riêng; mặc định bật dữ liệu demo để có thể xem luồng giao diện.

## Chạy giao diện

Yêu cầu Node.js 20+.

```powershell
cd frontend
pnpm install
pnpm dev
```

Mở `http://localhost:5173`. Các ảnh phòng dùng URL ảnh Unsplash; cần kết nối Internet để tải ảnh. Nếu ảnh không tải được, giao diện hiện ảnh nền minh họa.

Để hiện email lễ tân ở cuối trang, đặt `VITE_HOTEL_CONTACT_EMAIL` thành địa chỉ công khai của khách sạn trong `.env.local` và khởi động lại Vite.

## Luồng frontend

```text
pages / components
        ↓
hooks (state, loading, error, actions)
        ↓
services (nghiệp vụ giao diện, kiểm tra dữ liệu)
        ↓
api (endpoint theo module)
        ↓
httpClient (fetch, token, status, body)
        ↓
backend API
```

Các màn hình gồm: tra cứu phòng và giá theo ngày; bộ lọc và chọn nhiều phòng; đăng ký/đăng nhập; tóm tắt giá, giữ phòng và đồng hồ giữ 10 phút; lịch sử đặt phòng; bảng điều khiển lễ tân; buồng phòng; dịch vụ; Folio/quyết toán; quản lý phòng, tài khoản và audit.

## Chế độ dữ liệu

- `.env.example` bật `VITE_USE_MOCK_API=true`. Đây là chế độ mặc định để trình diễn và chỉ thay đổi dữ liệu trong phiên demo. Thanh toán trong màn hình giữ phòng có nhãn mô phỏng, không tạo giao dịch thật.
- Khi API v2.1 sẵn sàng, tạo `.env.local`, đặt `VITE_USE_MOCK_API=false` và `VITE_API_BASE_URL` theo URL backend. API contract dự kiến đang được khai báo trong `src/api`.
- Đổi vai trò ở nút **Vận hành** chỉ để xem trước màn hình. Backend phải xác thực và phân quyền thật cho mọi thao tác.

## Cấu trúc

```text
src/
  api/          HTTP client và endpoint theo module
  app/          khởi tạo ứng dụng, điều hướng và vai trò demo
  components/   thành phần UI tái sử dụng
  hooks/        state và hành động cho màn hình
  pages/        trải nghiệm khách và không gian nhân viên
  services/     quy tắc điều phối phía frontend và dữ liệu demo
  types/        kiểu dữ liệu miền
```

Frontend bám các mốc của đặc tả v2.1: check-in 14:00, check-out 12:00; nhận sớm không phụ thu; trả muộn theo các mốc 12:00/15:00/18:00 và điều kiện giữ đệm 60 phút cần được backend đánh giá tại thời điểm ghi; đặt online giữ cả nhóm 10 phút và chỉ xác nhận với giao dịch hợp lệ; hủy trước ít nhất 48 giờ xác định hoàn 100% tiền phòng đủ điều kiện, dưới 48 giờ là 0%. Thực hiện hoàn tiền, thu tiền và xuất hóa đơn điện tử vẫn cần dịch vụ backend/nhà cung cấp thực tế.
