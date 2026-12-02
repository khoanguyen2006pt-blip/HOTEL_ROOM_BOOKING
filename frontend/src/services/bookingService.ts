import { bookingApi } from '../api/bookingApi';
import { staffApi } from '../api/staffApi';
import type { Booking, BookingContact, CounterBookingInput, CreateBookingInput, SearchCriteria } from '../types/domain';

const received = (booking: Booking): Booking => ({ ...booking, receivedAt: performance.now() });

export const bookingService = {
  async searchRooms(criteria: SearchCriteria, includeUnavailable = false) { return (await bookingApi.searchRooms(criteria, includeUnavailable)).data.rooms; },
  async createHold(input: CreateBookingInput) { return received((await bookingApi.createBooking(input)).data); },
  async updateGuestDetails(id: string, contact: BookingContact, guestNote: string) {
    return received((await bookingApi.updateGuestDetails(id, contact, guestNote)).data);
  },
  async startPayment(id: string) { return received((await bookingApi.startPayment(id)).data); },
  async completeSandbox(id: string) { return received((await bookingApi.confirmSandbox(id)).data); },
  async createCounterHold(input: CounterBookingInput) { return received((await staffApi.holdAtCounter(input)).data); },
  async confirmCounterPayment(id: string, amount: number) { return received((await staffApi.confirmCounter(id, amount)).data); },
  async myBookings() { return (await bookingApi.myBookings()).data.map(received); },
  async serviceCatalog() { return (await bookingApi.serviceCatalog()).data; },
  async requestService(id: string, assignmentId: string, code: string, key: string) {
    return received((await bookingApi.requestService(id, assignmentId, code, key)).data);
  },
  async cancelService(id: string, requestId: string) { return received((await bookingApi.cancelService(id, requestId)).data); },
  async booking(id: string) { return received((await bookingApi.booking(id)).data); },
  async expireSandbox(id: string) { return received((await bookingApi.expireSandbox(id)).data); },
  async cancel(id: string) { return received((await bookingApi.cancelBooking(id)).data); },
  async health() { return (await bookingApi.health()).data; },
};
