import { useEffect, useRef, useState } from 'react';
import { BookingRejection } from '../components/BookingRejection';
import { CounterBookingDialog } from '../components/CounterBookingDialog';
import { HotelMark } from '../components/HotelBrand';
import { Icon } from '../components/Icon';
import { useStaffWorkspace } from '../hooks/useStaffWorkspace';
import { bookingService } from '../services/bookingService';
import { staffService } from '../services/staffService';
import { roomAvailabilityLabels, type Booking, type BookingRoom, type BookingStatus, type HousekeepingStatus, type InventoryRoom, type Role, type StayAction } from '../types/domain';
import './StaffWorkspace.css';

const money = (amount: number) => new Intl.NumberFormat('vi-VN').format(amount) + ' ₫';
const when = (value: string) => new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const stayDate = (date: string) => date.split('-').reverse().join('/');
const statuses: Record<BookingStatus, string> = {
  PENDING_PAYMENT: 'Chờ thanh toán', PENDING_APPROVAL: 'Chờ lễ tân xác nhận', CONFIRMED: 'Đã xác nhận', IN_PROGRESS: 'Đang lưu trú',
  COMPLETED: 'Đã hoàn tất', CANCELLED: 'Đã hủy', REJECTED: 'Đã từ chối', NO_SHOW: 'Không đến', EXPIRED: 'Hết hạn',
};
const roomStates: Record<BookingRoom['status'], string> = {
  HELD: 'Đang giữ', CONFIRMED: 'Chờ nhận', CHECKED_IN: 'Đang sử dụng', RELEASED: 'Đã nhận lại phòng', CLOSED: 'Đã đóng',
};
const cleaning: Record<HousekeepingStatus, string> = { CLEAN: 'Đã dọn', CLEANING: 'Đang dọn', DIRTY: 'Cần dọn' };
const panelOptions = {
  overview: ['Tổng quan', 'chart'], bookings: ['Đặt phòng', 'calendar'],
  settlement: ['Quyết toán', 'receipt'], rooms: ['Quản lý phòng', 'bed'], services: ['Dịch vụ phát sinh', 'sparkle'],
  team: ['Tài khoản nhân viên', 'users'], audit: ['Nhật ký', 'eye'],
} as const;
type Panel = keyof typeof panelOptions;
type StaffRole = Exclude<Role, 'customer'>;
type Assignment = { booking: Booking; room: BookingRoom };
type ResolveService = (booking: Booking, requestId: string, status: 'ACCEPTED' | 'DECLINED') => void;
const assignments = (bookings: Booking[]): Assignment[] => bookings.flatMap(booking => booking.rooms.map(room => ({ booking, room })));
const at = (date: string, time: string) => Date.parse(`${date}T${time}:00+07:00`);

