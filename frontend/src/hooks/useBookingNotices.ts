import { useCallback, useEffect, useRef, useState } from 'react';
import { notificationApi } from '../api/notificationApi';
import type { BookingNotice } from '../types/domain';

export function useBookingNotices() {
  const [inbox, setInbox] = useState<{ unread: number; items: BookingNotice[] }>();
  const [error, setError] = useState('');
  const version = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++version.current;
    try {
      const result = await notificationApi.list();
      if (version.current === request) {
        setInbox(result);
        setError('');
      }
    } catch {
      if (version.current === request) setError('Chưa tải được thông báo.');
    }
  }, []);

  useEffect(() => {
    const refreshVisible = () => { if (!document.hidden) void refresh(); };
    void refresh();
    const timer = window.setInterval(refreshVisible, 10_000);
    window.addEventListener('focus', refreshVisible);
    return () => {
      version.current++;
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshVisible);
    };
  }, [refresh]);

  async function markRead(id: string) {
    try {
      await notificationApi.markRead(id);
      void refresh();
    } catch {
      setError('Chưa đánh dấu được thông báo đã đọc.');
    }
  }

  return { inbox, error, refresh, markRead };
}
