import { bookingApi } from '../api/bookingApi';
import { staffApi } from '../api/staffApi';
import { filterRooms, sampleBookings } from './mockData';
import type { Booking, CreateBookingInput, SearchCriteria } from '../types/domain';

const mockMode = import.meta.env.VITE_USE_MOCK_API !== 'false';
const wait = (ms=350) => new Promise(resolve => setTimeout(resolve,ms));

export const bookingService = {
  async searchRooms(criteria: SearchCriteria) {
    if (mockMode) { await wait(); return filterRooms(criteria); }
    return (await bookingApi.searchRooms(criteria)).data.rooms;
  },
  async createHold(input: CreateBookingInput): Promise<Booking> {
    if (!input.roomIds.length) throw new Error('Hãy chọn ít nhất một phòng.');
    if (input.checkOut <= input.checkIn) throw new Error('Ngày trả phòng cần sau ngày nhận phòng.');
    if (mockMode) {
      await wait(500);
      const rooms = filterRooms(input).filter(room => input.roomIds.includes(room.id));
      const nights = Math.round((new Date(input.checkOut).getTime()-new Date(input.checkIn).getTime())/86_400_000);
      const booking: Booking = {
        id: crypto.randomUUID(), code:`AN-${new Date().toISOString().slice(2,10).replaceAll('-','')}-${String(Math.floor(Math.random()*900)+100)}`,
        customer:input.customerName,email:input.email,roomNames:rooms.map(room=>room.name),checkIn:input.checkIn,checkOut:input.checkOut,
        guests:input.guests,total:rooms.reduce((sum,room)=>sum+room.price*nights,0),status:'PENDING_PAYMENT',holdUntil:new Date(Date.now()+10*60_000).toISOString(),
        rooms:rooms.map((room,index)=>({id:`${bookingIdSuffix()}-${index}`,roomName:room.name,roomCode:'CHỜ PHÂN',status:'CONFIRMED',housekeeping:'CLEAN',occupancy:'VACANT',ready:true,inspectionComplete:false})),
      };
      sampleBookings.unshift(booking); return booking;
    }
    return (await bookingApi.createBooking(input)).data;
  },
  async acceptMockPayment(id:string) {
    if(!mockMode) throw new Error('Cổng thanh toán chưa được cấu hình cho môi trường này.');
    await wait(700);const booking=sampleBookings.find(b=>b.id===id);if(!booking)throw new Error('Không tìm thấy lượt giữ phòng.');booking.status='CONFIRMED';return booking;
  },
  async createCounterHold(input:CreateBookingInput):Promise<Booking>{
    if(!mockMode)return (await staffApi.createCounterHold(input)).data;
    await wait(450);const selected=filterRooms(input).filter(room=>input.roomIds.includes(room.id));
    const nights=Math.max(1,Math.round((new Date(input.checkOut).getTime()-new Date(input.checkIn).getTime())/86_400_000));
    const booking:Booking={id:crypto.randomUUID(),code:`AN-Q-${Date.now().toString().slice(-6)}`,customer:input.customerName,email:input.email,roomNames:selected.map(r=>r.name),checkIn:input.checkIn,checkOut:input.checkOut,guests:input.guests,total:selected.reduce((sum,r)=>sum+r.price*nights,0),status:'PENDING_PAYMENT',holdUntil:new Date(Date.now()+10*60_000).toISOString(),rooms:selected.map((room,i)=>({id:`${bookingIdSuffix()}-${i}`,roomName:room.name,roomCode:'CHỜ PHÂN',status:'CONFIRMED',housekeeping:'CLEAN',occupancy:'VACANT',ready:true,inspectionComplete:false}))};sampleBookings.unshift(booking);return booking;
  },
  async confirmCounterPayment(id:string,amount:number){
    if(!mockMode)return (await staffApi.confirmCounterPayment(id,{amount})).data;
    await wait(450);const booking=sampleBookings.find(b=>b.id===id);if(!booking)throw new Error('Không tìm thấy giữ chỗ.');if(amount<booking.total)throw new Error('Cần thu đủ 100% tiền phòng.');booking.status='CONFIRMED';return booking;
  },
  async myBookings(email?:string) { if (mockMode) { await wait(); return sampleBookings.filter(b=>!email||b.email.toLowerCase()===email.toLowerCase()); } return (await bookingApi.myBookings()).data; },
  async cancel(id:string) { if (mockMode) { await wait(); const booking=sampleBookings.find(b=>b.id===id); if(!booking)throw new Error('Không tìm thấy đặt phòng.'); booking.status='CANCELLED'; return booking; } return (await bookingApi.cancelBooking(id)).data; },
  isMockMode:mockMode,
};
function bookingIdSuffix(){return Math.random().toString(36).slice(2,8)}
