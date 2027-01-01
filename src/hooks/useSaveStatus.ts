import { useCallback, useEffect, useReducer, useRef } from 'react';
import { INITIAL_SAVE_STATE, phaseOf, saveReducer, type SavePhase } from '@/lib/saveStatus';

const SAVED_VISIBLE_MS = 3000;

/**
 * Tracks writes to the server for a group of settings. `save(key, op)` runs `op` (resolves false / throws when the
 * server refused), keeps the status up to date and remembers failed writes so `retry()` can run them again.
 */
export function useSaveStatus() {
  const [state, dispatch] = useReducer(saveReducer, INITIAL_SAVE_STATE);
  const failed = useRef(new Map<string, () => Promise<boolean>>());

  const save = useCallback(async (key: string, op: () => Promise<boolean>): Promise<boolean> => {
    dispatch({ type: 'start' });
    let ok = false;
    try {
      ok = await op();
    } catch {
      ok = false;
    }
    if (ok) failed.current.delete(key);
    else failed.current.set(key, op);
    dispatch({ type: 'finish', key, ok });
    return ok;
  }, []);

  const retry = useCallback(() => {
    for (const [key, op] of [...failed.current]) void save(key, op);
  }, [save]);

  // "Saved" is a confirmation, not a permanent label.
  useEffect(() => {
    if (!state.justSaved) return;
    const timer = setTimeout(() => dispatch({ type: 'clearSaved' }), SAVED_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [state.justSaved]);

  const phase: SavePhase = phaseOf(state);
  return { phase, save, retry };
}
