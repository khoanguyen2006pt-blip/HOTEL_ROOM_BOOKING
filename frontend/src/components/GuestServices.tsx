import { useEffect, useRef, useState, type FormEvent } from 'react';
import { bookingService } from '../services/bookingService';
import type { Booking, CatalogService, ServiceRequest } from '../types/domain';

const format = new Intl.NumberFormat('vi-VN');
const statuses: Record<ServiceRequest['status'], string> = {
  PENDING: 'Chờ lễ tân xác nhận', ACCEPTED: 'Đã ghi vào bảng kê',
  DECLINED: 'Đã từ chối', CANCELLED: 'Bạn đã hủy', VOIDED: 'Đã xóa khỏi bảng kê',
};

export function GuestServices({ booking, onChange }: { booking: Booking; onChange: (booking: Booking) => void }) {
  const [catalog, setCatalog] = useState<CatalogService[]>([]);
  const [assignmentId, setAssignmentId] = useState('');
  const [serviceCode, setServiceCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [catalogError, setCatalogError] = useState(false);
  const [retry, setRetry] = useState(0);
  const saving = useRef(false);
  const attempt = useRef<{ draft: string; key: string }>(undefined);
  const rooms = booking.rooms.filter(room => room.status === 'CHECKED_IN');
  const room = rooms.find(item => item.id === assignmentId) ?? rooms[0];
  const service = catalog.find(item => item.code === serviceCode);
  const canRequest = booking.status === 'IN_PROGRESS' && !booking.invoiceFinalized && !!room;

  useEffect(() => {
    if (!canRequest) return;
    let active = true;
    setCatalogError(false);
    bookingService.serviceCatalog().then(items => { if (active) setCatalog(items); })
      .catch(() => { if (active) setCatalogError(true); });
    return () => { active = false; };
  }, [canRequest, retry]);

  async function update(action: () => Promise<Booking>) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      onChange(await action());
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không cập nhật được dịch vụ.');
      return false;
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRequest || !service || !room || saving.current) return;
    const draft = `${room.id}:${service.code}`;
    if (attempt.current?.draft !== draft) attempt.current = { draft, key: crypto.randomUUID() };
    const { key } = attempt.current;
    if (await update(() => bookingService.requestService(booking.id, room.id, service.code, key))) {
      attempt.current = undefined;
      setServiceCode('');
    }
  }

  return <section className="guest-services">
    <h4>Dịch vụ tại khách sạn</h4>
    {canRequest && <form onSubmit={submit}>
      <label>Phòng sử dụng dịch vụ
        <select value={room.id} disabled={busy} onChange={event => setAssignmentId(event.target.value)}>
          {rooms.map(item => <option key={item.id} value={item.id}>{item.roomCode} · {item.roomName}</option>)}
        </select>
      </label>
      <label>Chọn dịch vụ
        <select value={serviceCode} disabled={busy || !catalog.length} onChange={event => setServiceCode(event.target.value)} required>
          <option value="">Chọn một dịch vụ</option>
          {catalog.map(item => <option value={item.code} key={item.code}>{item.name}</option>)}
        </select>
      </label>
      {catalogError && <p role="alert">Chưa tải được danh mục. <button type="button" className="cancel-booking" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p>}
      {service && <p aria-live="polite">Giá dịch vụ <strong>{format.format(service.amount)} ₫</strong></p>}
      <button className="button-primary compact" disabled={busy || !service}>Gửi yêu cầu cho lễ tân</button>
    </form>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {booking.serviceRequests.length > 0 && <ul>{booking.serviceRequests.map(request => (
      <li key={request.id}>
        <div><strong>{request.name}</strong><small>{request.roomCode} · {statuses[request.status]}</small></div>
        <div><b>{format.format(request.amount)} ₫</b>
          {request.status === 'PENDING' && <button className="cancel-booking" disabled={busy}
            onClick={() => void update(() => bookingService.cancelService(booking.id, request.id))}>Hủy yêu cầu</button>}</div>
      </li>
    ))}</ul>}
    {booking.serviceRequests.some(request => request.status === 'PENDING') && <button className="cancel-booking" disabled={busy}
      onClick={() => void update(() => bookingService.booking(booking.id))}>Cập nhật trạng thái dịch vụ</button>}
  </section>;
}
