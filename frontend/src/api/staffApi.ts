import { request } from './httpClient';
import type { AuditEntry, Booking, CounterBookingInput, HousekeepingStatus, InventoryRoom, StaffAccount, StayAction } from '../types/domain';

function post(path: string, body: unknown = {}) {
  return request<{ data: Booking }>(path, { method: 'POST', body: JSON.stringify(body) });
}

export const staffApi = {
  bookings: (focus?: string) => request<{ data: Booking[] }>(focus ? `/staff/bookings?focus=${encodeURIComponent(focus)}` : '/staff/bookings'),
  rooms: () => request<{ data: InventoryRoom[] }>('/staff/rooms'),
  accounts: () => request<{ data: StaffAccount[] }>('/staff/accounts'),
  audit: () => request<{ data: AuditEntry[] }>('/staff/audit-logs'),
  update: (id: string, action: StayAction, input: unknown) => post(`/staff/bookings/${id}/${action}`, input),
  rejectOnline: (id: string, reason: string) => post(`/staff/bookings/${id}/reject-online`, { reason }),
  updateRoom: (roomId: string, changes: { housekeeping?: HousekeepingStatus; maintenance?: boolean }) => request(`/staff/rooms/${roomId}`, {
    method: 'PATCH', body: JSON.stringify(changes),
  }),
  inspect: (id: string, assignmentId: string) => post(`/staff/bookings/${id}/inspection`, { assignmentId }),
  resolveService: (id: string, requestId: string, status: 'ACCEPTED' | 'DECLINED') => post(`/staff/bookings/${id}/services/${requestId}/resolve`, { status }),
  voidService: (id: string, chargeId: string) => post(`/staff/bookings/${id}/services/${chargeId}/void`),
  holdAtCounter: (input: CounterBookingInput) => post('/staff/bookings/counter-holds', input),
  confirmCounter: (id: string, amount: number) => post(`/staff/bookings/${id}/counter-payment-confirmation`, { amount }),
};
