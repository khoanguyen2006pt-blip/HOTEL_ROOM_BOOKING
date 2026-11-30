import { staffApi } from '../api/staffApi';
import { sampleBookings } from './mockData';
import type { Booking } from '../types/domain';
const mock=import.meta.env.VITE_USE_MOCK_API!=='false';
const pause=()=>new Promise(resolve=>setTimeout(resolve,300));
export const staffService={
  async bookings():Promise<Booking[]>{if(mock){await pause();return sampleBookings}return (await staffApi.listBookings()).data},
  async act(id:string,action:'confirm'|'check-in'|'release'|'extend-arrival'|'no-show'|'close-unused'|'finalize-invoice'|'collect-payment'|'complete-checkout'){
    if(!mock)return (await staffApi.updateBooking(id,action)).data;
    await pause();const booking=sampleBookings.find(x=>x.id===id);if(!booking)throw new Error('Không tìm thấy đặt phòng.');
    if(action==='confirm')booking.status='PENDING_PAYMENT';
    if(action==='check-in'){const room=booking.rooms.find(x=>x.status==='CONFIRMED');if(!room)throw new Error('Không có phòng đủ điều kiện nhận.');room.status='CHECKED_IN';room.occupancy='OCCUPIED';room.ready=false;booking.status='IN_PROGRESS'}
    if(action==='release'){const room=booking.rooms.find(x=>x.status==='CHECKED_IN');if(!room)throw new Error('Không có phòng đang lưu trú.');room.status='RELEASED';room.occupancy='VACANT';room.housekeeping='DIRTY';room.ready=false}
    if(action==='no-show'||action==='close-unused')booking.status=action==='no-show'?'NO_SHOW':'COMPLETED';
    if(action==='complete-checkout')booking.status='COMPLETED';return booking;
  },
  async setHousekeeping(roomCode:string,status:'DIRTY'|'CLEANING'|'CLEAN') {if(!mock)return staffApi.updateRoom(roomCode,{housekeeping:status});await pause();const room=sampleBookings.flatMap(b=>b.rooms).find(x=>x.roomCode===roomCode);if(room){room.housekeeping=status;room.ready=room.occupancy==='VACANT'&&status==='CLEAN'}},
  async inspect(roomCode:string){if(!mock)return staffApi.updateRoom(roomCode,{inspectionComplete:true});await pause();const room=sampleBookings.flatMap(b=>b.rooms).find(x=>x.roomCode===roomCode);if(room)room.inspectionComplete=true},
  async saveService(roomCode:string,name:string,amount:number){if(!mock)return staffApi.updateBooking(roomCode,'services',{name,amount});await pause();if(!name.trim()||amount<0)throw new Error('Kiểm tra lại tên dịch vụ và số tiền.')},
};
