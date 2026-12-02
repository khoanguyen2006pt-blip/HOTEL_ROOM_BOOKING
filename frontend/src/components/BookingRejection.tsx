import type { Booking } from '../types/domain';

const money = new Intl.NumberFormat('vi-VN');
const processedTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export function BookingRejection({ rejection }: { rejection: NonNullable<Booking['rejection']> }) {
  return <div className="hold-expired">
    <strong>Lễ tân đã từ chối đơn</strong>
    <p>Lý do: {rejection.reason}</p>
    <p>Đã ghi nhận hoàn tiền thử {money.format(rejection.refundedAmount)} ₫ lúc {processedTime.format(new Date(rejection.processedAt))}.</p>
    <p>Mã hoàn tiền thử: <code>{rejection.refundReference}</code></p>
  </div>;
}
