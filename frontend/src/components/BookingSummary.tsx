import type { Room, SearchCriteria } from '../types/domain';
import { Icon } from './Icon';
import './BookingSummary.css';

const currency = new Intl.NumberFormat('vi-VN');
const money = (amount: number) => `${currency.format(amount)} ₫`;
const dateLabel = (value: string) => value ? value.split('-').reverse().join('/') : 'Chưa chọn';
export const stayNights = (criteria: SearchCriteria) =>
  Math.max(0, Math.round((Date.parse(criteria.checkOut) - Date.parse(criteria.checkIn)) / 86_400_000) || 0);

export function BookingSummary({ criteria, rooms, total, variant = 'catalog', onRemove, onContinue, canContinue = true }: {
  criteria: SearchCriteria; rooms: Room[]; total?: number;
  variant?: 'catalog' | 'review' | 'checkout';
  onRemove?: (id: string) => void; onContinue?: () => void; canContinue?: boolean;
}) {
  const nights = stayNights(criteria);
  const guestCount = criteria.guests * rooms.length;
  const nightlyTotal = rooms.reduce((sum, room) => sum + room.price, 0);
  const amount = total ?? nightlyTotal * nights;
  const byModelAndRate = new Map<string, Room[]>();
  for (const room of rooms) {
    const key = `${room.modelId}:${room.price}`;
    const group = byModelAndRate.get(key);
    if (group) group.push(room);
    else byModelAndRate.set(key, [room]);
  }
  const countLine = `${nights} đêm · ${rooms.length} phòng · ${guestCount} khách`;
  const showRoomPreviews = variant === 'checkout' && rooms.length > 0;
  const multipleRates = byModelAndRate.size > 1;
  const amountLabel = variant !== 'catalog' || total !== undefined ? 'Tổng tiền phòng' : rooms.length ? `Tổng cho ${rooms.length} phòng` : 'Tổng dự kiến';
  return <aside className={`an-booking-summary${variant !== 'catalog' ? ' an-booking-summary--expanded' : ''}`} aria-label="Tóm tắt đặt phòng">
    <h2>Tóm tắt đặt phòng</h2>
    {showRoomPreviews && <ul className="an-summary-room-previews">
      {[...byModelAndRate].map(([key, group]) => {
        const room = group[0];
        return <li key={key}>
          <img src={room.image} alt="" />
          <div><strong>{room.name}</strong>
            <span>{multipleRates ? `${group.length} phòng · ${money(room.price * nights * group.length)}` : countLine}</span>
          </div>
        </li>;
      })}
    </ul>}
    <dl className="an-summary-dates">
      <div><dt>Nhận phòng</dt><dd>{dateLabel(criteria.checkIn)} <small>từ 14:00</small></dd></div>
      <div><dt>Trả phòng</dt><dd>{dateLabel(criteria.checkOut)} <small>trước 12:00</small></dd></div>
    </dl>
    {(!showRoomPreviews || multipleRates) && <p className="an-summary-count">{countLine}</p>}
    {rooms.length === 0 && <p className="an-summary-empty">Chọn phòng để xem giá cho kỳ lưu trú.</p>}
    {rooms.length > 0 && !showRoomPreviews && <ul>
      {[...byModelAndRate].map(([key, group]) => {
        const room = group[group.length - 1];
        const rate = `${money(room.price)} × ${nights} đêm${group.length > 1 ? ` × ${group.length} phòng` : ''}`;
        const subtotal = money(room.price * nights * group.length);
        return <li key={key}>
          <div>
            {(variant === 'catalog' || multipleRates) && <strong>{room.name}{group.length > 1 && ` × ${group.length}`}</strong>}
            <span>{rate}{variant === 'catalog' && ` = ${subtotal}`}</span>
          </div>
          {variant === 'review' && multipleRates && <strong>{subtotal}</strong>}
          {onRemove && <button type="button" className="an-summary-remove" aria-label={`Bỏ một phòng ${room.name}`} onClick={() => onRemove(room.id)}>
            <Icon name="close" size={16} />
          </button>}
        </li>;
      })}
    </ul>}
    <div className="an-summary-total"><span>{amountLabel}</span><strong>{money(amount)}</strong></div>
    {onContinue && <button className="an-summary-continue" type="button" disabled={!canContinue || !rooms.length || !nights} onClick={onContinue}>
      Đặt phòng
    </button>}
  </aside>;
}
