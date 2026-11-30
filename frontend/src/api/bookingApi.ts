import { request } from './httpClient';
import type { Booking, CreateBookingInput, Room, SearchCriteria } from '../types/domain';

export const bookingApi = {
  searchRooms(criteria: SearchCriteria) {
    const query = new URLSearchParams({ checkIn: criteria.checkIn, checkOut: criteria.checkOut, guests: String(criteria.guests), count: String(criteria.rooms), type: criteria.type });
    return request<{ data: { rooms: Room[] } }>(`/rooms/availability?${query}`);
  },
  createBooking(input: CreateBookingInput) {
    return request<{ data: Booking }>('/bookings/holds', { method: 'POST', body: JSON.stringify(input) });
  },
  myBookings() { return request<{ data: Booking[] }>('/bookings/mine'); },
  cancelBooking(id: string) { return request<{ data: Booking }>(`/bookings/${id}/cancel`, { method: 'POST' }); },
};
