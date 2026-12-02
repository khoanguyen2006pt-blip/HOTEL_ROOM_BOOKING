import { useCallback, useEffect, useRef, useState } from 'react';
import { bookingService } from '../services/bookingService';
import type { Room, SearchCriteria } from '../types/domain';
import { hotelToday } from '../services/stayDates';

const EMPTY_ROOMS: Room[] = [];

export function useRoomSearch(criteria: SearchCriteria, includeUnavailable = false, viewerId?: string, refreshVersion = 0) {
  const canSearch = Boolean(criteria.checkIn && criteria.checkOut && criteria.checkIn >= hotelToday() && criteria.checkOut > criteria.checkIn);
  const [result, setResult] = useState<{ rooms: Room[]; viewerId?: string }>({ rooms: EMPTY_ROOMS });
  const rooms = result.viewerId === viewerId ? result.rooms : EMPTY_ROOMS;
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
      const found = await bookingService.searchRooms(criteria, includeUnavailable);
      if (request === latestRequest.current) setResult({ rooms: found, viewerId });
    } catch (cause) {
      if (request === latestRequest.current) {
        setError(cause instanceof Error ? cause.message : 'Không tải được danh sách phòng.');
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [canSearch, criteria, includeUnavailable, viewerId]);

  useEffect(() => {
    void search();
    return () => { latestRequest.current += 1; };
  }, [search, refreshVersion]);

  useEffect(() => {
    if (!includeUnavailable || !canSearch || loading || error) return;
    const deadline = Math.min(...rooms.flatMap(room => room.temporaryHoldUntil ? [Date.parse(room.temporaryHoldUntil)] : []));
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(() => void search(), Math.max(1500, deadline - Date.now() + 300));
    return () => window.clearTimeout(timer);
  }, [canSearch, error, includeUnavailable, loading, rooms, search]);

  return { rooms, loading: canSearch && (loading || (!error && result.viewerId !== viewerId)), error, canSearch, search };
}
