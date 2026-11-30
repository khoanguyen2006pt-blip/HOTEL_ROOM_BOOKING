import { request } from './httpClient';
import type { Booking } from '../types/domain';
export const staffApi = {
  listBookings(){return request<{data:Booking[]}>('/staff/bookings')},
  updateBooking(id:string,action:string,payload:unknown={}){return request<{data:Booking}>(`/staff/bookings/${id}/${action}`,{method:'POST',body:JSON.stringify(payload)})},
  listRooms(){return request<{data:unknown[]}>('/staff/rooms')},
  updateRoom(id:string,payload:unknown){return request(`/staff/rooms/${id}`,{method:'PATCH',body:JSON.stringify(payload)})},
  listServices(){return request<{data:unknown[]}>('/staff/services')},
  listAudit(){return request<{data:unknown[]}>('/staff/audit-logs')},
  createCounterHold(input:unknown){return request<{data:Booking}>('/staff/bookings/counter-holds',{method:'POST',body:JSON.stringify(input)})},
  confirmCounterPayment(id:string,payload:unknown){return request<{data:Booking}>(`/staff/bookings/${id}/counter-payment-confirmation`,{method:'POST',body:JSON.stringify(payload)})},
};
