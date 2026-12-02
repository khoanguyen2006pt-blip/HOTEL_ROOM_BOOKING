import { request } from './httpClient';
import type { Role } from '../types/domain';

export type Credentials = { email: string; password: string };
export type Registration = Credentials & { fullName: string; phone: string };
export type SessionUser = { id: string; fullName: string; email: string; phone: string; role: Role };
type SessionResponse = { data: SessionUser };

export const authApi = {
  async login(input: Credentials) { const result = await request<SessionResponse>('/auth/login', { method: 'POST', body: JSON.stringify(input) }); return result.data; },
  async register(input: Registration) { const result = await request<SessionResponse>('/auth/register', { method: 'POST', body: JSON.stringify(input) }); return result.data; },
  async me() { return (await request<SessionResponse>('/auth/me')).data; },
  async logout() { await request<void>('/auth/logout', { method: 'POST', body: '{}' }); },
};
