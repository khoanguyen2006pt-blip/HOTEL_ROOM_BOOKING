# AN Hotel API v2.1

Backend Express tổ chức theo module trong một tiến trình. Dùng SQLite với khóa ghi giao dịch để chạy một khách sạn trên một máy chủ demo. Cần Node.js 22.13 trở lên.

- `v2/auth.js` xác thực mật khẩu bằng scrypt, phát hành cookie `HttpOnly` có thời hạn và thu hồi phiên khi đăng xuất.
- `v2/bookings.js` kiểm tồn phòng thật theo khoảng ngày, giữ nhóm phòng, cố định giá và tính điều kiện hoàn.
- `v2/payments.js` xử lý giao dịch thử và tiền tại quầy. Cùng một kết quả thành công chỉ được ghi nhận một lần.
- `v2/stays.js` kiểm tra nhận phòng, bàn giao, vệ sinh, dịch vụ, chốt hóa đơn và số dư.
- `v2/notifications.js` đọc danh sách đơn đã thanh toán cần lễ tân xử lý và lưu trạng thái đọc thông báo của khách.
- `v2/db.js` tạo bảng, lưu dữ liệu, kiểm tra ràng buộc và ghi nhật ký.

Dùng `npm run demo:setup` để tạo tài khoản nhân viên với mật khẩu ngẫu nhiên và một lượt lưu trú minh họa. `npm run dev` mở API ở `127.0.0.1:3001` với chế độ thử. Tệp mặc định của chế độ này là `.local/an-hotel-demo.sqlite`. Tài khoản mẫu lưu tại `.local/demo-accounts.txt`. Hai tệp này chỉ dùng trên máy trình diễn.

Để cấp hoặc cấp lại mật khẩu tài khoản nhân viên trên máy demo:

```powershell
npm run staff:create -- --demo receptionist letan@example.test "Lễ tân AN"
```

Khi dựng môi trường triển khai, `npm start` chạy API và phục vụ thư mục `frontend/dist` nếu đã build. Với `NODE_ENV=production`, cần đặt `AN_PUBLIC_ORIGIN` là origin HTTPS, đặt `AN_DB_PATH` trỏ đến cơ sở dữ liệu riêng và cấu hình reverse proxy HTTPS. Phiên bản này chưa có nhà cung cấp thanh toán. Giữ chỗ online, xác nhận giao dịch thử và từ chối kèm hoàn tiền thử chỉ dùng trong chế độ demo. Khoản hoàn thử có mã đối soát, được ghi vào SQLite. Hóa đơn hiện lưu nội bộ.

## Backend PostgreSQL cũ

`npm run start:legacy` chạy bản Express cũ với PostgreSQL và giao diện `frontend-demo`. Bản này dùng luồng yêu cầu một phòng và thanh toán sau khi lễ tân xác nhận. Chuẩn bị `DATABASE_URL`, `JWT_SECRET` và chạy `npm run db:init` trước khi sử dụng.
