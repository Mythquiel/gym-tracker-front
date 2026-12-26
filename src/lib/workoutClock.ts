/**
 * Timestamp-based workout clock. Nothing here counts ticks, so it stays right when the phone sleeps,
 * the tab is frozen or the page is reloaded: elapsed = now − start − time spent paused.
 */

export interface ClockState {
  /** When the current pause began (epoch ms), or null while running. */
  pausedAt: number | null;
  /** Total length of the pauses that already ended (ms). */
  pausedMs: number;
}

export const RUNNING_CLOCK: ClockState = { pausedAt: null, pausedMs: 0 };

/** Whole seconds worked out so far. Never negative (server and phone clocks may differ a little). */
export function elapsedSeconds(startMs: number, nowMs: number, state: ClockState): number {
  const end = state.pausedAt !== null ? Math.min(state.pausedAt, nowMs) : nowMs;
  return Math.max(0, Math.floor((end - startMs - state.pausedMs) / 1000));
}

export function pauseClock(state: ClockState, nowMs: number): ClockState {
  if (state.pausedAt !== null) return state;
  return { pausedAt: nowMs, pausedMs: state.pausedMs };
}

export function resumeClock(state: ClockState, nowMs: number): ClockState {
  if (state.pausedAt === null) return state;
  return { pausedAt: null, pausedMs: state.pausedMs + Math.max(0, nowMs - state.pausedAt) };
}

/**
 * Epoch ms of an ISO timestamp, or null if it cannot be parsed.
 * The backend sends OffsetDateTime (always with "Z" or an offset). Should a timestamp ever arrive
 * without a zone it is read as UTC, not as the phone's local time. Fractions are cut to milliseconds
 * (the server sends microseconds/nanoseconds, which not every Safari version parses).
 */
export function parseStartMs(createdAt: string | undefined | null): number | null {
  if (!createdAt) return null;
  let text = createdAt.trim().replace(/(\.\d{3})\d+/, '$1');
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+$/.test(text)) text += 'Z';
  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : null;
}

// --- persistence (localStorage, one entry per workout) ---

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const clockStorageKey = (workoutId: string) => `gym-clock:${workoutId}`;

export function readClockState(storage: StorageLike | undefined, workoutId: string): ClockState {
  try {
    const raw = storage?.getItem(clockStorageKey(workoutId));
    if (!raw) return RUNNING_CLOCK;
    const parsed = JSON.parse(raw);
    const pausedMs = Number(parsed?.pausedMs);
    const pausedAt = parsed?.pausedAt === null || parsed?.pausedAt === undefined ? null : Number(parsed.pausedAt);
    if (!Number.isFinite(pausedMs) || pausedMs < 0) return RUNNING_CLOCK;
    if (pausedAt !== null && !Number.isFinite(pausedAt)) return RUNNING_CLOCK;
    return { pausedAt, pausedMs };
  } catch {
    return RUNNING_CLOCK;
  }
}

export function writeClockState(storage: StorageLike | undefined, workoutId: string, state: ClockState): void {
  try {
    storage?.setItem(clockStorageKey(workoutId), JSON.stringify(state));
  } catch {
    // Private mode / full storage: the clock keeps working, it just will not survive a reload.
  }
}

export function clearClockState(storage: StorageLike | undefined, workoutId: string): void {
  try {
    storage?.removeItem(clockStorageKey(workoutId));
  } catch {
    // ignore
  }
}
