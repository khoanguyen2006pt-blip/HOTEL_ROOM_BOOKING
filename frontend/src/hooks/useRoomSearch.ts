import { useCallback, useEffect, useRef, useState } from 'react';
import { bookingService } from '../services/bookingService';
import type { Room, SearchCriteria } from '../types/domain';

export function useRoomSearch(criteria: SearchCriteria) {
  const canSearch = Boolean(criteria.checkIn && criteria.checkOut && criteria.checkOut > criteria.checkIn);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(canSearch);
  const [error, setError] = useState('');
  const latestRequest = useRef(0);

  const search = useCallback(async () => {
    const request = ++latestRequest.current;
    setError('');

    if (!canSearch) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const result = await bookingService.searchRooms(criteria);
      if (request === latestRequest.current) setRooms(result);
    } catch (cause) {
      if (request === latestRequest.current) {
        setError(cause instanceof Error ? cause.message : 'Không tải được danh sách phòng.');
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [canSearch, criteria]);

  useEffect(() => {
    void search();
    return () => { latestRequest.current += 1; };
  }, [search]);

  return { rooms, loading, error, canSearch, search };
}
