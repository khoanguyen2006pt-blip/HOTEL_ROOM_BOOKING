import { check, sleep } from 'k6';
import http from 'k6/http';
import { Rate } from 'k6/metrics';

const profile = __ENV.PROFILE || 'load';
const loadVus = Number(__ENV.LOAD_VUS ?? '2');
const baseUrl = (__ENV.BASE_URL || 'http://127.0.0.1:3001').replace(/\/+$/, '');
const rateLimited = new Rate('rate_limited');
const unexpected = new Rate('unexpected_responses');

const timeUnit = '1s';
const profiles = {
  smoke: {
    executor: 'constant-arrival-rate', timeUnit, rate: 1, duration: '3s', preAllocatedVUs: 1,
  },
  load: {
    executor: 'constant-vus', vus: loadVus, duration: '30s',
  },
  stress: {
    executor: 'ramping-arrival-rate', timeUnit, startRate: 1, preAllocatedVUs: 1, maxVUs: 2,
    stages: [
      { duration: '5s', target: 1 },
      { duration: '10s', target: 2 },
      { duration: '10s', target: 2 },
      { duration: '5s', target: 1 },
    ],
  },
  spike: {
    executor: 'ramping-arrival-rate', timeUnit, startRate: 1, preAllocatedVUs: 1, maxVUs: 2,
    stages: [
      { duration: '5s', target: 1 },
      { duration: '1s', target: 2 },
      { duration: '5s', target: 2 },
      { duration: '1s', target: 1 },
      { duration: '5s', target: 1 },
    ],
  },
};

if (!Object.prototype.hasOwnProperty.call(profiles, profile)) {
  throw new Error('PROFILE must be smoke, load, stress, or spike.');
}
if (profile === 'load' && (!Number.isSafeInteger(loadVus) || loadVus < 1)) {
  throw new Error('Số VU của bài load test phải là số nguyên dương.');
}

const baseline = profile === 'load' || profile === 'smoke';
export const options = {
  scenarios: { [profile]: { ...profiles[profile], gracefulStop: '5s' } },
  thresholds: {
    ...(profile !== 'load' ? { dropped_iterations: ['count==0'] } : {}),
    unexpected_responses: ['rate==0'],
    ...(baseline ? { rate_limited: ['rate==0'], http_req_duration: ['p(95)<500'] } : {}),
  },
};

function hotelDate(daysFromToday) {
  const hour = 3_600_000;
  return new Date(Date.now() + (7 + daysFromToday * 24) * hour).toISOString().slice(0, 10);
}

export function setup() {
  const checkIn = hotelDate(1);
  const checkOut = hotelDate(3);
  return { url: `${baseUrl}/api/v1/rooms/availability?checkIn=${checkIn}&checkOut=${checkOut}&guests=2&rooms=1` };
}

function hasRoomsPayload(response) {
  try {
    return Array.isArray(response.json('data.rooms'));
  } catch {
    return false;
  }
}

export default function ({ url }) {
  const startedAt = Date.now();
  const response = http.get(url, { timeout: '5s', tags: { name: 'GET /api/v1/rooms/availability' } });
  const limited = response.status === 429;
  const valid = response.status === 200 && hasRoomsPayload(response);
  check(response, { 'search returned a valid room list': () => valid });
  rateLimited.add(limited);
  unexpected.add(!valid && !limited);
  if (profile === 'load') sleep(Math.max(0, 1 - (Date.now() - startedAt) / 1000));
}
