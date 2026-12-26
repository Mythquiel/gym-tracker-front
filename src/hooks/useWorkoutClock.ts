import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type ClockState,
  clearClockState,
  elapsedSeconds,
  parseStartMs,
  pauseClock,
  readClockState,
  resumeClock,
  writeClockState,
} from '@/lib/workoutClock';

const storage = typeof localStorage !== 'undefined' ? localStorage : undefined;

/**
 * Elapsed time of an active workout, measured from the workout's creation time on the server.
 * Pauses are kept in localStorage per workout, so the value survives reloads, and it is recomputed
 * from timestamps on a 1 s tick and straight away when the app comes back to the foreground.
 */
export function useWorkoutClock(workoutId: string | undefined, createdAt: string | undefined) {
  const [clock, setClock] = useState<ClockState>(() => (workoutId ? readClockState(storage, workoutId) : { pausedAt: null, pausedMs: 0 }));
  const [now, setNow] = useState(() => Date.now());
  const startMs = parseStartMs(createdAt);

  const clockRef = useRef(clock);
  clockRef.current = clock;

  // Different workout (or first render with the id): load its saved pauses.
  useEffect(() => {
    if (!workoutId) return;
    const saved = readClockState(storage, workoutId);
    clockRef.current = saved;
    setClock(saved);
    setNow(Date.now());
  }, [workoutId]);

  const isRunning = clock.pausedAt === null;

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    const interval = isRunning ? window.setInterval(refresh, 1000) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, [isRunning]);

  const update = useCallback((next: ClockState) => {
    clockRef.current = next;
    setClock(next);
    setNow(Date.now());
    if (workoutId) writeClockState(storage, workoutId, next);
  }, [workoutId]);

  const pause = useCallback(() => update(pauseClock(clockRef.current, Date.now())), [update]);
  const resume = useCallback(() => update(resumeClock(clockRef.current, Date.now())), [update]);

  /** Exact value at this moment (not the last rendered one). */
  const getElapsedSeconds = useCallback(
    () => (startMs === null ? 0 : elapsedSeconds(startMs, Date.now(), clockRef.current)),
    [startMs],
  );

  /** Forget the stored pauses (the workout is finished). */
  const clear = useCallback(() => {
    if (workoutId) clearClockState(storage, workoutId);
  }, [workoutId]);

  return {
    seconds: startMs === null ? 0 : elapsedSeconds(startMs, now, clock),
    isRunning,
    pause,
    resume,
    getElapsedSeconds,
    clear,
  };
}
