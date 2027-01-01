import type { TranslationKey } from '@/i18n/translations';

/**
 * The checks the browser used to make through `required` / `minLength` / `type="email"`, now run by us so the message is
 * in the app's language and sits next to the field (the forms use `noValidate`). Each returns the fields that are wrong.
 */
export type RegisterField = 'inviteCode' | 'email' | 'username' | 'password';
export type PasswordChangeField = 'current' | 'new' | 'confirm';

export const MIN_PASSWORD_LENGTH = 6;
export const MIN_USERNAME_LENGTH = 3;

export function validateRegister(v: Record<RegisterField, string>): Partial<Record<RegisterField, TranslationKey>> {
  const errors: Partial<Record<RegisterField, TranslationKey>> = {};
  if (!v.inviteCode.trim()) errors.inviteCode = 'auth.err.inviteRequired';
  const email = v.email.trim();
  if (!email) errors.email = 'auth.err.emailRequired';
  else if (!/^[^\s@]+@[^\s@]+$/.test(email)) errors.email = 'auth.err.emailInvalid';
  if (v.username.trim().length < MIN_USERNAME_LENGTH) errors.username = 'auth.err.usernameMin';
  if (v.password.length < MIN_PASSWORD_LENGTH) errors.password = 'auth.err.passwordMin';
  return errors;
}

export function validatePasswordChange(v: Record<PasswordChangeField, string>): Partial<Record<PasswordChangeField, TranslationKey>> {
  const errors: Partial<Record<PasswordChangeField, TranslationKey>> = {};
  if (!v.current) errors.current = 'settings.err.currentRequired';
  if (v.new.length < MIN_PASSWORD_LENGTH) errors.new = 'settings.err.newRequired';
  if (v.confirm !== v.new) errors.confirm = 'settings.err.confirmMismatch';
  return errors;
}
