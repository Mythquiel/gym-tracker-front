import { describe, expect, it } from 'vitest';
import { validatePasswordChange, validateRegister } from './authValidation';

const ok = { inviteCode: 'ABC', email: 'a@b.pl', username: 'abc', password: 'abcdef' };

describe('validateRegister', () => {
  it('accepts valid input', () => {
    expect(validateRegister(ok)).toEqual({});
  });
  it('flags empty fields', () => {
    expect(validateRegister({ inviteCode: ' ', email: '', username: '', password: '' })).toEqual({
      inviteCode: 'auth.err.inviteRequired',
      email: 'auth.err.emailRequired',
      username: 'auth.err.usernameMin',
      password: 'auth.err.passwordMin',
    });
  });
  it('flags a malformed email, a short username and a short password', () => {
    expect(validateRegister({ ...ok, email: 'nope' }).email).toBe('auth.err.emailInvalid');
    expect(validateRegister({ ...ok, email: 'a b@c.d' }).email).toBe('auth.err.emailInvalid');
    expect(validateRegister({ ...ok, username: 'ab' }).username).toBe('auth.err.usernameMin');
    expect(validateRegister({ ...ok, password: '12345' }).password).toBe('auth.err.passwordMin');
  });
  it('username is judged after trimming, password is not trimmed', () => {
    expect(validateRegister({ ...ok, username: ' ab ' }).username).toBe('auth.err.usernameMin');
    expect(validateRegister({ ...ok, password: '      ' })).toEqual({});
  });
});

describe('validatePasswordChange', () => {
  it('accepts valid input', () => {
    expect(validatePasswordChange({ current: 'x', new: 'abcdef', confirm: 'abcdef' })).toEqual({});
  });
  it('flags missing current, short new and mismatching confirmation', () => {
    expect(validatePasswordChange({ current: '', new: 'abc', confirm: 'abd' })).toEqual({
      current: 'settings.err.currentRequired',
      new: 'settings.err.newRequired',
      confirm: 'settings.err.confirmMismatch',
    });
  });
  it('an empty confirmation does not match a typed password', () => {
    expect(validatePasswordChange({ current: 'x', new: 'abcdef', confirm: '' }).confirm).toBe('settings.err.confirmMismatch');
  });
});
