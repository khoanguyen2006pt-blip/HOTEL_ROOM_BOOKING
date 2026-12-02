export type Role = 'customer' | 'receptionist' | 'manager';
export type RoomType = 'suite' | 'deluxe' | 'standard';
export type BookingStatus = 'PENDING_PAYMENT' | 'PENDING_APPROVAL' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'REJECTED' | 'NO_SHOW' | 'EXPIRED';
export type BookingRoomStatus = 'HELD' | 'CONFIRMED' | 'CHECKED_IN' | 'RELEASED' | 'CLOSED';
export type HousekeepingStatus = 'CLEAN' | 'DIRTY' | 'CLEANING';
export type RoomAvailability = 'AVAILABLE' | 'SOLD_OUT' | 'MAINTENANCE';
export const roomAvailabilityLabels: Record<RoomAvailability, string> = {
  AVAILABLE: 'Còn phòng', SOLD_OUT: 'Hết phòng', MAINTENANCE: 'Bảo trì',
};
export type Room = {
  id: string; modelId: string; code: string; name: string; type: RoomType; label: string; size: number;
  beds: string; capacity: number; price: number; badge: string; image: string;
  amenities: string[]; description: string; availability: RoomAvailability;
  temporaryHoldUntil?: string;
  ownHold?: { id: string; checkIn: string; checkOut: string };
};
export function roomAvailabilityText(room: Room) {
  if (room.ownHold) return 'Bạn đang giữ phòng';
  if (room.temporaryHoldUntil) return 'Đang được giữ';
  return roomAvailabilityLabels[room.availability];
}
export type SearchCriteria = { checkIn: string; checkOut: string; guests: number; rooms: number; type: 'all' | RoomType };
export type CatalogService = { code: string; name: string; amount: number };
export type ServiceRequest = {
  id: string; name: string; amount: number; roomCode: string; createdAt: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'VOIDED';
};
export type Booking = {
  id: string; code: string; customer: string; email: string; roomNames: string[];
  phone: string; guestNote: string;
  checkIn: string; checkOut: string; guests: number; total: number;
  status: BookingStatus; holdUntil: string; initialHoldUntil: string; serverTime: string;
  rooms: BookingRoom[]; channel: 'ONLINE' | 'COUNTER'; arrivalDeadline: string;
  paymentStatus: 'PROCESSING' | 'PAID' | 'EXPIRED' | 'REFUNDED' | null;
  serviceRequests: ServiceRequest[];
  rejection?: { reason: string; refundedAmount: number; refundReference: string; processedAt: string };
  canCancel: boolean; eligibleRefund: number | null; invoiceFinalized: boolean; folio?: Folio; receivedAt?: number;
};
export type BookingRoom = {
  id: string; roomId: string; roomName: string; roomCode: string; status: BookingRoomStatus;
  housekeeping: HousekeepingStatus; occupancy: 'VACANT' | 'OCCUPIED';
  readiness: 'READY' | 'MAINTENANCE' | 'OCCUPIED' | 'NEEDS_CLEANING' | 'PREPARING';
  preparationUntil: string | null;
  ready: boolean; assignedRoom: string; inspectionComplete: boolean; handoverConflict: boolean;
};
export type BookingContact = { fullName: string; email: string; phone: string };
export type CreateBookingInput = SearchCriteria & { roomIds: string[]; contact?: BookingContact; guestNote?: string };
export type CounterBookingInput = CreateBookingInput & { customerName: string; email: string; phone: string };
export type InventoryRoom = Room & { housekeeping: HousekeepingStatus; occupancy: 'VACANT' | 'OCCUPIED'; ready: boolean };
export type Folio = {
  roomTotal: number; total: number; paid: number; balance: number;
  invoice: { number: string; finalizedAt: string } | null;
  charges: { id: string; name: string; amount: number; kind: 'SERVICE' | 'LATE'; roomCode: string; assignmentId: string; createdAt: string }[];
};
export type AuditEntry = {
  id: number; actor: string; action: string; recordId: string; createdAt: string;
  bookingCode: string | null; reason: string | null; refundedAmount: number | null; refundReference: string | null;
};
export type BookingNotice = {
  id: string; kind: 'BOOKING_REVIEW' | 'BOOKING_APPROVED' | 'BOOKING_REJECTED' | 'SERVICE_REQUEST';
  bookingId: string; bookingCode: string; createdAt: string; read: boolean;
  serviceName: string | null;
};
export type StaffAccount = { id: string; fullName: string; email: string; role: Role; active: number };
export type StayAction = 'approve-online' | 'check-in' | 'release' | 'extend-arrival' | 'no-show' | 'close-unused' | 'finalize-invoice' | 'collect-payment' | 'complete-checkout';
