import { useEffect, useState, type ReactNode } from 'react';
import { useHoldCountdown } from '../hooks/useHoldCountdown';
import { bookingService } from '../services/bookingService';
import type { Booking } from '../types/domain';
import { Icon } from './Icon';
import { BookingRejection } from './BookingRejection';
import './BookingPayment.css';

type Props = {
  booking: Booking; sandboxPayments: boolean; onChange: (booking: Booking) => void; onFindRooms: () => void;
  onBackToContact?: () => void; onDone?: () => void;
  renderCheckout?: (content: ReactNode, actions: ReactNode) => ReactNode;
};

export function BookingPayment({ booking, sandboxPayments, onChange, onFindRooms, onBackToContact, onDone, renderCheckout }: Props) {
  const seconds = useHoldCountdown(booking);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusAttempt, setStatusAttempt] = useState(0);
  const pending = booking.status === 'PENDING_PAYMENT';
  const pendingApproval = booking.status === 'PENDING_APPROVAL';
  const processing = booking.paymentStatus === 'PROCESSING';
  const confirmed = booking.status === 'CONFIRMED';
  const deadlineReached = pending && seconds === 0;
  const liveHold = pending && !deadlineReached;
  const checkout = Boolean(renderCheckout);

  useEffect(() => {
    if (!deadlineReached || busy) return;
    let active = true;
    setStatusError('');
    bookingService.booking(booking.id).then(updated => {
      if (active) onChange(updated);
    }).catch(() => {
      if (active) setStatusError('Chưa kiểm tra được trạng thái giữ phòng.');
    });
    return () => { active = false; };
  }, [booking.id, busy, deadlineReached, onChange, statusAttempt]);

  async function update(action: () => Promise<Booking>) {
    setBusy(true);
    setError('');
    try {
      onChange(await action());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể cập nhật lượt giữ phòng.');
    } finally {
      setBusy(false);
    }
  }

  const timer = liveHold && <div className="hold-timer"><Icon name="clock" size={17} />
    <span>{processing ? 'Giao dịch thử đang xử lý' : 'Còn thời gian giữ'}</span>
    <b>{seconds === null ? '—' : `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`}</b>
  </div>;
  const primaryClass = checkout ? 'button-primary' : 'button-primary full-width';
  const paymentAction = liveHold && sandboxPayments && <button type="button" className={primaryClass} disabled={busy || seconds === null}
    onClick={() => void update(() => processing ? bookingService.completeSandbox(booking.id) : bookingService.startPayment(booking.id))}>
    {busy ? 'Đang xử lý...' : processing ? 'Xác nhận giao dịch thử' : 'Bắt đầu thanh toán thử'} <Icon name="arrow" />
  </button>;
  const findRoomsAction = (booking.rejection || booking.status === 'EXPIRED') && <button type="button" className={primaryClass} onClick={onFindRooms}>
    Tìm phòng để đặt lại <Icon name="arrow" />
  </button>;
  const backAction = liveHold && onBackToContact && !booking.paymentStatus && <button type="button" className="an-checkout-back"
    disabled={busy || seconds === null} onClick={onBackToContact}>
    <Icon name="arrow" size={17} /> Quay lại thông tin khách
  </button>;
  const doneAction = onDone && (pendingApproval || confirmed) && <button type="button" className="button-primary" onClick={onDone}>
    <Icon name="check" size={17} /> Xong
  </button>;

  const content = (
    <div className={`booking-result${checkout ? ' booking-result--checkout' : ''}`}>
      {checkout ? <div className="checkout-payment-reference">
        <div><p className="eyebrow">Mã đặt phòng</p><h3>{booking.code}</h3></div>
        {timer}
      </div> : <>
        <div className={`result-emblem ${confirmed ? 'success' : ''}`}><Icon name={confirmed ? 'check' : 'clock'} size={23} /></div>
        <p className="eyebrow">MÃ ĐẶT PHÒNG</p><h3>{booking.code}</h3>
      </>}
      {confirmed && <p>Đặt phòng đã xác nhận.</p>}
      {booking.rejection && <BookingRejection rejection={booking.rejection} />}
      {pendingApproval && <div className="hold-timer" role="status">
        <Icon name="clock" size={17} />
        <div><strong>Đã thanh toán · Chờ lễ tân xác nhận</strong>
          <p>Kết quả sẽ xuất hiện trong Thông báo và Đặt phòng của tôi.</p></div>
      </div>}
      {booking.status === 'EXPIRED' && <div className="hold-expired" role="status">
          <strong>Đã hết thời gian giữ phòng</strong>
          <p>Phòng đã được mở lại cho khách khác. Hãy tìm phòng còn trống và tạo đơn mới để tiếp tục.</p>
      </div>}
      {!checkout && findRoomsAction}
      {deadlineReached && <div className="hold-expired">
        <p role="status">{statusError || 'Đang kiểm tra trạng thái giữ phòng…'}</p>
        {statusError && <button className="hold-demo-button" onClick={() => setStatusAttempt(value => value + 1)}>Kiểm tra lại</button>}
      </div>}
      {liveHold && <>
        {!checkout && timer}
        {(sandboxPayments || !checkout) && <div className="payment-demo-box">
          <div className="payment-demo-brand">AN <span>PAY</span></div>
          {checkout && <span>Thanh toán thử</span>}
          <strong>{new Intl.NumberFormat('vi-VN').format(booking.total)} ₫</strong>
        </div>}
        {!checkout && paymentAction}
        {!sandboxPayments && <p>Chưa cấu hình nhà cung cấp thanh toán trực tuyến.</p>}
        {sandboxPayments && <div className="booking-payment-note">
          <p className="prototype-disclaimer">{checkout ? 'Không phát sinh giao dịch tiền thật.' : 'Thanh toán thử trên máy chủ. Không phát sinh giao dịch tiền thật.'}</p>
          <div className="booking-hold-actions">
            <button type="button" className="hold-demo-button" disabled={busy || seconds === null}
            onClick={() => void update(() => bookingService.expireSandbox(booking.id))}>
              <Icon name="clock" size={16} /> Mô phỏng hết hạn
            </button>
          </div>
        </div>}
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
  return renderCheckout ? renderCheckout(content,
    (backAction || paymentAction || findRoomsAction || doneAction) ? <>{backAction}{paymentAction || findRoomsAction || doneAction}</> : null
  ) : content;
}
