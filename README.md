# HOTEL_ROOM_BOOKING

AN Hotel là dự án đặt phòng cho một khách sạn. Giao diện v2.1 gồm trang tra cứu và đặt phòng cho khách, cùng các màn hình lễ tân, buồng phòng và quản trị.

## Chạy giao diện v2.1

Yêu cầu Node.js 20+ và pnpm.

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Mở [AN Hotel trên máy của bạn](http://localhost:5173). Giao diện mặc định dùng dữ liệu và thanh toán mô phỏng. Chọn **Vận hành** để xem màn hình theo vai trò nhân viên.

## Cấu trúc dự án

- [`frontend/`](frontend/) dùng React và TypeScript. Luồng dữ liệu đi từ Component đến Hook, Service, API và HTTP client. Xem [hướng dẫn frontend](frontend/README.md).
- [`backend/`](backend/) là bản API Express và PostgreSQL trước đó, chạy cùng [`frontend-demo/`](frontend-demo/). Xem [hướng dẫn backend](backend/README.md).

Giao diện v2.1 hiện chạy độc lập với backend trong repo. Các endpoint để tích hợp API v2.1 được khai báo trong [`frontend/src/api/`](frontend/src/api/).
