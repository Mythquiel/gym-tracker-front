import api from './axiosInstance';

export interface InviteCode {
  id: string;
  code: string;
  used: boolean;
  usedByUsername: string | null;
  usedByEmail: string | null;
  createdAt: string;
  usedAt: string | null;
  /** Only present right after creation, and only when an e-mail was requested. */
  emailSent: boolean | null;
}

export const inviteApi = {
  list: () => api.get<InviteCode[]>('/api/auth/invite-codes'),

  create: (data: { email?: string; language: 'pl' | 'en' }) =>
    api.post<InviteCode>('/api/auth/invite-codes', data),
};
