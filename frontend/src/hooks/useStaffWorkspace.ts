import { useCallback, useEffect, useState } from 'react';
import { staffService } from '../services/staffService';
import type { Booking } from '../types/domain';
export function useStaffWorkspace(){
  const [bookings,setBookings]=useState<Booking[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const refresh=useCallback(async()=>{setBusy(true);try{setBookings(await staffService.bookings());setError('')}catch(e){setError(e instanceof Error?e.message:'Không tải được dữ liệu.')}finally{setBusy(false)}},[]);
  useEffect(()=>{void refresh()},[refresh]);
  const act=async(id:string,action:Parameters<typeof staffService.act>[1])=>{setBusy(true);try{await staffService.act(id,action);await refresh()}catch(e){setError(e instanceof Error?e.message:'Không thể cập nhật.')}finally{setBusy(false)}};
  const housekeeping=async(roomCode:string,status:'DIRTY'|'CLEANING'|'CLEAN')=>{await staffService.setHousekeeping(roomCode,status);await refresh()};
  const inspect=async(roomCode:string)=>{await staffService.inspect(roomCode);await refresh()};
  return {bookings,busy,error,refresh,act,housekeeping,inspect};
}
