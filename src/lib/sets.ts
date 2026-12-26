import type { Set, Workout } from '@/types';

const positive = (n: number | null | undefined): boolean => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Whether the set carries anything the user entered (weight, reps, time or distance above zero). */
export function hasSetValues(set: Pick<Set, 'weight' | 'reps' | 'duration' | 'distance'>): boolean {
  return positive(set.weight) || positive(set.reps) || positive(set.duration) || positive(set.distance);
}

/**
 * A workout is empty when no exercise has a set with any value. Exercises without sets, and sets with
 * nothing typed in, count as nothing.
 */
export function isWorkoutEmpty(workout: Pick<Workout, 'exercises'>): boolean {
  return !workout.exercises.some((ex) => ex.sets.some(hasSetValues));
}

/**
 * A workout that counts for statistics, streaks, the weekly goal and charts: finished AND not empty.
 * A finished workout without a single set with values (old data) is ignored there.
 */
export function countsAsWorkout(workout: Pick<Workout, 'completed' | 'exercises'>): boolean {
  return workout.completed && !isWorkoutEmpty(workout);
}

/** Completely empty sets (no value at all): they are deleted when the workout is finished. */
export function findEmptySets(workout: Pick<Workout, 'exercises'>): { workoutExerciseId: string; setId: string }[] {
  const empty: { workoutExerciseId: string; setId: string }[] = [];
  for (const ex of workout.exercises) {
    for (const set of ex.sets) {
      if (!hasSetValues(set)) empty.push({ workoutExerciseId: ex.id, setId: set.id });
    }
  }
  return empty;
}
