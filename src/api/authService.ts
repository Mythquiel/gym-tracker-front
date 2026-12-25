import axios from 'axios';
import api from './axiosInstance';

// Recovery must also work with missing or expired session tokens.
const recoveryApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080',
  timeout: 15000,
});

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    username: string;
    email: string;
    displayName: string;
    isAdmin: boolean;
  };
}

export const authApi = {
  forgotPassword: (data: { email: string; language: 'pl' | 'en' }) =>
    recoveryApi.post<void>('/api/auth/forgot-password', data),

  resetPassword: (data: { token: string; newPassword: string }) =>
    recoveryApi.post<void>('/api/auth/reset-password', data),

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
