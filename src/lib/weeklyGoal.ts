import { useEffect, useState } from 'react';
import { addDays, isSameDay, parseISO, startOfWeek } from 'date-fns';
import type { Workout } from '@/types';
import { countsAsWorkout } from '@/lib/sets';

/**
 * Weekly workout goal (1-7), kept on the device only - there is no backend field for it.
 * Stored per user (`gym-weekly-goal:<userId>`) so accounts sharing a device do not share a goal;
 * the old global key is still read as a fallback so existing goals carry over.
 */
export const WEEKLY_GOAL_KEY = 'gym-weekly-goal';
export const DEFAULT_WEEKLY_GOAL = 3;
export const WEEKLY_GOAL_EVENT = 'gym-weekly-goal-change';

const keyFor = (userId?: string | null) => (userId ? `${WEEKLY_GOAL_KEY}:${userId}` : WEEKLY_GOAL_KEY);

export function clampGoal(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WEEKLY_GOAL;
  return Math.min(7, Math.max(1, Math.round(value)));
}

export function getWeeklyGoal(userId?: string | null): number {
  try {
    const raw = localStorage.getItem(keyFor(userId)) ?? localStorage.getItem(WEEKLY_GOAL_KEY);
    if (raw === null) return DEFAULT_WEEKLY_GOAL;
    return clampGoal(parseInt(raw, 10));
  } catch {
    return DEFAULT_WEEKLY_GOAL;
  }
}

export function setWeeklyGoal(goal: number, userId?: string | null): number {
  const value = clampGoal(goal);
  try {
    localStorage.setItem(keyFor(userId), String(value));
  } catch {
    // Storage can be unavailable (private mode); the goal then simply is not remembered.
  }
  // `storage` events only reach other tabs; tell this tab's listeners too.
  window.dispatchEvent(new Event(WEEKLY_GOAL_EVENT));
  return value;
}

/** Current goal for a user; re-reads after Settings changes and when another tab changes it. */
export function useWeeklyGoal(userId?: string | null): [number, (goal: number) => void] {
  const [goal, setGoal] = useState(() => getWeeklyGoal(userId));
  useEffect(() => {
    const reread = () => setGoal(getWeeklyGoal(userId));
    reread();
    const onStorage = (e: StorageEvent) => { if (e.key === null || e.key.startsWith(WEEKLY_GOAL_KEY)) reread(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener(WEEKLY_GOAL_EVENT, reread);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(WEEKLY_GOAL_EVENT, reread);
    };
  }, [userId]);
  return [goal, (value: number) => { setWeeklyGoal(value, userId); }];
}

export interface WeekProgress {
  /** Completed workouts in the current week. */
  done: number;
  /** Seven days of the current week, starting on `weekStartsOn`. */
  days: { date: Date; hasWorkout: boolean; isToday: boolean }[];
}

/** Completed workouts of the current calendar week and which days of it have one. */
export function getWeekProgress(
  workouts: Pick<Workout, 'date' | 'completed' | 'exercises'>[],
  weekStartsOn: 0 | 1 = 1,
  now: Date = new Date(),
): WeekProgress {
  const start = startOfWeek(now, { weekStartsOn });
  const dates = workouts.filter(countsAsWorkout).map((w) => parseISO(w.date));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return { date, hasWorkout: dates.some((d) => isSameDay(d, date)), isToday: isSameDay(date, now) };
  });
  const end = addDays(start, 7);
  const done = dates.filter((d) => d >= start && d < end).length;
  return { done, days };
}
