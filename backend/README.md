# Backend đặt phòng Maison An

Backend Node.js/Express + PostgreSQL, phục vụ giao diện `../frontend-demo`. Đây là bản nền học tập để chạy luồng phòng, tài khoản và yêu cầu đặt phòng. Cần cấu hình nhà cung cấp thanh toán, email/SMS, hóa đơn điện tử và quy trình hoàn tiền thật trước khi đưa vào vận hành.

## Chạy ở máy cá nhân

1. Cài Node.js 20+ và PostgreSQL; tạo database tên `maison_an`.
2. Trong thư mục `backend`, sao chép `.env.example` thành `.env`, sửa `DATABASE_URL`, đặt `JWT_SECRET` ngẫu nhiên dài tối thiểu 32 ký tự.
3. Chạy `npm install`.
4. Chạy `npm run db:init` để tạo bảng và nạp ba loại phòng minh họa.
5. Chạy `npm start`, sau đó mở `http://localhost:3000`.
6. Tạo admin bằng `npm run admin:create -- admin@example.com "MatKhauDaiHon12KyTu" "Quản trị viên" "0900000000"`.

## API chính

| Phương thức | Đường dẫn | Quyền | Mục đích |
|---|---|---|---|
| POST | `/api/auth/register` | Công khai | Tạo tài khoản khách |
| POST | `/api/auth/login` | Công khai | Đăng nhập, nhận JWT |
| GET | `/api/rooms?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&guests=2` | Công khai | Danh sách phòng còn chỗ |
| POST | `/api/bookings` | Khách đăng nhập | Gửi yêu cầu đặt phòng |
| GET | `/api/bookings/mine` | Khách đăng nhập | Xem đặt phòng của mình |
| POST | `/api/bookings/:id/cancel` | Chủ đặt phòng | Hủy và tính tỷ lệ hoàn theo mốc xác nhận |
| GET | `/api/staff/bookings` | Lễ tân/Admin | Xem danh sách yêu cầu |
| POST | `/api/staff/bookings/:id/confirm` | Lễ tân/Admin | Xác nhận và tạo hạn cọc 24 giờ |
| POST | `/api/payments/checkout` | Chủ đặt phòng | Điểm dự kiến tích hợp; hiện trả 501, không thu tiền |

## Quy tắc và giới hạn

- `requested` chưa giữ tồn phòng; sau xác nhận, `awaiting_payment` giữ phòng đến hạn 24 giờ. Cần bổ sung tác vụ nền đổi đặt phòng quá hạn sang `expired` khi vận hành.
- Tỷ lệ hủy tính từ `confirmed_at`: ≤24 giờ 100%, >24 đến 48 giờ 50%, sau 48 giờ 0%. API chỉ ghi nhận tỷ lệ, chưa gọi cổng hoàn tiền.
- Tiền đặt cọc hiện bằng tổng tiền phòng vì chưa có tỷ lệ cọc được xác nhận. Điều chỉnh công thức sau khi chốt chính sách.
- Chưa tích hợp giấy tờ tùy thân, dịch vụ, hóa đơn điện tử, email/SMS, check-in/out và phụ phí. Đây là các module cần bổ sung theo đặc tả.
- Trước khi triển khai Internet cần HTTPS, giới hạn CORS theo domain, quản lý secrets, sao lưu database, bảo vệ dữ liệu cá nhân và kiểm tra bảo mật.
