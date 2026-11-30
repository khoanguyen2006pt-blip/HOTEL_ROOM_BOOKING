import { useCallback, useEffect, useState } from 'react';
import { bookingService } from '../services/bookingService';
import type { Room, SearchCriteria } from '../types/domain';

export function useRoomSearch(criteria:SearchCriteria){
  const [rooms,setRooms]=useState<Room[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState('');
  const search=useCallback(async()=>{setLoading(true);setError('');try{setRooms(await bookingService.searchRooms(criteria))}catch(e){setError(e instanceof Error?e.message:'Không tải được danh sách phòng.')}finally{setLoading(false)}},[criteria.checkIn,criteria.checkOut,criteria.guests,criteria.rooms,criteria.type]);
  useEffect(()=>{void search()},[search]);
  return {rooms,loading,error,search};
}
