export type Role = 'customer' | 'receptionist' | 'housekeeping' | 'manager';
export type RoomType = 'suite' | 'deluxe' | 'standard';
export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type BookingRoomStatus = 'CONFIRMED' | 'CHECKED_IN' | 'RELEASED' | 'CLOSED';
export type Room = {
  id: string; name: string; type: RoomType; label: string; size: number;
  beds: string; capacity: number; price: number; badge: string; image: string;
  amenities: string[]; description: string;
};
export type SearchCriteria = { checkIn: string; checkOut: string; guests: number; rooms: number; type: 'all' | RoomType };
export type Booking = {
  id: string; code: string; customer: string; email: string; roomNames: string[];
  checkIn: string; checkOut: string; guests: number; total: number;
  status: BookingStatus; holdUntil?: string; rooms: BookingRoom[];
};
export type BookingRoom = {
  id: string; roomName: string; roomCode: string; status: BookingRoomStatus;
  housekeeping: 'CLEAN' | 'DIRTY' | 'CLEANING'; occupancy: 'VACANT' | 'OCCUPIED';
  ready: boolean; assignedRoom?: string; inspectionComplete: boolean;
};
export type SearchResult = { rooms: Room[] };
export type CreateBookingInput = SearchCriteria & { roomIds: string[]; customerName: string; email: string; phone: string };
