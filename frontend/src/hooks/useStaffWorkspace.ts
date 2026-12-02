import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuditEntry, Booking, InventoryRoom, Role, StaffAccount } from '../types/domain';
import { staffService } from '../services/staffService';

export function useStaffWorkspace(role: Role, focus?: string) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rooms, setRooms] = useState<InventoryRoom[]>([]);
  const [accounts, setAccounts] = useState<StaffAccount[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const latestRefresh = useRef(0);
  const running = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latestRefresh.current;
    const [bookingRows, roomRows, accountRows, entries] = await Promise.all([
      staffService.bookings(focus), staffService.rooms(),
      role === 'manager' ? staffService.accounts() : [],
      role === 'manager' ? staffService.audit() : [],
    ]);
    if (request !== latestRefresh.current) return;
    setBookings(bookingRows);
    setRooms(roomRows);
    setAccounts(accountRows);
    setAudit(entries);
  }, [role, focus]);

  const run = useCallback(async (operation?: () => Promise<unknown>) => {
    running.current++;
    setBusy(true);
    setError('');
    try {
      if (operation) await operation();
      await refresh();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không cập nhật được dữ liệu.');
      return false;
    } finally {
      running.current--;
      if (running.current === 0) setBusy(false);
    }
  }, [refresh]);

  useEffect(() => { void run(); }, [run]);
  useEffect(() => {
    const refreshOnFocus = () => { if (!busy) void run(); };
    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, [busy, run]);
  return { bookings, rooms, accounts, audit, busy, error, run };
}
