import { describe, expect, it } from 'vitest';
import { authErrorKind, serverMessage } from './authErrors';

describe('authErrorKind', () => {
  it('401 is wrong credentials', () => {
    expect(authErrorKind({ response: { status: 401 } }, true)).toBe('invalid-credentials');
  });
  it('429 is rate limiting, 5xx is a server problem', () => {
    expect(authErrorKind({ response: { status: 429 } }, true)).toBe('rate-limit');
    expect(authErrorKind({ response: { status: 500 } }, true)).toBe('server');
    expect(authErrorKind({ response: { status: 503 } }, true)).toBe('server');
  });
  it('no response is a network problem, offline or not', () => {
    expect(authErrorKind({ request: {}, code: 'ERR_NETWORK' }, true)).toBe('network');
    expect(authErrorKind(new Error('x'), false)).toBe('network');
  });
  it('other 4xx and unknown errors are "other"', () => {
    expect(authErrorKind({ response: { status: 400 } }, true)).toBe('other');
    expect(authErrorKind(new Error('x'), true)).toBe('other');
  });
});

describe('serverMessage', () => {
  it('returns a non-empty string message only', () => {
    expect(serverMessage({ response: { data: { error: 'Invalid invite code' } } })).toBe('Invalid invite code');
    expect(serverMessage({ response: { data: { error: '  ' } } })).toBeNull();
    expect(serverMessage({ response: { data: { error: { a: 1 } } } })).toBeNull();
    expect(serverMessage(undefined)).toBeNull();
  });
});
