import type { SearchCriteria } from '../types/domain';

export const hotelToday = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function initialCriteria(): SearchCriteria {
  const checkIn = addDays(hotelToday(), 7);
  return { checkIn, checkOut: addDays(checkIn, 3), guests: 2, rooms: 1, type: 'all' };
}
