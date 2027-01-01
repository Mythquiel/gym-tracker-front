/**
 * "Saved / Saving… / Error - Retry" for settings that are written to the server.
 * Several saves can overlap (the user flips two switches quickly), and each one is identified by a key
 * (what is being saved), so a retry covers exactly the writes that failed and a later success of the same key clears its error.
 */
export interface SaveState {
  inFlight: number;
  /** Keys whose last attempt failed. */
  failedKeys: string[];
  /** True right after everything finished successfully (the UI hides it again after a moment). */
  justSaved: boolean;
}

export type SavePhase = 'idle' | 'saving' | 'saved' | 'error';

export type SaveAction =
  | { type: 'start' }
  | { type: 'finish'; key: string; ok: boolean }
  | { type: 'clearSaved' };

export const INITIAL_SAVE_STATE: SaveState = { inFlight: 0, failedKeys: [], justSaved: false };

export function saveReducer(state: SaveState, action: SaveAction): SaveState {
  switch (action.type) {
    case 'start':
      return { ...state, inFlight: state.inFlight + 1, justSaved: false };
    case 'finish': {
      const inFlight = Math.max(0, state.inFlight - 1);
      const rest = state.failedKeys.filter((k) => k !== action.key);
      const failedKeys = action.ok ? rest : [...rest, action.key];
      return { inFlight, failedKeys, justSaved: inFlight === 0 && failedKeys.length === 0 && action.ok };
    }
    case 'clearSaved':
      return state.justSaved ? { ...state, justSaved: false } : state;
  }
}

/** Saving wins over error (a retry is running), error over saved. */
export function phaseOf(state: SaveState): SavePhase {
  if (state.inFlight > 0) return 'saving';
  if (state.failedKeys.length > 0) return 'error';
  return state.justSaved ? 'saved' : 'idle';
}
