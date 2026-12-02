import { getTabSessionId } from './tabSession';

const API_BASE = '/api/v1';
export const SESSION_EXPIRED = 'an:session-expired';
let sessionRevision = 0;

export class HttpError extends Error {
  constructor(message: string, public status: number, public body?: unknown) { super(message); }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const startedInSession = sessionRevision;
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.method && init.method !== 'GET' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  headers.set('X-AN-Tab', await getTabSessionId());
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'same-origin',
    headers,
  }).catch(() => {
    throw new HttpError('Chưa kết nối được máy chủ AN Hotel. Vui lòng thử lại khi hệ thống đã chạy.', 0);
  });
  if (response.ok && ['/auth/login', '/auth/register', '/auth/logout'].includes(path)) sessionRevision++;
  const body = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) {
    if (response.status === 401 && startedInSession === sessionRevision && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    const message = typeof body === 'object' && body && 'message' in body ? String(body.message) : 'Không thể kết nối máy chủ.';
    throw new HttpError(message, response.status, body);
  }
  if (response.status !== 204 && body === undefined) {
    throw new HttpError('Máy chủ AN Hotel chưa trả về dữ liệu hợp lệ.', response.status);
  }
  return body as T;
}
