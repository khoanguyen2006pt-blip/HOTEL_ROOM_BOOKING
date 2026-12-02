import { useId, useRef } from 'react';
import { useBookingNotices } from '../hooks/useBookingNotices';
import type { BookingNotice } from '../types/domain';
import { Icon } from './Icon';
import './BookingNotifications.css';

const titles: Record<BookingNotice['kind'], string> = {
  BOOKING_REVIEW: 'Đơn đã thanh toán, cần xác nhận',
  BOOKING_APPROVED: 'Lễ tân đã xác nhận đơn',
  BOOKING_REJECTED: 'Lễ tân từ chối đơn, đã hoàn tiền thử',
  SERVICE_REQUEST: 'Khách gửi yêu cầu dịch vụ',
};
const noticeTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export function BookingNotifications({ onSelect }: { onSelect: (notice: BookingNotice) => void }) {
  const { inbox, error, refresh, markRead } = useBookingNotices();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const unread = inbox?.unread ?? 0;
  const label = unread ? `Thông báo (${unread} cần xem)` : 'Thông báo';

  function select(notice: BookingNotice) {
    if (notice.kind !== 'BOOKING_REVIEW' && notice.kind !== 'SERVICE_REQUEST' && !notice.read) void markRead(notice.id);
    dialog.current?.close();
    onSelect(notice);
  }

  return <>
    <button className="role-switch notice-trigger" aria-label={label} title={label} aria-haspopup="dialog" onClick={() => {
      dialog.current?.showModal();
      void refresh();
    }}>
      <Icon name="bell" size={17} />
      {unread > 0 && <b aria-hidden="true">{unread > 99 ? '99+' : unread}</b>}
    </button>
    <dialog className="booking-notices" ref={dialog} aria-labelledby={title} onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      <div className="booking-notices-content">
        <div className="booking-notices-heading">
          <h2 id={title}>Thông báo</h2>
          <button className="icon-only" aria-label="Đóng thông báo" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </div>
        {error && <p role="status">{error} <button className="notice-retry" onClick={() => void refresh()}>Thử lại</button></p>}
        {!error && !inbox && <p role="status">Đang tải thông báo…</p>}
        {inbox?.items.length === 0 && !error && <p>Chưa có thông báo.</p>}
        {!!inbox?.items.length && <ul>{inbox.items.map(notice => (
          <li key={notice.id}>
            <button className={notice.read ? 'notice-row' : 'notice-row unread'} onClick={() => select(notice)}>
              <span><strong>{titles[notice.kind]}</strong>
                <span>{notice.serviceName && `${notice.serviceName} · `}{notice.bookingCode} · {noticeTime.format(new Date(notice.createdAt))}</span></span>
              <Icon name="arrow" size={16} />
            </button>
          </li>
        ))}</ul>}
      </div>
    </dialog>
  </>;
}
