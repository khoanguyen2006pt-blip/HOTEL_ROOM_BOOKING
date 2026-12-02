import { useState, type FormEvent } from 'react';
import { useHoldCountdown } from '../hooks/useHoldCountdown';
import { useRoomSearch } from '../hooks/useRoomSearch';
import { initialCriteria, hotelToday } from '../services/stayDates';
import { bookingService } from '../services/bookingService';
import { Icon } from './Icon';
import type { Booking, SearchCriteria } from '../types/domain';

const money = (value: number) => new Intl.NumberFormat('vi-VN').format(value);

export function CounterBookingDialog({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }) {
  const [criteria, setCriteria] = useState(initialCriteria);
  const [selected, setSelected] = useState<string[]>([]);
  const [hold, setHold] = useState<Booking | null>(null);
  const [received, setReceived] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { rooms, loading, error: searchError, canSearch } = useRoomSearch(criteria);
  const seconds = useHoldCountdown(hold);
  const confirmed = hold?.status === 'CONFIRMED';
  const chosen = rooms.filter(room => selected.includes(room.id));
  const nights = Math.max(0, Math.round((Date.parse(criteria.checkOut) - Date.parse(criteria.checkIn)) / 86_400_000) || 0);
  const total = chosen.reduce((sum, room) => sum + room.price * nights, 0);

  function update<T extends keyof SearchCriteria>(key: T, value: SearchCriteria[T]) {
    setCriteria(previous => ({ ...previous, [key]: value }));
    setSelected([]);
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const booking = await bookingService.createCounterHold({
        ...criteria, rooms: chosen.length, roomIds: chosen.map(room => room.id),
        customerName: String(input.get('name')), email: String(input.get('email')), phone: String(input.get('phone')),
      });
      setHold(booking);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được giữ chỗ.');
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!hold) return;
    setBusy(true);
    setError('');
    try {
      const booking = await bookingService.confirmCounterPayment(hold.id, Number(received));
      setHold(booking);
      onDone(`Đã ghi nhận thanh toán tại quầy cho ${booking.code}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể xác nhận số tiền.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={event => { if (!busy && event.target === event.currentTarget) onClose(); }}>
      <aside className="booking-sheet counter-sheet" role="dialog" aria-modal="true" aria-labelledby="counter-title">
        <div className="sheet-header"><div><span className="eyebrow">LỄ TÂN</span><h2 id="counter-title">Đặt phòng tại quầy</h2></div>
          <button className="icon-only" disabled={busy} onClick={onClose} aria-label="Đóng"><Icon name="close" /></button></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!hold ? (
          <form className="counter-form" onSubmit={start}>
            <label>Họ và tên<input name="name" required maxLength={100} /></label>
            <div className="counter-two-cols">
              <label>Email<input name="email" type="email" required maxLength={254} /></label>
              <label>Số điện thoại<input name="phone" type="tel" required maxLength={30} /></label>
              <label>Nhận phòng<input type="date" min={hotelToday()} value={criteria.checkIn} onChange={event => update('checkIn', event.target.value)} required /></label>
              <label>Trả phòng<input type="date" min={criteria.checkIn} value={criteria.checkOut} onChange={event => update('checkOut', event.target.value)} required /></label>
            </div>
            <label>Khách mỗi phòng<select value={criteria.guests} onChange={event => update('guests', Number(event.target.value))}>
              {[1, 2, 3, 4, 5, 6].map(count => <option key={count} value={count}>{count} khách</option>)}
            </select></label>
            {searchError && <p className="form-error">{searchError}</p>}
            {loading && <p>Đang kiểm tra tồn phòng...</p>}
            {!loading && canSearch && !searchError && <div className="counter-room-options">
              <p>Chọn tối đa 4 phòng.</p>
              {rooms.map(room => <button type="button" key={room.id} aria-pressed={selected.includes(room.id)}
                disabled={selected.length === 4 && !selected.includes(room.id)}
                className={selected.includes(room.id) ? 'chosen' : ''}
                onClick={() => setSelected(previous => previous.includes(room.id) ? previous.filter(id => id !== room.id) : [...previous, room.id])}>
                <span><b>{room.code} · {room.name}</b><small>{money(room.price)} ₫ / đêm</small></span>
              </button>)}
              {!rooms.length && <p>Không có phòng phù hợp.</p>}
            </div>}
            <div className="price-summary counter-price"><div className="grand-total"><span>Tổng dự kiến</span><b>{money(total)} ₫</b></div></div>
            <button className="button-primary full-width" disabled={busy || loading || !canSearch || !chosen.length}>Giữ nhóm phòng trong 10 phút<Icon name="arrow" /></button>
          </form>
        ) : (
          <div className="counter-hold-step">
            <span className="eyebrow">{confirmed ? 'ĐÃ XÁC NHẬN' : 'CHỜ THANH TOÁN TẠI QUẦY'}</span><h3>{hold.code}</h3>
            <p>{hold.roomNames.join(' + ')} · {money(hold.total)} ₫</p>
            {!confirmed && <>
              <p>{seconds === null ? 'Đang cập nhật thời gian giữ chỗ…' : seconds ? `Còn ${seconds} giây giữ chỗ.` : 'Lượt giữ đã hết hạn.'}</p>
              <label>Số tiền thực nhận<input type="number" min={0} step={1} value={received} onChange={event => setReceived(event.target.value)} /></label>
              <button className="button-primary full-width" disabled={busy || !seconds || received === '' || Number(received) !== hold.total} onClick={() => void confirm()}>
                Xác nhận đã thu đủ tiền<Icon name="check" />
              </button>
            </>}
            {confirmed && <button className="button-primary full-width" onClick={onClose}>Hoàn tất<Icon name="check" /></button>}
          </div>
        )}
      </aside>
    </div>
  );
}
