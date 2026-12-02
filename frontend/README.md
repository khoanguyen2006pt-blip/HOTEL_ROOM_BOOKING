# AN Hotel — frontend v2.1

React + TypeScript phục vụ khách đặt phòng, lễ tân và quản lý. Cấu hình chạy nằm trong [README dự án](../README.md). Vite chuyển tiếp `/api/v1` đến API tại `127.0.0.1:3001`. Khi chạy bản build qua Express, giao diện và API dùng cùng địa chỉ.

```text
Component → Hook → Service → API → HTTP client (fetch) → API Express
```

Backend xác minh phiên, quyền, tồn phòng, thời hạn và số tiền. Frontend trình bày dữ liệu trả về và hiển thị trạng thái thao tác. Màn hình thanh toán thử mở khi API báo đã bật chế độ thử. Khách có thể mở lại một lượt giữ còn hạn trong **Đặt phòng của tôi**.

Khách chọn ngày và phòng còn trống, giữ chỗ và thanh toán thử. Đơn chuyển sang **Chờ lễ tân xác nhận**. Lễ tân mở **Đặt phòng → Xem chi tiết → Xác nhận đơn online**, rồi **Bàn giao phòng cho khách** khi đến ngày nhận và phòng đã sẵn sàng. Mục **Quản lý phòng** hiển thị tình trạng đặt theo ngày cùng thông tin vệ sinh để lễ tân cập nhật.

Các ảnh phòng lấy từ Unsplash. Để hiện email lễ tân, đặt `VITE_HOTEL_CONTACT_EMAIL` thành địa chỉ công khai của khách sạn trong `.env.local` rồi khởi động lại Vite.
