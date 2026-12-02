import { useEffect, useState } from 'react';
import { SESSION_EXPIRED } from '../api/httpClient';
import type { Credentials, Registration, SessionUser } from '../api/authApi';
import { authService } from '../services/authService';

export function useAuth() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    authService.current().then(account => { if (active) setUser(account); }).catch(() => {}).finally(() => {
      if (active) setChecking(false);
    });
    const expire = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED, expire);
    return () => {
      active = false;
      window.removeEventListener(SESSION_EXPIRED, expire);
    };
  }, []);

  async function authenticate(action: () => Promise<SessionUser>) {
    setBusy(true);
    setError('');
    try {
      const account = await action();
      setUser(account);
      return account;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể đăng nhập.');
      throw cause;
    } finally {
      setBusy(false);
    }
  }

  return {
    user, busy, checking, error,
    login: (input: Credentials) => authenticate(() => authService.login(input)),
    register: (input: Registration) => authenticate(() => authService.register(input)),
    async logout() { await authService.logout(); setUser(null); },
    clearError: () => setError(''),
  };
}
