import { useEffect, useState } from 'react';
import type { Booking } from '../types/domain';

export function useHoldCountdown(booking: Booking | null) {
  const [countdown, setCountdown] = useState<{ booking: Booking; seconds: number }>();
  useEffect(() => {
    if (!booking || booking.status !== 'PENDING_PAYMENT') return;
    // Use server duration and a monotonic clock in the browser. The API makes the final expiry decision.
    const duration = Date.parse(booking.holdUntil) - Date.parse(booking.serverTime);
    const started = booking.receivedAt ?? performance.now();
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((duration - (performance.now() - started)) / 1000));
      setCountdown(current => current?.booking === booking && current.seconds === seconds ? current : { booking, seconds });
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [booking]);
  return countdown?.booking === booking ? countdown?.seconds ?? null : null;
}
