import { describe, expect, it } from 'vitest';
import {
  RUNNING_CLOCK,
  clearClockState,
  elapsedSeconds,
  parseStartMs,
  pauseClock,
  readClockState,
  resumeClock,
  writeClockState,
} from './workoutClock';

const START = Date.parse('2026-12-26T10:00:00Z');
const sec = (n: number) => n * 1000;

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('elapsedSeconds', () => {
  it('counts from the start while running', () => {
    expect(elapsedSeconds(START, START, RUNNING_CLOCK)).toBe(0);
    expect(elapsedSeconds(START, START + sec(75), RUNNING_CLOCK)).toBe(75);
    expect(elapsedSeconds(START, START + 1999, RUNNING_CLOCK)).toBe(1);
  });

  it('is not negative when the phone clock is behind the server', () => {
    expect(elapsedSeconds(START, START - sec(5), RUNNING_CLOCK)).toBe(0);
  });

  it('keeps counting through a long sleep (no ticks needed)', () => {
    // phone locked for 3 hours
    expect(elapsedSeconds(START, START + sec(3 * 3600 + 20), RUNNING_CLOCK)).toBe(3 * 3600 + 20);
  });

  it('freezes while paused', () => {
    const paused = pauseClock(RUNNING_CLOCK, START + sec(60));
    expect(elapsedSeconds(START, START + sec(60), paused)).toBe(60);
    expect(elapsedSeconds(START, START + sec(600), paused)).toBe(60);
  });

  it('excludes finished pauses', () => {
    let clock = pauseClock(RUNNING_CLOCK, START + sec(60));
    clock = resumeClock(clock, START + sec(160)); // 100 s pause
    expect(clock).toEqual({ pausedAt: null, pausedMs: sec(100) });
    expect(elapsedSeconds(START, START + sec(200), clock)).toBe(100);
    // a second pause adds up
    clock = pauseClock(clock, START + sec(200));
    clock = resumeClock(clock, START + sec(230));
    expect(elapsedSeconds(START, START + sec(300), clock)).toBe(300 - 130);
  });

  it('pause and resume are idempotent', () => {
    const paused = pauseClock(RUNNING_CLOCK, START + sec(10));
    expect(pauseClock(paused, START + sec(50))).toBe(paused);
    expect(resumeClock(RUNNING_CLOCK, START + sec(50))).toBe(RUNNING_CLOCK);
  });

  it('survives a pause that lasts while the phone sleeps', () => {
    const paused = pauseClock(RUNNING_CLOCK, START + sec(30));
    const resumed = resumeClock(paused, START + sec(30 + 7200));
    expect(elapsedSeconds(START, START + sec(30 + 7200 + 45), resumed)).toBe(75);
  });
});

describe('persistence (reload)', () => {
  it('restores a running clock with earlier pauses', () => {
    const storage = memoryStorage();
    writeClockState(storage, 'w1', { pausedAt: null, pausedMs: sec(100) });
    const restored = readClockState(storage, 'w1');
    expect(elapsedSeconds(START, START + sec(400), restored)).toBe(300);
  });

  it('restores a clock that was paused when the page was reloaded', () => {
    const storage = memoryStorage();
    writeClockState(storage, 'w1', pauseClock(RUNNING_CLOCK, START + sec(90)));
    const restored = readClockState(storage, 'w1');
    expect(restored.pausedAt).toBe(START + sec(90));
    expect(elapsedSeconds(START, START + sec(5000), restored)).toBe(90);
  });

  it('keeps workouts separate and clears on finish', () => {
    const storage = memoryStorage();
    writeClockState(storage, 'a', { pausedAt: null, pausedMs: 5 });
    expect(readClockState(storage, 'b')).toEqual(RUNNING_CLOCK);
    clearClockState(storage, 'a');
    expect(readClockState(storage, 'a')).toEqual(RUNNING_CLOCK);
  });

  it('ignores corrupt data', () => {
    const storage = memoryStorage();
    storage.setItem('gym-clock:w', '{nope');
    expect(readClockState(storage, 'w')).toEqual(RUNNING_CLOCK);
    storage.setItem('gym-clock:w', JSON.stringify({ pausedAt: 'x', pausedMs: 5 }));
    expect(readClockState(storage, 'w')).toEqual(RUNNING_CLOCK);
    storage.setItem('gym-clock:w', JSON.stringify({ pausedAt: null, pausedMs: -1 }));
    expect(readClockState(storage, 'w')).toEqual(RUNNING_CLOCK);
  });

  it('works without storage', () => {
    expect(readClockState(undefined, 'w')).toEqual(RUNNING_CLOCK);
    expect(() => writeClockState(undefined, 'w', RUNNING_CLOCK)).not.toThrow();
  });
});

describe('parseStartMs', () => {
  it('parses server timestamps with an offset', () => {
    expect(parseStartMs('2026-12-26T11:00:00+01:00')).toBe(START);
    expect(parseStartMs('2026-12-26T10:00:00Z')).toBe(START);
  });
  it('reads a timestamp without a zone as UTC (not the phone\'s local time)', () => {
    expect(parseStartMs('2026-12-26T10:00:00')).toBe(START);
    expect(parseStartMs('2026-12-26T10:00:00.250')).toBe(START + 250);
  });
  it('accepts microsecond / nanosecond fractions as the server sends them', () => {
    expect(parseStartMs('2026-12-26T10:00:00.123456Z')).toBe(START + 123);
    expect(parseStartMs('2026-12-26T11:00:00.987654321+01:00')).toBe(START + 987);
  });
  it('returns null for garbage', () => {
    expect(parseStartMs(undefined)).toBeNull();
    expect(parseStartMs('not a date')).toBeNull();
  });
});
