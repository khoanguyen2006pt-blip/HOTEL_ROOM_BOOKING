import { authApi } from '../api/authApi';

export const authService = {
  current: authApi.me,
  login: authApi.login,
  register: authApi.register,
  logout: authApi.logout,
};
