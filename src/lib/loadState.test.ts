import { describe, expect, it } from 'vitest';
import {
  INITIAL_LOAD_STATE,
  classifyLoadError,
  combineViews,
  errorTextKind,
  loadFailed,
  loadStarted,
  loadSucceeded,
  viewOf,
} from './loadState';

describe('load state', () => {
  it('is loading, not empty, before the first response', () => {
    expect(viewOf(INITIAL_LOAD_STATE)).toBe('loading');
    expect(viewOf(loadStarted(INITIAL_LOAD_STATE))).toBe('loading');
  });

  it('shows an error when the first load fails, and loading again while retrying', () => {
    const failed = loadFailed(loadStarted(INITIAL_LOAD_STATE), 'server');
    expect(viewOf(failed)).toBe('error');
    expect(failed.errorKind).toBe('server');
    const retrying = loadStarted(failed);
    expect(retrying.errorKind).toBeNull();
    expect(viewOf(retrying)).toBe('loading');
  });

  it('is ready after a successful load, also when the data is empty', () => {
    const ok = loadSucceeded();
    expect(viewOf(ok)).toBe('ready');
    expect(ok.loadedOnce).toBe(true);
  });

  it('keeps showing data we already have when a refresh fails', () => {
    const refreshFailed = loadFailed(loadStarted(loadSucceeded()), 'network');
    expect(refreshFailed.status).toBe('error');
    expect(viewOf(refreshFailed)).toBe('ready');
    expect(viewOf(loadStarted(loadSucceeded()))).toBe('ready');
  });

  it('combines views: error > loading > ready', () => {
    expect(combineViews([])).toBe('ready');
    expect(combineViews(['ready', 'ready'])).toBe('ready');
    expect(combineViews(['ready', 'loading'])).toBe('loading');
    expect(combineViews(['loading', 'error', 'ready'])).toBe('error');
  });
});

describe('classifyLoadError', () => {
  it('offline wins', () => {
    expect(classifyLoadError({ response: { status: 500 } }, false)).toBe('offline');
  });
  it('5xx is a server problem, other statuses are unknown', () => {
    expect(classifyLoadError({ response: { status: 503 } }, true)).toBe('server');
    expect(classifyLoadError({ response: { status: 404 } }, true)).toBe('unknown');
  });
  it('a request without a response is a network failure', () => {
    expect(classifyLoadError({ request: {}, code: 'ERR_NETWORK' }, true)).toBe('network');
    expect(classifyLoadError({ code: 'ECONNABORTED' }, true)).toBe('network');
  });
  it('anything else is unknown', () => {
    expect(classifyLoadError(new Error('boom'), true)).toBe('unknown');
    expect(classifyLoadError(undefined, true)).toBe('unknown');
  });
});

describe('errorTextKind', () => {
  it('uses the offline wording when the device is offline or the request never got an answer', () => {
    expect(errorTextKind('server', false)).toBe('offline');
    expect(errorTextKind('network', true)).toBe('offline');
    expect(errorTextKind('offline', true)).toBe('offline');
  });
  it('distinguishes server and generic errors', () => {
    expect(errorTextKind('server', true)).toBe('server');
    expect(errorTextKind('unknown', true)).toBe('generic');
    expect(errorTextKind(null, true)).toBe('generic');
  });
});
