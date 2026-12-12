# Báo cáo kiểm thử hiệu năng bằng k6

## 1. Định nghĩa các loại kiểm thử

### Smoke test

Chạy rất ngắn với tải nhỏ để xác nhận API hoạt động và trả dữ liệu đúng định dạng. Bài smoke trong dự án chạy khoảng 3 giây ở 1 iteration/giây. Bài này kiểm tra nhanh khả năng kết nối, không đánh giá sức chịu tải.

### Load test

Giữ tải ổn định trong một khoảng thời gian để đo độ trễ và tỷ lệ lỗi ở mức người dùng dự kiến. Mỗi VU gửi gần 1 request/giây; mặc định dùng 2 VU trong 30 giây. Có thể giảm xuống 1 VU để phù hợp máy cấu hình thấp.

### Stress test

Tăng tải theo từng giai đoạn để xem hệ thống phản ứng thế nào khi số yêu cầu tăng. Profile hiện tại tăng từ 1 lên tối đa 2 iteration/giây trong 30 giây, tối đa 2 VU. Profile cũ tăng đến 4 iteration/giây và đã bị dừng do CPU vượt giới hạn.

### Spike test

Tăng tải đột ngột trong thời gian ngắn rồi giảm về mức ban đầu, nhằm quan sát phản ứng với đợt truy cập tăng nhanh. Profile hiện tại tăng từ 1 lên 2 iteration/giây trong một giây, giữ tải cao 5 giây rồi giảm, tổng thời gian 17 giây. Profile cũ tăng đến 4 iteration/giây.

### Phạm vi và môi trường chạy

- Hệ thống: AN Hotel; công cụ: Grafana k6.
- Endpoint: GET /api/v1/rooms/availability trên backend cục bộ 127.0.0.1:3001.
- Dữ liệu tìm kiếm: 2 khách, 1 phòng, lưu trú 2 đêm.
- Bộ giám sát đo CPU/RAM toàn máy mỗi giây và dừng bài nếu một trong hai chạm 80%. Bài bị dừng hoặc bị chặn trước khi chạy không được coi là bài đo hoàn tất.
- Mỗi iteration trong script gửi một request tìm phòng.
- Runner tự ghi mỗi lượt vào bảng bên dưới. Summary JSON của lượt có tổng kết được lưu trong backend/test-results/k6/.

### Lệnh chạy

Chạy backend trước. Từ bất kỳ thư mục PowerShell nào, có thể chạy:

    npm.cmd --prefix D:\HOTEL_ROOM_BOOKING\backend run test:k6 -- smoke
    npm.cmd --prefix D:\HOTEL_ROOM_BOOKING\backend run test:k6 -- load 1
    npm.cmd --prefix D:\HOTEL_ROOM_BOOKING\backend run test:k6 -- load 2
    npm.cmd --prefix D:\HOTEL_ROOM_BOOKING\backend run test:k6 -- stress
    npm.cmd --prefix D:\HOTEL_ROOM_BOOKING\backend run test:k6 -- spike

## 2. Kết quả các lần chạy

### 2.1. Các lượt chạy hoàn tất

