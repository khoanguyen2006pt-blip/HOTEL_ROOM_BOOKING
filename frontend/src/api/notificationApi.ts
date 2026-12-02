import type { BookingNotice } from '../types/domain';
import { request } from './httpClient';

export const notificationApi = {
  async list() {
    return (await request<{ data: { unread: number; items: BookingNotice[] } }>('/notifications')).data;
  },
  markRead(id: string) {
    return request<void>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST', body: '{}' });
  },
};