export function StaffConsole({ role, onToast, noticeBooking, sandboxPayments }: {
  role: StaffRole; onToast: (message: string) => void; noticeBooking: { id: string } | null; sandboxPayments: boolean;
}) {
  const workspace = useStaffWorkspace(role, noticeBooking?.id);
  const { bookings, rooms, accounts, audit, busy, error, run } = workspace;
  const [panel, setPanel] = useState<Panel>('overview');
  const heading = useRef<HTMLHeadingElement>(null);
  const [chosen, setChosen] = useState('');
  const [counterOpen, setCounterOpen] = useState(false);
  const [filter, setFilter] = useState<BookingStatus | 'all'>('all');
  const panels: Panel[] = ['overview', 'bookings', 'rooms', 'settlement', 'services', ...(role === 'manager' ? ['team', 'audit'] as const : [])];
  const visibleBookings = bookings.filter(booking => filter === 'all' || booking.status === filter);
  const awaitingInspection = assignments(bookings).filter(({ room }) => room.status === 'RELEASED' && !room.inspectionComplete);
  const active = bookings.find(booking => booking.id === chosen)
    ?? (chosen ? undefined : bookings.find(booking => booking.status === 'IN_PROGRESS') ?? bookings[0]);

  useEffect(() => {
    if (!noticeBooking) return;
    setChosen(noticeBooking.id);
    setPanel('settlement');
    const frame = requestAnimationFrame(() => heading.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [noticeBooking]);

  async function perform(operation: () => Promise<unknown>, message: string) {
    const result = await run(operation);
    if (result) onToast(message);
    return result;
  }

  function action(booking: Booking, name: StayAction, payload: unknown, message: string) {
    return perform(() => staffService.act(booking.id, name, payload), message);
  }

  const resolveService: ResolveService = (booking, requestId, status) => {
    void perform(() => staffService.resolveService(booking.id, requestId, status),
      status === 'ACCEPTED' ? 'Đã ghi dịch vụ vào bảng kê.' : 'Đã từ chối yêu cầu dịch vụ.');
  };

  function selectBooking(booking: Booking) {
    setChosen(booking.id);
    setPanel('settlement');
    requestAnimationFrame(() => heading.current?.focus());
  }

  function checkIn(booking: Booking, room: BookingRoom) {
    const early = Date.now() < at(booking.checkIn, '14:00');
    if (early && !window.confirm(`Cho phép nhận phòng ${room.roomCode} trước 14:00?`)) return;
    void action(booking, 'check-in', { assignmentId: room.id, allowEarly: early }, 'Đã bàn giao phòng cho khách.');
  }

  function counterPayment(booking: Booking) {
    const amount = window.prompt(`Nhập số tiền đã thực nhận cho ${booking.code} (VNĐ).`);
    if (amount === null || !/^\d+$/.test(amount.trim())) return;
    void perform(() => bookingService.confirmCounterPayment(booking.id, Number(amount)), 'Đã ghi nhận tiền tại quầy.');
  }

  return (
    <main className="staff-shell live-staff">
      <aside className="staff-sidebar">
        <div className="console-brand"><HotelMark /><span>AN HOTEL<small>VẬN HÀNH</small></span></div>
        <nav aria-label="Vận hành">{panels.map(key => <button key={key} className={key === panel ? 'active' : ''} onClick={() => setPanel(key)}>
          <Icon name={panelOptions[key][1]} size={17} /><span>{panelOptions[key][0]}</span>
        </button>)}</nav>
      </aside>
      <section className="staff-content">
        <div className="console-page-heading">
          <div><span className="eyebrow">AN HOTEL</span><h1 ref={heading} tabIndex={-1}>{panelOptions[panel][0]}</h1></div>
          <div className="heading-actions">
            <button className="outline-button" disabled={busy} onClick={() => void run()}><Icon name="refresh" size={16} /> Làm mới</button>
            {['overview', 'bookings'].includes(panel) &&
              <button className="button-primary compact" disabled={busy} onClick={() => setCounterOpen(true)}><Icon name="plus" size={16} /> Đặt tại quầy</button>}
          </div>
        </div>
        {busy && <p className="live-staff-message" role="status">Đang cập nhật dữ liệu...</p>}
        {error && <div className="inline-error" role="alert">{error}</div>}

        {panel === 'overview' && <>
          <div className="live-stat-grid">
            <div><strong>{bookings.filter(row => row.status === 'PENDING_PAYMENT').length}</strong><span>Đang giữ phòng</span></div>
            <div><strong>{bookings.filter(row => row.status === 'PENDING_APPROVAL').length}</strong><span>Chờ lễ tân xác nhận</span></div>
            <div><strong>{rooms.filter(room => room.occupancy === 'OCCUPIED').length} / {rooms.length}</strong><span>Phòng đang có khách</span></div>
          </div>
          <BookingTable bookings={bookings.slice(0, 10)} onSelect={selectBooking} />
        </>}
        {panel === 'bookings' && <>
          <label className="live-control">Trạng thái <select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
            <option value="all">Tất cả</option>{(Object.keys(statuses) as BookingStatus[]).map(key => <option key={key} value={key}>{statuses[key]}</option>)}
          </select></label>
          <BookingTable bookings={visibleBookings} onSelect={selectBooking} />
        </>}
        {panel === 'rooms' && <>
          <RoomInventory rooms={rooms} disabled={busy} onUpdate={(room, status) => void perform(
            () => staffService.updateRoom(room.id, { housekeeping: status }), `Đã cập nhật vệ sinh phòng ${room.code}.`,
          )} onMaintenance={(room, maintenance) => void perform(
            () => staffService.updateRoom(room.id, { maintenance }),
            maintenance ? `Đã đưa phòng ${room.code} vào bảo trì.` : `Đã kết thúc bảo trì phòng ${room.code}.`,
          )} />
          <section className="surface-card live-panel">
            <h2>Phòng chờ kiểm tra sau khi khách trả</h2>
            <div className="live-rows">{awaitingInspection.map(({ booking, room }) => <div className="live-assignment" key={room.id}>
                <div><b>{room.roomCode}</b><span>{booking.code} · {room.roomName}</span></div>
                <button className="outline-button" disabled={busy} onClick={() => void perform(
                  () => staffService.inspect(booking.id, room.id), `Đã hoàn tất kiểm tra phòng ${room.roomCode}.`,
                )}>Xác nhận kiểm tra</button>
              </div>)}</div>
            {!awaitingInspection.length && <p>Không có phòng chờ kiểm tra.</p>}
          </section>
        </>}
        {panel === 'settlement' && <>
          {bookings.length > 0 && <label className="live-control">Đặt phòng <select value={active?.id || ''} onChange={event => setChosen(event.target.value)}>
            {bookings.map(row => <option key={row.id} value={row.id}>{row.code} · {row.customer}</option>)}
          </select></label>}
          {active ? <Settlement key={active.id} booking={active} disabled={busy} canApprove={role === 'receptionist'}
            canReject={role === 'receptionist' && sandboxPayments}
            onReject={reason => void perform(() => staffService.rejectOnline(active.id, reason), 'Đã từ chối đơn và ghi nhận hoàn tiền thử.')}
            onMarkClean={room => void perform(() => staffService.updateRoom(room.roomId, { housekeeping: 'CLEAN' }), `Đã ghi nhận phòng ${room.roomCode} được dọn.`)}
            onCheckIn={room => checkIn(active, room)}
            onCounterPayment={() => counterPayment(active)}
            onResolveService={resolveService}
            onVoidService={chargeId => void perform(() => staffService.voidService(active.id, chargeId), 'Đã xóa dịch vụ khỏi bảng kê.')}
            onAction={(name, data, message) => void action(active, name, data, message)} /> :
            <section className="surface-card live-panel"><p>{busy ? 'Đang tải đơn đặt phòng…' : 'Chưa có đặt phòng được chọn.'}</p></section>}
        </>}
        {panel === 'services' && <ServiceQueue bookings={bookings} disabled={busy} onResolve={resolveService} onOpen={selectBooking} />}
        {panel === 'team' && <section className="surface-card live-panel"><h2>Tài khoản đã cấp</h2>
          <p>Tài khoản nhân viên được cấp bằng lệnh quản trị trên máy chủ.</p>
          <div className="live-rows">{accounts.map(account => <div className="live-assignment" key={account.id}>
            <div><b>{account.fullName}</b><span>{account.email}</span></div>
            <span>{({ receptionist: 'Lễ tân', manager: 'Quản lý', customer: 'Khách' })[account.role]}</span>
          </div>)}</div>
        </section>}
        {panel === 'audit' && <section className="surface-card live-panel"><h2>Hoạt động gần đây</h2>
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Thao tác</th><th>Mã bản ghi</th></tr></thead><tbody>
            {audit.map(entry => <tr key={entry.id}><td>{when(entry.createdAt)}</td><td>{entry.actor}</td>
              <td>{entry.reason ? 'Từ chối và hoàn tiền thử' : entry.action === 'stay.approve-online' ? 'Xác nhận đơn online' : entry.action}
                {entry.reason && <small>{entry.reason} · {money(entry.refundedAmount ?? 0)}</small>}
                {entry.refundReference && <small>{entry.refundReference}</small>}</td>
              <td>{entry.bookingCode ?? entry.recordId}</td></tr>)}
          </tbody></table></div>
        </section>}
      </section>
      {counterOpen && <CounterBookingDialog onClose={() => { setCounterOpen(false); void run(); }} onDone={message => { onToast(message); void run(); }} />}
    </main>
  );
}

function BookingTable({ bookings, onSelect }: { bookings: Booking[]; onSelect: (booking: Booking) => void }) {
  return <section className="surface-card live-panel">
    <div className="table-wrap"><table className="data-table">
      <thead><tr><th>Mã đặt</th><th>Khách</th><th>Nhận – Trả</th><th>Phòng</th><th>Trạng thái</th><th>Tiền phòng</th><th>Chi tiết</th></tr></thead>
      <tbody>{bookings.map(booking => <tr key={booking.id}>
        <td>{booking.code}</td>
        <td>{booking.customer}</td><td>{stayDate(booking.checkIn)}<small>đến {stayDate(booking.checkOut)}</small></td>
        <td>{booking.rooms.map(room => room.roomCode).join(', ')}</td><td>{statuses[booking.status]}</td><td>{money(booking.total)}</td>
        <td><button className="outline-button" aria-label={`Xem chi tiết ${booking.code}`} onClick={() => onSelect(booking)}>Xem chi tiết</button></td>
      </tr>)}</tbody>
    </table></div>
    {!bookings.length && <p>Chưa có đặt phòng trong danh sách này.</p>}
  </section>;
}

function RoomInventory({ rooms, disabled, onUpdate, onMaintenance }: {
  rooms: InventoryRoom[]; disabled: boolean;
  onUpdate: (room: InventoryRoom, status: HousekeepingStatus) => void;
  onMaintenance: (room: InventoryRoom, maintenance: boolean) => void;
}) {
  return <section className="surface-card live-panel">
    <h2>Phòng vật lý</h2>
    <div className="table-wrap"><table className="data-table">
      <thead><tr><th>Mã</th><th>Tên phòng</th><th>Đặt phòng hôm nay</th><th>Vệ sinh</th><th>Giá mỗi đêm</th><th>Bảo trì</th></tr></thead>
      <tbody>{rooms.map(room => <tr key={room.id}>
        <td>{room.code}</td>
        <td>{room.name}
          <details className="live-room-details">
            <summary aria-label={`Xem chi tiết phòng ${room.code}`}>Xem chi tiết</summary>
            <p>{room.size} m² · Tối đa {room.capacity} khách · {room.beds}</p>
            <p>{room.amenities.join(' · ')}</p>
          </details>
        </td>
        <td>{roomAvailabilityLabels[room.availability]}{room.occupancy === 'OCCUPIED' && <small>Đang có khách</small>}</td>
        <td><select aria-label={`Vệ sinh ${room.code}`} disabled={disabled || room.occupancy === 'OCCUPIED'} value={room.housekeeping}
          onChange={event => onUpdate(room, event.target.value as HousekeepingStatus)}>
          {(Object.keys(cleaning) as HousekeepingStatus[]).map(status => <option key={status} value={status}>{cleaning[status]}</option>)}
        </select></td>
        <td>{money(room.price)}</td>
        <td><button className="outline-button" disabled={disabled || room.occupancy === 'OCCUPIED'} onClick={() => onMaintenance(room, room.availability !== 'MAINTENANCE')}>
          {room.availability === 'MAINTENANCE' ? 'Kết thúc bảo trì' : 'Đưa vào bảo trì'}
        </button></td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}

function Settlement({ booking, disabled, canApprove, canReject, onReject, onAction, onCheckIn, onMarkClean, onCounterPayment, onResolveService, onVoidService }: {
  booking: Booking; disabled: boolean; canApprove: boolean; canReject: boolean; onReject: (reason: string) => void;
  onAction: (action: StayAction, input: unknown, message: string) => void;
  onCheckIn: (room: BookingRoom) => void; onMarkClean: (room: BookingRoom) => void; onCounterPayment: () => void;
  onResolveService: ResolveService;
  onVoidService: (chargeId: string) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [voidingService, setVoidingService] = useState<string>();
  const folio = booking.folio;
  const arrived = Date.now() >= at(booking.checkIn, '00:00');
  const timedOut = Date.now() >= Date.parse(booking.arrivalDeadline);
  const inProgress = booking.status === 'IN_PROGRESS';
  const pendingServices = booking.serviceRequests.some(request => request.status === 'PENDING');
  const canFinalize = inProgress && !pendingServices && booking.rooms.length > 0 && booking.rooms.every(room =>
    room.status === 'CLOSED' || (room.status === 'RELEASED' && room.inspectionComplete));
  return <>
    <section className="surface-card live-panel">
      <div className="live-title"><h2>{booking.code}</h2><span>{statuses[booking.status]} · {booking.channel === 'ONLINE' ? 'Trực tuyến' : 'Tại quầy'}</span></div>
      <dl className="live-booking-details">
        <div><dt>Khách đặt</dt><dd>{booking.customer}{booking.email && <small>{booking.email}</small>}
          {booking.phone && <small>{booking.phone}</small>}</dd></div>
        <div><dt>Ngày nhận phòng</dt><dd>{stayDate(booking.checkIn)}</dd></div>
        <div><dt>Ngày trả phòng</dt><dd>{stayDate(booking.checkOut)}</dd></div>
        <div><dt>{booking.status === 'PENDING_PAYMENT' ? 'Giữ phòng đến' : 'Hạn nhận phòng'}</dt>
          <dd>{when(booking.status === 'PENDING_PAYMENT' ? booking.holdUntil : booking.arrivalDeadline)}</dd></div>
      </dl>
      {booking.guestNote && <p className="live-guest-note"><b>Ghi chú của khách</b><br />{booking.guestNote}</p>}
      {booking.status === 'CONFIRMED' && !timedOut && <p>Khách chờ nhận phòng. Đơn sẽ chuyển sang Đang lưu trú sau khi bàn giao phòng.</p>}
      {booking.rejection && <BookingRejection rejection={booking.rejection} />}
      {booking.status === 'PENDING_APPROVAL' && <>
      <div className="live-action-group">
        <span>Đã thanh toán. Chờ lễ tân xác nhận trước khi giao phòng.</span>
        {canApprove && !rejecting && <button className="button-primary compact" disabled={disabled}
          onClick={() => onAction('approve-online', {}, 'Lễ tân đã xác nhận đặt phòng.')}>Xác nhận đơn online</button>}
        {canReject && !rejecting && <button className="outline-button" disabled={disabled} onClick={() => setRejecting(true)}>Từ chối đơn</button>}
      </div>
      {canReject && rejecting && <form className="reject-booking-form" onSubmit={event => {
        event.preventDefault();
        if (!disabled && reason.trim()) onReject(reason.trim());
      }}>
        <label>Lý do gửi cho khách <textarea value={reason} onChange={event => setReason(event.target.value)}
          required maxLength={300} rows={3} disabled={disabled} /></label>
        <p>Hệ thống sẽ hoàn toàn bộ {money(booking.folio?.paid ?? booking.total)} trong chế độ thử và mở lại phòng.</p>
        <div className="live-action-group">
          <button className="outline-button" type="button" disabled={disabled} onClick={() => setRejecting(false)}>Quay lại</button>
          <button className="button-primary compact" disabled={disabled || !reason.trim()}>Từ chối và hoàn tiền thử</button>
        </div>
      </form>}
      </>}
      {booking.channel === 'COUNTER' && booking.status === 'PENDING_PAYMENT' && <button className="outline-button" disabled={disabled} onClick={onCounterPayment}>Ghi nhận tiền tại quầy</button>}
      {booking.status === 'CONFIRMED' && timedOut && <button className="outline-button" disabled={disabled}
        onClick={() => onAction('no-show', {}, 'Đã ghi nhận khách không đến.')}>Khách không đến</button>}
      <div className="live-rows">{booking.rooms.map(room => (
        <div className="live-assignment" key={room.id}>
          <div><b>{room.roomCode} · {room.roomName}</b><span>{roomStates[room.status]} · {cleaning[room.housekeeping]}{room.inspectionComplete ? ' · Đã kiểm tra' : ''}</span>
            {room.handoverConflict && <span className="live-warning">Bàn giao sát giờ đặt tiếp theo. Cần kiểm tra kế hoạch nhận phòng.</span>}</div>
          <div className="live-action-group">
            {room.status === 'CONFIRMED' && ['CONFIRMED', 'IN_PROGRESS'].includes(booking.status) && !timedOut &&
              <>
                {!arrived && <span>Chưa đến ngày nhận phòng</span>}
                {arrived && room.readiness === 'MAINTENANCE' && <span>Phòng đang bảo trì</span>}
                {arrived && room.readiness === 'OCCUPIED' && <span>Phòng vẫn đang có khách</span>}
                {arrived && room.readiness === 'NEEDS_CLEANING' && <>
                  <span>Chỉ đánh dấu sau khi phòng đã dọn.</span>
                  <button className="outline-button" disabled={disabled} onClick={() => onMarkClean(room)}>Đánh dấu đã dọn</button>
                </>}
                {arrived && room.preparationUntil && <span>Chờ chuẩn bị đến {when(room.preparationUntil)}. Sau đó bấm Làm mới.</span>}
                <button className="outline-button" disabled={disabled || !arrived || !room.ready} onClick={() => onCheckIn(room)}>Bàn giao phòng cho khách</button>
              </>}
            {room.status === 'CONFIRMED' && inProgress && timedOut && <button className="outline-button" disabled={disabled}
              onClick={() => onAction('close-unused', { assignmentId: room.id }, 'Đã đóng phòng chưa sử dụng.')}>Đóng phòng chưa dùng</button>}
            {room.status === 'CHECKED_IN' && <button className="outline-button" disabled={disabled}
              onClick={() => onAction('release', { assignmentId: room.id }, 'Đã nhận lại phòng. Lễ tân có thể kiểm tra và cập nhật vệ sinh.')}>Nhận lại phòng từ khách</button>}
          </div>
        </div>
      ))}</div>
    </section>
    {inProgress && !booking.invoiceFinalized && <ServiceQueue bookings={[booking]} disabled={disabled} onResolve={onResolveService} />}
    {folio && <section className="surface-card live-panel">
      <h2>Bảng kê và số dư</h2>
      <div className="live-rows">
        <div className="live-assignment"><span>Tiền phòng đã chốt</span><b>{money(folio.roomTotal)}</b></div>
        {folio.charges.map(charge => <div className="live-assignment" key={charge.id}>
          <span>{charge.name} · {charge.roomCode}</span>
          <div className="live-action-group"><b>{money(charge.amount)}</b>
            {charge.kind === 'SERVICE' && inProgress && !folio.invoice && (voidingService === charge.id ? <>
              <button className="outline-button" disabled={disabled} onClick={() => setVoidingService(undefined)}>Giữ lại</button>
              <button className="outline-button" disabled={disabled} onClick={() => onVoidService(charge.id)}>Xác nhận xóa</button>
            </> : <button className="outline-button" disabled={disabled} onClick={() => setVoidingService(charge.id)}>Xóa dịch vụ</button>)}
          </div>
        </div>)}
        <div className="live-assignment"><span>Tổng cộng</span><b>{money(folio.total)}</b></div>
        <div className="live-assignment"><span>Đã ghi nhận thanh toán</span><b>{money(folio.paid)}</b></div>
        <div className="live-assignment"><span>Số dư phải thu</span><b>{money(folio.balance)}</b></div>
      </div>
      {folio.invoice && <p>Hóa đơn nội bộ <b>{folio.invoice.number}</b> · {when(folio.invoice.finalizedAt)}</p>}
      {!folio.invoice && <p>Bàn giao hoặc đóng mọi phòng, sau đó xác nhận kiểm tra các phòng đã dùng trước khi chốt.</p>}
      {pendingServices && <p>Xử lý các yêu cầu dịch vụ đang chờ trước khi chốt hóa đơn.</p>}
      <div className="live-action-group">
        {!folio.invoice && <button className="outline-button" disabled={disabled || !canFinalize}
          onClick={() => onAction('finalize-invoice', {}, 'Đã chốt hóa đơn nội bộ.')}>Chốt hóa đơn</button>}
        {folio.invoice && inProgress && folio.balance > 0 && <button className="outline-button" disabled={disabled}
          onClick={() => { if (window.confirm(`Xác nhận đã nhận ${money(folio.balance)}?`)) onAction('collect-payment', { amount: folio.balance }, 'Đã ghi nhận thu số dư.'); }}>Ghi nhận thu số dư</button>}
        {inProgress && <button className="button-primary compact" disabled={disabled || !folio.invoice || folio.balance !== 0}
          onClick={() => onAction('complete-checkout', {}, 'Đã hoàn tất trả phòng.')}>Hoàn tất trả phòng</button>}
      </div>
    </section>}
  </>;
}

function ServiceQueue({ bookings, disabled, onResolve, onOpen }: {
  bookings: Booking[]; disabled: boolean; onResolve: ResolveService; onOpen?: (booking: Booking) => void;
}) {
  const pending = bookings.flatMap(booking => booking.serviceRequests.filter(request => request.status === 'PENDING')
    .map(request => ({ booking, request })));
  return <section className="surface-card live-panel">
    <h2>Yêu cầu dịch vụ chờ xử lý</h2>
    {!pending.length && <p>Chưa có yêu cầu dịch vụ từ khách.</p>}
    <div className="live-rows">{pending.map(({ booking, request }) => (
      <div className="live-assignment" key={request.id}>
        <div><b>{request.name} · {money(request.amount)}</b>
          <span>Phòng {request.roomCode} · {booking.code} · {when(request.createdAt)}</span></div>
        <div className="live-action-group">
          {onOpen && <button className="outline-button" onClick={() => onOpen(booking)}>Xem đơn</button>}
          <button className="outline-button" disabled={disabled} onClick={() => onResolve(booking, request.id, 'DECLINED')}>Từ chối dịch vụ</button>
          <button className="button-primary compact" disabled={disabled} onClick={() => onResolve(booking, request.id, 'ACCEPTED')}>Xác nhận dịch vụ</button>
        </div>
      </div>
    ))}</div>
  </section>;
}
