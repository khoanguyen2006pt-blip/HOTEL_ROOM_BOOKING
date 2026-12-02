import { useId } from 'react';
import type { SearchCriteria } from '../types/domain';
import { Icon } from './Icon';
import { hotelToday } from '../services/stayDates';

type SearchBarProps = {
  value: SearchCriteria;
  onChange: (next: SearchCriteria) => void;
  onSearch: () => void;
};

export function SearchBar({ value, onChange, onSearch }: SearchBarProps) {
  const formId = useId();
  const datesOutOfOrder = Boolean(value.checkIn && value.checkOut && value.checkOut <= value.checkIn);
  const update = <Key extends keyof SearchCriteria,>(key: Key, next: SearchCriteria[Key]) => {
    onChange({ ...value, [key]: next });
  };

  return (
    <form className="search-panel" aria-label="Tìm phòng" onSubmit={event => { event.preventDefault(); if (!datesOutOfOrder) onSearch(); }}>
      <div className="search-item">
        <label className="search-label" htmlFor={`${formId}-arrival`}><Icon name="calendar" size={16} /> Nhận phòng</label>
        <input id={`${formId}-arrival`} type="date" min={hotelToday()} value={value.checkIn} onChange={event => update('checkIn', event.target.value)} aria-describedby={`${formId}-arrival-time`} required />
        <small id={`${formId}-arrival-time`}>Từ 14:00</small>
      </div>
      <div className="search-item">
        <label className="search-label" htmlFor={`${formId}-departure`}><Icon name="calendar" size={16} /> Trả phòng</label>
        <input
          id={`${formId}-departure`}
          type="date"
          min={value.checkIn || undefined}
          value={value.checkOut}
          onChange={event => update('checkOut', event.target.value)}
          aria-invalid={datesOutOfOrder}
          aria-describedby={datesOutOfOrder ? `${formId}-departure-time ${formId}-date-error` : `${formId}-departure-time`}
          required
        />
        <small id={`${formId}-departure-time`}>Trước 12:00</small>
      </div>
      <div className="search-item">
        <label className="search-label" htmlFor={`${formId}-guests`}><Icon name="users" size={16} /> Khách mỗi phòng</label>
        <select id={`${formId}-guests`} value={value.guests} onChange={event => update('guests', Number(event.target.value))}>
          {[1, 2, 3, 4, 5, 6].map(count => <option key={count} value={count}>{count} khách</option>)}
        </select>
      </div>
      <div className="search-item">
        <label className="search-label" htmlFor={`${formId}-quantity`}><Icon name="bed" size={16} /> Số phòng cần tìm</label>
        <select id={`${formId}-quantity`} value={value.rooms} onChange={event => update('rooms', Number(event.target.value))}>
          {[1, 2, 3, 4].map(count => <option key={count} value={count}>{count} phòng</option>)}
        </select>
      </div>
      <button className="search-submit" type="submit" disabled={datesOutOfOrder}><Icon name="search" size={18} /> Tìm phòng</button>
      {datesOutOfOrder && <p id={`${formId}-date-error`} className="search-date-error" role="alert">Ngày trả phòng phải sau ngày nhận phòng.</p>}
    </form>
  );
}
