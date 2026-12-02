import { useCallback, useEffect, useState } from 'react';
import { bookingService } from '../services/bookingService';
import type { Booking, BookingStatus } from '../types/domain';
import type { SessionUser } from '../api/authApi';
import { BookingPayment } from './BookingPayment';
import { BookingRejection } from './BookingRejection';
import { Icon } from './Icon';
import { GuestServices } from './GuestServices';
import './MyBookingsDialog.css';

const money = (value: number) => new Intl.NumberFormat('vi-VN').format(value);
const statuses: Record<BookingStatus, string> = {
  PENDING_PAYMENT: 'Đang giữ phòng', PENDING_APPROVAL: 'Chờ lễ tân xác nhận', CONFIRMED: 'Đã xác nhận', IN_PROGRESS: 'Đang lưu trú',
  COMPLETED: 'Đã hoàn tất', CANCELLED: 'Đã hủy', REJECTED: 'Đã từ chối', NO_SHOW: 'Không đến', EXPIRED: 'Hết hạn',
};

type Props = {
  user: SessionUser; focusId?: string; resume?: boolean; onClose: () => void; onToast: (text: string) => void;
  onUpdateAvailability: () => void; sandboxPayments: boolean;
};

export function MyBookingsDialog({ user, focusId, resume, onClose, onToast, onUpdateAvailability, sandboxPayments }: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(resume ? focusId ?? null : null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const request = focusId ? bookingService.booking(focusId).then(booking => [booking]) : bookingService.myBookings();
    request.then(rows => {
      if (!active) return;
      setBookings(rows);
      if (resume && rows[0]?.status !== 'PENDING_PAYMENT') {
        setExpanded(null);
        onUpdateAvailability();
      }
    })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Không tải được đặt phòng.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, focusId, resume, onUpdateAvailability]);

  const change = useCallback((updated: Booking) => {
    setBookings(previous => previous.map(row => row.id === updated.id ? updated : row));
  }, []);

  const changePayment = useCallback((updated: Booking) => {
    change(updated);
    onUpdateAvailability();
  }, [change, onUpdateAvailability]);

  function findRooms() {
    onClose();
    document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
  }

  async function cancel(booking: Booking) {
    if (!window.confirm(`Hủy toàn bộ đơn ${booking.code}? Máy chủ sẽ kiểm tra lại điều kiện hủy.`)) return;
    setPending(booking.id);
    setError('');
    try {
      const updated = await bookingService.cancel(booking.id);
      changePayment(updated);
      setExpanded(null);
      onToast(`Đã hủy. Số tiền đủ điều kiện hoàn: ${money(updated.eligibleRefund ?? 0)} ₫.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể hủy đơn.');
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="my-bookings-dialog" role="dialog" aria-modal="true" aria-labelledby="myBookingsTitle">
        <div className="sheet-header">
          <div><h2 id="myBookingsTitle">Đặt phòng của tôi</h2><p>{user.fullName} · {user.email}</p></div>
          <button className="icon-only" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && <div className="loading-state"><span className="loader" />Đang tải đặt phòng...</div>}
        {!loading && !error && bookings.length === 0 && <p>Bạn chưa có đặt phòng.</p>}
        <div className="my-booking-list">{bookings.map(booking => (
          <article className="my-booking-card" key={booking.id}>
            <div className="my-booking-heading">
              <div><span className="eyebrow">{booking.code}</span><h3>{booking.roomNames.join(' + ')}</h3></div>
              <span className={`guest-status ${booking.status.toLowerCase()}`}>{statuses[booking.status]}</span>
            </div>
            <div className="my-booking-meta"><span><Icon name="calendar" size={15} />{booking.checkIn} — {booking.checkOut}</span><span>{booking.rooms.length} phòng</span></div>
            <div className="my-booking-total"><span>TIỀN PHÒNG</span><b>{money(booking.total)} ₫</b></div>
            {booking.guestNote && <p className="my-booking-note"><b>Ghi chú cho lễ tân</b><br />{booking.guestNote}</p>}
            {((booking.status === 'IN_PROGRESS' && !booking.invoiceFinalized && booking.rooms.some(room => room.status === 'CHECKED_IN'))
              || booking.serviceRequests.length > 0) && <GuestServices booking={booking} onChange={change} />}
            {booking.folio && booking.folio.charges.length > 0 && <details className="my-booking-charges">
              <summary>Dịch vụ và phụ phí</summary>
              <ul>{booking.folio.charges.map(charge => <li key={charge.id}>
                <span>{charge.name} · {charge.roomCode}</span><b>{money(charge.amount)} ₫</b>
              </li>)}</ul>
              <div className="my-booking-total"><span>Tổng cộng</span><b>{money(booking.folio.total)} ₫</b></div>
              <div className="my-booking-total"><span>Đã thanh toán</span><b>{money(booking.folio.paid)} ₫</b></div>
              <div className="my-booking-total"><span>Còn phải trả</span><b>{money(booking.folio.balance)} ₫</b></div>
            </details>}
            {booking.status === 'PENDING_APPROVAL' && <p>Đã thanh toán. Phòng của bạn đang được giữ trong lúc lễ tân kiểm tra đơn.</p>}
            {booking.status === 'CANCELLED' && <p>Đủ điều kiện hoàn: {money(booking.eligibleRefund ?? 0)} ₫.</p>}
            {booking.rejection && expanded !== booking.id && <BookingRejection rejection={booking.rejection} />}
            {booking.status === 'PENDING_PAYMENT' && expanded !== booking.id && <button className="cancel-booking" onClick={() => setExpanded(booking.id)}>Tiếp tục thanh toán</button>}
            {expanded === booking.id && <BookingPayment booking={booking} sandboxPayments={sandboxPayments} onChange={changePayment} onFindRooms={findRooms} />}
            {(booking.status === 'EXPIRED' || booking.status === 'REJECTED') && expanded !== booking.id &&
              <button className="cancel-booking" onClick={findRooms}>Tìm phòng để đặt lại</button>}
            {booking.canCancel && <button className="cancel-booking" disabled={pending !== null} onClick={() => void cancel(booking)}>Hủy đặt phòng</button>}
          </article>
        ))}</div>
        {bookings.some(booking => booking.status === 'CANCELLED') &&
          <p className="prototype-disclaimer">Hệ thống tính số tiền đủ điều kiện hoàn cho đơn khách tự hủy. Việc chuyển tiền do khách sạn xử lý riêng.</p>}
      </section>
    </div>
  );
}
