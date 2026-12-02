import { staffApi } from '../api/staffApi';
import type { StayAction } from '../types/domain';

export const staffService = {
  async bookings(focus?: string) { return (await staffApi.bookings(focus)).data; },
  async rooms() { return (await staffApi.rooms()).data; },
  async accounts() { return (await staffApi.accounts()).data; },
  async audit() { return (await staffApi.audit()).data; },
  async act(id: string, action: StayAction, input: unknown = {}) { return (await staffApi.update(id, action, input)).data; },
  async rejectOnline(id: string, reason: string) { return (await staffApi.rejectOnline(id, reason)).data; },
  updateRoom: staffApi.updateRoom,
  inspect: staffApi.inspect,
  resolveService: staffApi.resolveService,
  voidService: staffApi.voidService,
};
