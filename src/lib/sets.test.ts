import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import type { Set, Workout, WorkoutExercise } from '@/types';
import { countsAsWorkout, findEmptySets, hasSetValues, isWorkoutEmpty } from './sets';
import { calculateWorkoutStats, getExerciseProgress, getWeeklyWorkoutCount } from './calculations';
import { getWeekProgress } from './weeklyGoal';
import { findLastCompletedWorkout } from '@/components/dashboard/dashboardUtils';

const set = (id: string, over: Partial<Set> = {}): Set => ({ id, completed: true, ...over });
const we = (id: string, sets: Set[], category: 'strength' | 'cardio' = 'strength'): WorkoutExercise => ({
  id,
  exerciseId: 'x' + id,
  exercise: { id: 'x' + id, name: 'Ex ' + id, category, muscleGroups: [] },
  sets,
  order: 0,
});
const today = format(new Date(), 'yyyy-MM-dd'); // local day, like the app
const workout = (exercises: WorkoutExercise[], over: Partial<Workout> = {}): Workout => ({
  id: 'w', name: 'W', date: today, exercises, completed: true, duration: 3600,
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...over,
});

describe('hasSetValues', () => {
  it('is false for an empty set and for zeros', () => {
    expect(hasSetValues({})).toBe(false);
    expect(hasSetValues({ weight: 0, reps: 0 })).toBe(false);
  });
  it('is true when anything positive was entered', () => {
    expect(hasSetValues({ reps: 5 })).toBe(true);
    expect(hasSetValues({ weight: 20 })).toBe(true);
    expect(hasSetValues({ duration: 30 })).toBe(true);
    expect(hasSetValues({ distance: 500 })).toBe(true);
  });
});

describe('isWorkoutEmpty', () => {
  it('is empty without exercises, without sets, with empty sets or with zeros only', () => {
    expect(isWorkoutEmpty({ exercises: [] })).toBe(true);
    expect(isWorkoutEmpty({ exercises: [we('a', [])] })).toBe(true);
    expect(isWorkoutEmpty({ exercises: [we('a', [set('1'), set('2', { weight: 0, reps: 0 })])] })).toBe(true);
  });
  it('is not empty as soon as one set in any exercise has a value', () => {
    expect(isWorkoutEmpty({ exercises: [we('a', [set('1', { reps: 3 })])] })).toBe(false);
    expect(isWorkoutEmpty({ exercises: [we('a', []), we('b', [set('1')]), we('c', [set('2', { duration: 600 })], 'cardio')] })).toBe(false);
  });
});

describe('findEmptySets', () => {
  it('lists only the sets with no value, with their exercise', () => {
    const w = workout([
      we('a', [set('1', { reps: 5 }), set('2'), set('3', { weight: 0 })]),
      we('b', [set('4', { distance: 1000 }), set('5')], 'cardio'),
    ]);
    expect(findEmptySets(w)).toEqual([
      { workoutExerciseId: 'a', setId: '2' },
      { workoutExerciseId: 'a', setId: '3' },
      { workoutExerciseId: 'b', setId: '5' },
    ]);
  });
  it('is empty when every set has values', () => {
    expect(findEmptySets(workout([we('a', [set('1', { reps: 5 })])]))).toEqual([]);
  });
});

describe('finished workouts without any set values do not count in statistics', () => {
  const empty = workout([we('a', [set('1'), set('2')]), we('b', [])], { id: 'empty' });
  const real = workout([we('a', [set('3', { weight: 50, reps: 5 })])], { id: 'real' });

  it('countsAsWorkout', () => {
    expect(countsAsWorkout(empty)).toBe(false);
    expect(countsAsWorkout(real)).toBe(true);
    expect(countsAsWorkout({ ...real, completed: false })).toBe(false);
  });
  it('stats and streaks', () => {
    expect(calculateWorkoutStats([empty]).totalWorkouts).toBe(0);
    expect(calculateWorkoutStats([empty]).currentStreak).toBe(0);
    expect(calculateWorkoutStats([empty]).longestStreak).toBe(0);
    expect(calculateWorkoutStats([empty, real]).totalWorkouts).toBe(1);
    expect(calculateWorkoutStats([empty, real]).currentStreak).toBe(1);
  });
  it('weekly goal and its day dots', () => {
    const week = getWeekProgress([empty], 1);
    expect(week.done).toBe(0);
    expect(week.days.some((d) => d.hasWorkout)).toBe(false);
    expect(getWeekProgress([empty, real], 1).done).toBe(1);
  });
  it('workouts-per-week chart', () => {
    expect(getWeeklyWorkoutCount([empty], 2).reduce((n, w) => n + w.count, 0)).toBe(0);
    expect(getWeeklyWorkoutCount([empty, real], 2).reduce((n, w) => n + w.count, 0)).toBe(1);
  });
  it('progress ignores them', () => {
    const bare = workout([we('a', [set('1')])], { id: 'bare' });
    expect(getExerciseProgress([bare], 'xa')).toBeNull();
  });
  it('the dashboard "last workout" skips an empty finished one', () => {
    const newerEmpty = { ...empty, date: today };
    const older = { ...real, date: '2020-01-01' };
    expect(findLastCompletedWorkout([newerEmpty, older])?.id).toBe('real');
    expect(findLastCompletedWorkout([newerEmpty])).toBeNull();
  });
});
