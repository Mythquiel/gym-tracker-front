/**
 * Loading state of one server resource (workouts, exercises, profile), kept apart from the data itself so a page can tell
 * "still loading", "loading failed" and "loaded, and there is nothing" from each other.
 * All functions are pure; the store keeps one LoadState per resource.
 */
export type Resource = 'workouts' | 'exercises' | 'profile';
export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';
export type LoadErrorKind = 'offline' | 'network' | 'server' | 'unknown';

export interface LoadState {
  status: LoadStatus;
  /** Why the last attempt failed; null unless status is 'error'. */
  errorKind: LoadErrorKind | null;
  /** True once a load has succeeded. Later failures then keep showing the data we already have. */
  loadedOnce: boolean;
}

export const INITIAL_LOAD_STATE: LoadState = { status: 'idle', errorKind: null, loadedOnce: false };

export function loadStarted(state: LoadState): LoadState {
  return { ...state, status: 'loading', errorKind: null };
}

export function loadSucceeded(): LoadState {
  return { status: 'success', errorKind: null, loadedOnce: true };
}

export function loadFailed(state: LoadState, errorKind: LoadErrorKind): LoadState {
  return { ...state, status: 'error', errorKind };
}

/** What a page should render for one resource. */
export type LoadView = 'loading' | 'error' | 'ready';

export function viewOf(state: LoadState): LoadView {
  // Data we already have is never hidden behind a spinner or an error (a refresh that fails just keeps it).
  if (state.loadedOnce) return 'ready';
  return state.status === 'error' ? 'error' : 'loading';
}

/** One view for a page that needs several resources: an error wins over loading, loading over ready. */
export function combineViews(views: LoadView[]): LoadView {
  if (views.includes('error')) return 'error';
  if (views.includes('loading')) return 'loading';
  return 'ready';
}

/** Tells apart the failures the user can act on differently (no connection vs. the server has a problem). */
export function classifyLoadError(err: unknown, online: boolean): LoadErrorKind {
  if (!online) return 'offline';
  const e = err as { response?: { status?: number }; request?: unknown; code?: string } | null | undefined;
  if (e?.response?.status) return e.response.status >= 500 ? 'server' : 'unknown';
  if (e?.request || e?.code === 'ERR_NETWORK' || e?.code === 'ECONNABORTED') return 'network';
  return 'unknown';
}

/** Wording for an error state: offline and network failures share the "check your connection" text. */
export function errorTextKind(kind: LoadErrorKind | null, online: boolean): 'offline' | 'server' | 'generic' {
  if (!online || kind === 'offline' || kind === 'network') return 'offline';
  if (kind === 'server') return 'server';
  return 'generic';
}
