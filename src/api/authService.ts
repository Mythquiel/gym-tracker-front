import api from './axiosInstance';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    username: string;
    email: string;
    displayName: string;
  };
}

export const authApi = {
  register: (data: { email: string; username: string; password: string; displayName?: string; inviteCode: string }) =>
    api.post<AuthResponse>('/api/auth/register', data),

  login: (data: { login: string; password: string }) =>
    api.post<AuthResponse>('/api/auth/login', data),

  refresh: (refreshToken: string) =>
    api.post<AuthResponse>('/api/auth/refresh', { refreshToken }),

  me: () =>
    api.get<AuthResponse['user']>('/api/auth/me'),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/api/auth/password', data),
};