| Ngày giờ | Loại test | Cấu hình | Request | Request/s | Avg (ms) | p95 (ms) | Max (ms) | HTTP lỗi | 429 | Kết quả |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| 21:20:58 11/12/2026 | Smoke | 1 VU | 4 | 1,33 | 2,07 | 2,48 | 2,53 | 0% | 0% | 4/4 kiểm tra thành công |
| 21:22:30 11/12/2026 | Smoke | 1 VU | 4 | 1,33 | 1,66 | 1,83 | 1,85 | 0% | 0% | 4/4 kiểm tra thành công |
| 21:23:20 11/12/2026 | Smoke | 1 VU | 4 | 1,33 | 1,74 | 1,81 | 1,81 | 0% | 0% | 4/4 kiểm tra thành công |
| 09:06 12/12/2026 | Smoke | 1 VU, 4 giây | 3 | 1.00 | 2.02 | 2.15 | 2.17 | 0.00% | 0.00% | 3/3 kiểm tra thành công |
| 09:06 12/12/2026 | Smoke | 1 VU, 3 giây | 4 | 1.33 | 1.97 | 2.44 | 2.49 | 0.00% | 0.00% | 4/4 kiểm tra thành công |
| 11/12/2026 | Load | 1 VU, 30 giây | 31 | 1,03 | 3,71 | 5,26 | 6,73 | 0% | 0% | 31/31 phản hồi hợp lệ |
| 08:57 12/12/2026 | Load | 1 VU, 30 giây | 30 | 1,00 | 2,28 | 3,17 | 3,46 | 0% | 0% | 30/30 kiểm tra thành công |
| 09:00 12/12/2026 | Load | 2 VU, 30 giây | 60 | 2.00 | 2.19 | 3.55 | 3.71 | 0.00% | 0.00% | 60/60 kiểm tra thành công |
| 09:01 12/12/2026 | Load | 1 VU, 31 giây | 30 | 1.00 | 1.99 | 2.75 | 2.89 | 0.00% | 0.00% | 30/30 kiểm tra thành công |
| 09:03 12/12/2026 | Load | 2 VU, 31 giây | 60 | 2.00 | 2.62 | 3.62 | 11.16 | 0.00% | 0.00% | 60/60 kiểm tra thành công |
| 08:24:42 12/12/2026 | Stress | 1 VU, 30 giây | 47 | 1,59 | 2,40 | 4,02 | 5,95 | 0% | 0% | Hoàn tất |
| 08:26:10 12/12/2026 | Stress | 1 VU, 30 giây | 47 | 1,59 | 2,55 | 3,71 | 3,84 | 0% | 0% | Hoàn tất |
| 09:03 12/12/2026 | Stress | 1 VU, 30 giây | 47 | 1.59 | 2.04 | 2.74 | 2.90 | 0.00% | 0.00% | 47/47 kiểm tra thành công |
| 09:06 12/12/2026 | Stress | 1 VU, 30 giây | 47 | 1.59 | 2.03 | 2.73 | 3.11 | 0.00% | 0.00% | 47/47 kiểm tra thành công |
| 08:25:49 12/12/2026 | Spike | 1 VU, 17 giây | 23 | 1,35 | 1,68 | 2,19 | 3,47 | 0% | 0% | Hoàn tất |
| 09:05 12/12/2026 | Spike | 1 VU, 17 giây | 23 | 1.35 | 1.97 | 2.55 | 2.60 | 0.00% | 0.00% | 23/23 kiểm tra thành công |
| 09:08 12/12/2026 | Spike | 1 VU, 18 giây | 22 | 1.29 | 2.21 | 3.05 | 3.16 | 0.00% | 0.00% | 22/22 kiểm tra thành công |
| 09:09 12/12/2026 | Spike | 1 VU, 18 giây | 23 | 1.35 | 2.37 | 4.38 | 4.88 | 0.00% | 0.00% | 23/23 kiểm tra thành công |

### 2.2. Các lượt bị gián đoạn hoặc không khởi chạy

| Ngày giờ | Loại test | Lý do | Trạng thái |
|---|---|---|---|
| 21:24 11/12/2026 | Smoke, 1 VU | CPU tăng từ 69,5% lên 93,6% | Bị watchdog dừng sau khoảng 3 giây |
| 08:22 12/12/2026 | Load, 1 VU | Backend cổng 3001 chưa phản hồi; CPU sau đó đạt 94,4% | Dừng sau khoảng 2 giây |
| 08:22 12/12/2026 | Load, 1 VU | CPU nền trước khi chạy đã đạt 95,2% | Không khởi chạy |
| 09:04 12/12/2026 | Load, 1 VU | 99.6% / 60.1% → 99.6% / 60.1% | Không khởi chạy vì CPU/RAM nền đã chạm ngưỡng. |
| 08:10 12/12/2026 | Stress, 2 VU | CPU nền trước khi chạy đã đạt 99,6% | Không khởi chạy |
| 08:10 12/12/2026 | Stress, 2 VU | CPU nền trước khi chạy đã đạt 99,0% | Không khởi chạy |
| 08:25 12/12/2026 | Stress, 2 VU | CPU tăng từ 1,5% lên 80,4% | Dừng do chạm ngưỡng 80% |
| 08:25 12/12/2026 | Stress, 2 VU | CPU tăng từ 5,8% lên 95,8% | Dừng do vượt ngưỡng 80% |
| 09:11 12/12/2026 | Stress, 2 VU | 24.3% / 58.8% → 86.6% / 59.4% | Bị watchdog dừng: Máy đã chạm ngưỡng 80% (CPU 86.6%, RAM 59.4%).; số liệu tổng kết có thể không đầy đủ. |
| 09:12 12/12/2026 | Stress, 2 VU | 13.7% / 59.0% → 82.1% / 57.5% | Bị watchdog dừng: Máy đã chạm ngưỡng 80% (CPU 82.1%, RAM 57.5%).; số liệu tổng kết có thể không đầy đủ. |

