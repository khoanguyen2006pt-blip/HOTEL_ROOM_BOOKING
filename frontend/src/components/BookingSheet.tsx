import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { SessionUser } from '../api/authApi';
import { HttpError } from '../api/httpClient';
import { bookingService } from '../services/bookingService';
import type { Booking, BookingContact, Room, SearchCriteria } from '../types/domain';
import { BookingPayment } from './BookingPayment';
import { BookingSummary } from './BookingSummary';
import { Icon } from './Icon';
import './BookingSheet.css';

const steps = ['Xem lại phòng', 'Thông tin khách', 'Thanh toán'];

type Props = {
  user: SessionUser;
  rooms: Room[];
  criteria: SearchCriteria;
  onClose: (hasHold: boolean) => void;
  onFindRooms: () => void;
  onSuccess: (booking: Booking) => void;
  sandboxPayments: boolean;
};

export function BookingSheet({ user, rooms, criteria, onClose, onFindRooms, onSuccess, sandboxPayments }: Props) {
  const [{ step, previousStep }, setProgress] = useState({ step: 0, previousStep: 0 });
  const [booking, setBooking] = useState<Booking | null>(null);
  const [heldRooms, setHeldRooms] = useState<Room[]>([]);
  const [contact, setContact] = useState<BookingContact>({ fullName: user.fullName, email: user.email, phone: user.phone });
  const [guestNote, setGuestNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsSearch, setNeedsSearch] = useState(false);
  const frame = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const guestForm = useId();

  useEffect(() => {
    const dialog = frame.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function goToStep(next: number) {
    setProgress(current => ({ step: next, previousStep: current.step }));
    requestAnimationFrame(() => heading.current?.focus());
  }

  const changeBooking = useCallback((updated: Booking) => {
    setBooking(updated);
    if (updated.status === 'PENDING_APPROVAL') onSuccess(updated);
  }, [onSuccess]);

  async function saveGuestDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || rooms.length !== criteria.rooms) return;
    setBusy(true);
    setError('');
    try {
      const result = booking
        ? await bookingService.updateGuestDetails(booking.id, contact, guestNote)
        : await bookingService.createHold({ ...criteria, roomIds: rooms.map(room => room.id), contact, guestNote });
      if (!booking) setHeldRooms(rooms);
      setContact({ fullName: result.customer, email: result.email, phone: result.phone });
      setGuestNote(result.guestNote);
      changeBooking(result);
      goToStep(2);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu thông tin khách.');
      setNeedsSearch(!booking && cause instanceof HttpError && cause.status === 409);
    } finally {
      setBusy(false);
    }
  }

  async function discardGuestChanges() {
    if (!booking || busy) return;
    setBusy(true);
    setError('');
    try {
      const latest = await bookingService.booking(booking.id);
      setContact({ fullName: latest.customer, email: latest.email, phone: latest.phone });
      setGuestNote(latest.guestNote);
      changeBooking(latest);
      goToStep(2);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được trạng thái giữ phòng.');
    } finally {
      setBusy(false);
    }
  }

  function renderStep(content: ReactNode, actions: ReactNode) {
    return <>
      <div className="an-checkout-layout">
        <section className="an-checkout-panel" aria-labelledby="an-checkout-step-title">
          <h2 id="an-checkout-step-title" className={step === 0 ? 'an-checkout-review-title' : undefined} ref={heading} tabIndex={-1}>{steps[step]}</h2>
          {content}
        </section>
        <BookingSummary criteria={criteria} rooms={booking ? heldRooms : rooms} total={booking?.total} variant={step === 0 ? 'review' : 'checkout'} />
      </div>
      {actions && <footer className="an-checkout-footer">{actions}</footer>}
    </>;
  }

  return <dialog className="an-checkout" aria-label="Đặt phòng tại AN Hotel" ref={frame} onCancel={event => {
    event.preventDefault();
    if (!busy) onClose(Boolean(booking));
  }}>
    <div className="an-checkout-frame">
      <header className="an-checkout-header">
        <span>AN HOTEL</span>
        <button className="icon-only" disabled={busy} onClick={() => onClose(Boolean(booking))} aria-label="Đóng"><Icon name="close" /></button>
      </header>
      <ol className="an-checkout-steps" aria-label="Các bước đặt phòng">
        {steps.map((label, index) => {
          const complete = index < step;
          const motion = step > previousStep && index === previousStep ? 'forward'
            : step < previousStep && index === step ? 'back' : undefined;
          return <li key={label} aria-current={step === index ? 'step' : undefined} className={complete ? 'complete' : ''}>
            <div className="an-checkout-step">
              <span className="an-checkout-step-marker" aria-hidden="true">{complete ? <Icon name="check" size={15} /> : index + 1}</span>
              <span>{label}</span>
            </div>
            {index + 1 < steps.length && <span className="an-checkout-step-link" aria-hidden="true" data-motion={motion}>
              <Icon name="arrow" size={18} />
            </span>}
          </li>;
        })}
      </ol>
      {step === 0 && renderStep(
        <ul className="an-checkout-room-list">
          {rooms.map(room => <li key={room.id}>
            <img src={room.image} alt={`Không gian phòng ${room.name}`} />
            <h3>{room.name}</h3>
            <p>{room.code} · {room.size} m² · {room.beds}</p>
          </li>)}
        </ul>,
        <>
          <button type="button" className="an-checkout-back" onClick={() => onClose(false)}>
            <Icon name="arrow" size={17} /> Quay lại
          </button>
          {!sandboxPayments && <p role="status">Chưa thể đặt trực tuyến. Vui lòng liên hệ lễ tân.</p>}
          <button type="button" className="button-primary" disabled={!sandboxPayments || rooms.length !== criteria.rooms} onClick={() => goToStep(1)}>
            Tiếp tục <Icon name="arrow" size={19} />
          </button>
        </>,
      )}
      {step === 1 && renderStep(
        <form id={guestForm} className="an-contact-form" onSubmit={event => void saveGuestDetails(event)}>
          <label className="an-contact-wide">Họ và tên<input name="fullName" autoComplete="name" value={contact.fullName} disabled={busy} maxLength={100}
            required onChange={event => setContact({ ...contact, fullName: event.target.value })} /></label>
          <label>Email liên hệ<input name="email" type="email" autoComplete="email" value={contact.email} disabled={busy} maxLength={254}
            required onChange={event => setContact({ ...contact, email: event.target.value })} /></label>
          <label>Số điện thoại<input name="phone" type="tel" autoComplete="tel" value={contact.phone} disabled={busy} maxLength={30}
            required onChange={event => setContact({ ...contact, phone: event.target.value })} /></label>
          <label className="an-contact-wide">
            <span className="an-contact-note-label">Ghi chú cho lễ tân <small>Không bắt buộc</small></span>
            <textarea name="guestNote" value={guestNote} disabled={busy} rows={3}
              maxLength={500} onChange={event => setGuestNote(event.target.value)} />
          </label>
          <p className="an-contact-wide an-contact-hold"><Icon name="clock" size={17} />{booking
            ? 'Thời gian giữ phòng vẫn tiếp tục chạy khi bạn sửa thông tin.'
            : 'Giữ phòng 10 phút khi sang bước thanh toán.'}</p>
          {error && <p className="form-error an-contact-wide" role="alert">{error}</p>}
        </form>,
        <>
          <button type="button" className="an-checkout-back" disabled={busy}
            onClick={() => booking ? void discardGuestChanges() : goToStep(0)}>
            <Icon name="arrow" size={17} /> {booking ? 'Bỏ thay đổi' : 'Quay lại'}
          </button>
          {needsSearch ? <button type="button" className="button-primary" onClick={onFindRooms}>Cập nhật danh sách phòng</button> :
            <button type="submit" form={guestForm} className="button-primary" disabled={busy || rooms.length !== criteria.rooms}>
              {booking ? (busy ? 'Đang xử lý…' : 'Lưu và tiếp tục thanh toán') : (busy ? 'Đang giữ phòng…' : 'Xác nhận và giữ phòng')} <Icon name="arrow" size={17} />
            </button>}
        </>,
      )}
      {booking && step === 2 && <BookingPayment booking={booking} sandboxPayments={sandboxPayments} onChange={changeBooking} onFindRooms={onFindRooms}
        onBackToContact={() => goToStep(1)} onDone={() => onClose(true)} renderCheckout={renderStep} />}
    </div>
  </dialog>;
}
