import { request } from './httpClient';
import type { Booking, BookingContact, CatalogService, CreateBookingInput, Room, SearchCriteria } from '../types/domain';

export const bookingApi = {
  searchRooms(criteria: SearchCriteria, includeUnavailable = false) {
    const query = new URLSearchParams({ checkIn: criteria.checkIn, checkOut: criteria.checkOut, guests: String(criteria.guests), count: String(criteria.rooms), type: criteria.type });
    if (includeUnavailable) query.set('includeUnavailable', 'true');
    return request<{ data: { rooms: Room[] } }>(`/rooms/availability?${query}`);
  },
  createBooking(input: CreateBookingInput) {
    return request<{ data: Booking }>('/bookings/holds', { method: 'POST', body: JSON.stringify(input) });
  },
  myBookings() { return request<{ data: Booking[] }>('/bookings/mine'); },
  serviceCatalog() { return request<{ data: CatalogService[] }>('/services/catalog'); },
  requestService(id: string, assignmentId: string, serviceCode: string, requestId: string) {
    return request<{ data: Booking }>(`/bookings/${id}/services`, {
      method: 'POST', body: JSON.stringify({ assignmentId, serviceCode, requestId }),
    });
  },
  cancelService(id: string, requestId: string) {
    return request<{ data: Booking }>(`/bookings/${id}/services/${requestId}/cancel`, { method: 'POST', body: '{}' });
  },
  booking(id: string) { return request<{ data: Booking }>(`/bookings/${id}`); },
  updateGuestDetails(id: string, contact: BookingContact, guestNote: string) {
    return request<{ data: Booking }>(`/bookings/${id}/guest-details`, {
      method: 'PATCH', body: JSON.stringify({ contact, guestNote }),
    });
  },
  expireSandbox(id: string) { return request<{ data: Booking }>(`/bookings/${id}/sandbox-expiry`, { method: 'POST', body: '{}' }); },
  cancelBooking(id: string) { return request<{ data: Booking }>(`/bookings/${id}/cancel`, { method: 'POST', body: '{}' }); },
  startPayment(id: string) { return request<{ data: Booking }>(`/bookings/${id}/payment/start`, { method: 'POST', body: '{}' }); },
  confirmSandbox(id: string) { return request<{ data: Booking }>(`/bookings/${id}/payment/sandbox-confirmation`, { method: 'POST', body: '{}' }); },
  health() { return request<{ data: { status: 'ok'; sandboxPayments: boolean } }>('/health'); },
};