> Dấu `—` trong kết quả cũ hoặc tải gián đoạn không được hiểu là 0. Chỉ các lượt hoàn tất mới có đủ dữ liệu để đánh giá độ trễ và tỷ lệ lỗi. Bài Stress và Spike 2 VU chưa hoàn thành, vì vậy chưa thể kết luận về sức chịu tải ở mức 2 VU.
## 3. Giải thích chi tiết từng chỉ số

| Chỉ số | Ý nghĩa | Cách đọc kết quả |
|---|---|---|
| VU tối đa | Số người dùng ảo chạy đồng thời. | VU không đồng nghĩa với tổng số người có thể dùng hệ thống ngoài thực tế. |
| Thời lượng | Thời gian bài test chạy trước khi kết thúc hoặc bị dừng. | Nếu dừng sớm, không so sánh trực tiếp với bài đã chạy đủ thời lượng. |
| Request | Tổng số HTTP request gửi đến endpoint. | Với script này, một iteration gửi một request; các dòng progress trước khi dừng chỉ là số quan sát được, không phải tổng kết cuối. |
| Request/s | Tốc độ request trung bình mỗi giây, trường http_reqs.rate của k6. | Dùng để xem tải thực tế bài đã tạo ra. |
| Avg | Thời gian phản hồi trung bình, tính bằng mili giây. | Cho biết mức trung bình nhưng có thể che khuất các request chậm. |
| p95 | Phân vị 95 của thời gian phản hồi. | 95% request hoàn tất trong khoảng thời gian này hoặc nhanh hơn; thường hữu ích hơn trung bình khi xem độ trễ cao. |
| Max | Request chậm nhất ghi nhận được trong lượt chạy. | Một giá trị cực đại đơn lẻ có thể bị ảnh hưởng bởi tải nền hoặc dao động nhất thời. |
| HTTP lỗi | Tỷ lệ request HTTP thất bại theo http_req_failed. | 0% nghĩa là k6 không ghi nhận request HTTP thất bại trong lượt hoàn tất. |
| 429 | Tỷ lệ response bị giới hạn tốc độ; dự án ghi nhận bằng metric rate_limited. | 0% nghĩa là lượt chạy không gặp phản hồi HTTP 429. |
| Bỏ lượt | Số iteration không được thực thi đúng kế hoạch do thiếu VU. | 0 nghĩa là k6 không bỏ iteration trong bài hoàn tất. |
| CPU/RAM | Mức sử dụng của toàn máy, ghi lúc bắt đầu và lúc watchdog dừng nếu có. | Mốc 80% là ngưỡng bảo vệ máy, không phải ngưỡng hiệu năng của riêng API. |
| Phản hồi hợp lệ / checks | Script kiểm tra status 200 và payload có danh sách phòng dạng JSON. | Load 1 VU ngày 11/12 có 31/31 check hợp lệ. Những dòng không có summary không thể kết luận tỷ lệ check. |
| Dấu — | Chỉ số không có trong summary cuối. | Không được hiểu là 0; thường do bài bị chặn trước khi chạy hoặc bị watchdog dừng giữa chừng. |

Trong lần Load 1 VU hoàn tất ngày 11/12, k6 ghi nhận 31 request, trung bình 3,71 ms, p95 5,26 ms, tối đa 6,73 ms, không có HTTP lỗi hoặc 429. Đây là số đo endpoint trên máy cục bộ.

## 4. Kết luận

Các lượt chạy hoàn tất ở tải thấp cho thấy endpoint tìm phòng phản hồi nhanh trong môi trường cục bộ:

- Load 1 VU: p95 = 3,17–5,26 ms trong các lượt hoàn tất, không có HTTP lỗi hoặc phản hồi 429.
- Stress 1 VU: p95 từ 2,73 đến 4,02 ms, không có HTTP lỗi hoặc phản hồi 429.
- Spike 1 VU: p95 từ 2,19 đến 4,38 ms, không có HTTP lỗi hoặc phản hồi 429.
- Smoke 1 VU: cả năm lượt đều hoàn thành, p95 khoảng 1,81–2,48 ms; mỗi lượt có 3/3 hoặc 4/4 kiểm tra thành công.

Các lượt chạy ở 2 VU bị watchdog dừng khi CPU chạm ngưỡng 80%, nên chưa có đủ dữ liệu để kết luận về sức chịu tải ở mức tải này. Kết quả chỉ phản ánh máy cục bộ và không đại diện cho môi trường triển khai thật. Trước mỗi lượt chạy, cần khởi động backend cổng 3001 và chờ máy có tải CPU/RAM nền thấp hơn 80%.
