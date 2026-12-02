# HOTEL_ROOM_BOOKING

AN Hotel là hệ thống demo đặt phòng cho một khách sạn. Giao diện React + TypeScript dùng API Express v2.1 và lưu dữ liệu trong SQLite.

## Chạy tại máy cá nhân

Yêu cầu Node.js 22.13 trở lên và pnpm. Tại thư mục gốc dự án, cài thư viện và tạo dữ liệu demo một lần.

```powershell
npm --prefix backend ci
pnpm --dir frontend install --frozen-lockfile
npm --prefix backend run demo:setup
```

Mở hai cửa sổ terminal tại thư mục gốc, chạy một lệnh trong mỗi cửa sổ.

```powershell
npm --prefix backend run dev
```

```powershell
pnpm --dir frontend dev
```

Mở [AN Hotel](http://127.0.0.1:5173). Khách tự đăng ký. Mật khẩu nhân viên demo được tạo riêng cho máy và lưu tại `backend/.local/demo-accounts.txt`. Đăng nhập bằng tài khoản nhân viên để mở khu vực vận hành. SQLite giữ lại dữ liệu khi tắt hoặc mở lại cả hai máy chủ.

## Phạm vi

- Đăng nhập bằng cookie phiên, phân quyền và kiểm tra chủ đơn trên API.
- Tra cứu tồn phòng theo khoảng ngày, giữ cả nhóm phòng và đóng lượt hết hạn.
- Thanh toán thử qua API và ghi nhận tiền tại quầy. Hệ thống tính số tiền đủ điều kiện hoàn.
- Nhận phòng, bàn giao, xác nhận kiểm tra, dịch vụ gắn với lượt phòng, chốt hóa đơn nội bộ và trả phòng khi số dư bằng 0.
- Thanh toán và chuyển tiền hoàn thực tế, hóa đơn điện tử chính thức, xác minh email và thông báo qua nhà cung cấp cần thêm tích hợp.

[Chi tiết backend v2.1](backend/README.md) · [Chi tiết frontend](frontend/README.md)
