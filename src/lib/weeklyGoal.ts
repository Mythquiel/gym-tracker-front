import { addDays, isSameDay, parseISO, startOfWeek } from 'date-fns';
import type { Workout } from '@/types';

/** Weekly workout goal (1-7), kept on the device only - there is no backend field for it. */
export const WEEKLY_GOAL_KEY = 'gym-weekly-goal';
export const DEFAULT_WEEKLY_GOAL = 3;

export function clampGoal(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WEEKLY_GOAL;
  return Math.min(7, Math.max(1, Math.round(value)));
}

export function getWeeklyGoal(): number {
  try {
    const raw = localStorage.getItem(WEEKLY_GOAL_KEY);
    if (raw === null) return DEFAULT_WEEKLY_GOAL;
    return clampGoal(parseInt(raw, 10));
  } catch {
    return DEFAULT_WEEKLY_GOAL;
  }
}

export function setWeeklyGoal(goal: number): number {
  const value = clampGoal(goal);
  try {
    localStorage.setItem(WEEKLY_GOAL_KEY, String(value));
  } catch {
    // Storage can be unavailable (private mode); the goal then simply is not remembered.
  }
  return value;
}

export interface WeekProgress {
  /** Completed workouts in the current week. */
  done: number;
  /** Seven days of the current week, starting on `weekStartsOn`. */
  days: { date: Date; hasWorkout: boolean; isToday: boolean }[];
}

/** Completed workouts of the current calendar week and which days of it have one. */
export function getWeekProgress(
  workouts: Pick<Workout, 'date' | 'completed'>[],
  weekStartsOn: 0 | 1 = 1,
  now: Date = new Date(),
): WeekProgress {
  const start = startOfWeek(now, { weekStartsOn });
  const dates = workouts.filter((w) => w.completed).map((w) => parseISO(w.date));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return { date, hasWorkout: dates.some((d) => isSameDay(d, date)), isToday: isSameDay(date, now) };
  });
  const end = addDays(start, 7);
  const done = dates.filter((d) => d >= start && d < end).length;
  return { done, days };
}
