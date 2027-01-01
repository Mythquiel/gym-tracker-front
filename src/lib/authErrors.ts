import type { TranslationKey } from '@/i18n/translations';

export type AuthErrorKind = 'invalid-credentials' | 'rate-limit' | 'network' | 'server' | 'other';

interface ErrLike { response?: { status?: number; data?: { error?: unknown } }; request?: unknown; code?: string }

/** What went wrong with a login/registration request, so the screen can say something the user can act on. */
export function authErrorKind(err: unknown, online: boolean): AuthErrorKind {
  const e = err as ErrLike | null | undefined;
  const status = e?.response?.status;
  if (status === 401) return 'invalid-credentials';
  if (status === 429) return 'rate-limit';
  if (status !== undefined && status >= 500) return 'server';
  if (status === undefined && (!online || e?.request || e?.code === 'ERR_NETWORK' || e?.code === 'ECONNABORTED')) return 'network';
  return 'other';
}

/** The message the API sent for a 4xx (e.g. "Invalid invite code"), if it is a usable string. */
export function serverMessage(err: unknown): string | null {
  const message = (err as ErrLike | null | undefined)?.response?.data?.error;
  return typeof message === 'string' && message.trim() ? message : null;
}

/** The text to show for a failed login/registration: a known kind first, then the API's own message, then `fallback`. */
export function authErrorMessage(
  err: unknown,
  online: boolean,
  t: (key: TranslationKey) => string,
  fallback: TranslationKey,
): string {
  switch (authErrorKind(err, online)) {
    case 'invalid-credentials': return t('auth.invalidCredentials');
    case 'rate-limit': return t('auth.tooManyAttempts');
    case 'network': return t('auth.networkError');
    case 'server': return t('auth.serverError');
    default: return serverMessage(err) ?? t(fallback);
  }
}
