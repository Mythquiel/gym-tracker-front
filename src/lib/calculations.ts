import { Workout, Set, PersonalRecord, WorkoutStats, ExerciseProgress } from '@/types';
import { differenceInCalendarDays, differenceInDays, startOfDay, startOfWeek, endOfWeek, parseISO } from 'date-fns';

/**
 * Calculate one-rep max using Brzycki formula
 * 1RM = weight × (36 / (37 - reps))
 */
export function calculateOneRepMax(weight: number, reps: number): number {
  if (reps === 1) return weight;
  if (reps > 36) return weight; // Formula not accurate for high reps
  return weight * (36 / (37 - reps));
}

/**
 * Calculate total volume for a set (weight × reps)
 */
export function calculateSetVolume(set: Set): number {
  if (!set.weight || !set.reps) return 0;
  return set.weight * set.reps;
}

/**
 * Calculate total volume for a workout
 */
export function calculateWorkoutVolume(workout: Workout): number {
  return workout.exercises.reduce((total, exercise) => {
    const exerciseVolume = exercise.sets
      .filter(set => set.completed)
      .reduce((sum, set) => sum + calculateSetVolume(set), 0);
    return total + exerciseVolume;
  }, 0);
}

/**
 * Find personal records for each exercise
 */
export function findPersonalRecords(workouts: Workout[]): PersonalRecord[] {
  const recordsMap = new Map<string, PersonalRecord>();

  workouts.forEach(workout => {
    workout.exercises.forEach(exercise => {
      exercise.sets
        .filter(set => set.completed && set.weight && set.reps)
        .forEach(set => {
          const oneRepMax = calculateOneRepMax(set.weight!, set.reps!);
          const existing = recordsMap.get(exercise.exerciseId);

          if (!existing || oneRepMax > calculateOneRepMax(existing.weight, existing.reps)) {
            recordsMap.set(exercise.exerciseId, {
              exerciseId: exercise.exerciseId,
              exerciseName: exercise.exercise.name,
              weight: set.weight!,
              reps: set.reps!,
              date: workout.date,
              workoutId: workout.id,
            });
          }
        });
    });
  });

  return Array.from(recordsMap.values());
}

/**
 * Calculate workout statistics
 */
export function calculateWorkoutStats(workouts: Workout[]): WorkoutStats {
  const completedWorkouts = workouts.filter(w => w.completed);

  // Total volume
  const totalVolume = completedWorkouts.reduce(
    (sum, workout) => sum + calculateWorkoutVolume(workout),
    0
  );

  // Total duration
  const totalDuration = completedWorkouts.reduce(
    (sum, workout) => sum + (workout.duration || 0),
    0
  );

  // Calculate streaks
  const sortedDates = completedWorkouts
    .map(w => parseISO(w.date))
    .sort((a, b) => b.getTime() - a.getTime()); // Most recent first

  // Streaks are counted in calendar days; several workouts on one day count once.
  // (No `new Set` here: this file imports the `Set` workout type, which shadows the global.)
  const uniqueDays = sortedDates
    .map(d => startOfDay(d).getTime())
    .sort((a, b) => b - a) // Most recent first
    .filter((day, i, all) => i === 0 || day !== all[i - 1]);

  let longestStreak = 0;
  let run = 0;
  let currentStreak = 0;
  uniqueDays.forEach((day, i) => {
    run = i > 0 && differenceInCalendarDays(uniqueDays[i - 1], day) === 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
  });
  // The current streak is alive only if the latest workout was today or yesterday; otherwise it is 0.
  if (uniqueDays.length > 0 && differenceInCalendarDays(new Date(), uniqueDays[0]) <= 1) {
    currentStreak = 1;
    while (
      currentStreak < uniqueDays.length &&
      differenceInCalendarDays(uniqueDays[currentStreak - 1], uniqueDays[currentStreak]) === 1
    ) {
      currentStreak++;
    }
  }

  // Most frequent exercises
  const exerciseCount = new Map<string, { name: string; count: number }>();
  completedWorkouts.forEach(workout => {
    workout.exercises.forEach(exercise => {
      const existing = exerciseCount.get(exercise.exerciseId);
      if (existing) {
        existing.count++;
      } else {
        exerciseCount.set(exercise.exerciseId, {
          name: exercise.exercise.name,
          count: 1,
        });
      }
    });
  });

  const mostFrequentExercises = Array.from(exerciseCount.entries())
    .map(([id, data]) => ({
      exerciseId: id,
      exerciseName: data.name,
      count: data.count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Average workouts per week
  const oldestWorkout = sortedDates[sortedDates.length - 1];
  const newestWorkout = sortedDates[0];
  const totalWeeks = oldestWorkout && newestWorkout
    ? Math.max(1, differenceInDays(newestWorkout, oldestWorkout) / 7)
    : 1;
  const averageWorkoutsPerWeek = completedWorkouts.length / totalWeeks;

  return {
    totalWorkouts: completedWorkouts.length,
    totalVolume,
    currentStreak,
    longestStreak,
    averageWorkoutsPerWeek,
    totalDuration,
    mostFrequentExercises,
  };
}

/**
 * Get exercise progress data for charts
 */
export function getExerciseProgress(
  workouts: Workout[],
  exerciseId: string
): ExerciseProgress | null {
  const relevantWorkouts = workouts
    .filter(w => w.completed)
    .filter(w => w.exercises.some(e => e.exerciseId === exerciseId))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (relevantWorkouts.length === 0) return null;

  const exerciseName = relevantWorkouts[0].exercises.find(
    e => e.exerciseId === exerciseId
  )?.exercise.name || '';

  const dataPoints = relevantWorkouts.map(workout => {
    const exercise = workout.exercises.find(e => e.exerciseId === exerciseId)!;
    const bestSet = exercise.sets
      .filter(s => s.completed && s.weight && s.reps)
      .reduce((best, current) => {
        const currentMax = calculateOneRepMax(current.weight!, current.reps!);
        const bestMax = best ? calculateOneRepMax(best.weight!, best.reps!) : 0;
        return currentMax > bestMax ? current : best;
      }, null as Set | null);

    if (!bestSet || !bestSet.weight || !bestSet.reps) {
      return null;
    }

    const volume = exercise.sets
      .filter(s => s.completed)
      .reduce((sum, set) => sum + calculateSetVolume(set), 0);

    return {
      date: workout.date,
      weight: bestSet.weight,
      reps: bestSet.reps,
      volume,
      oneRepMax: calculateOneRepMax(bestSet.weight, bestSet.reps),
    };
  }).filter(Boolean) as ExerciseProgress['dataPoints'];

  return {
    exerciseId,
    exerciseName,
    dataPoints,
  };
}

/**
 * Get weekly workout count for the last N weeks
 */
export function getWeeklyWorkoutCount(workouts: Workout[], weeks: number = 12): {
  week: string;
  count: number;
}[] {
  const now = new Date();
  const weeklyData: { week: string; count: number }[] = [];

  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = startOfWeek(new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000), {
      weekStartsOn: 1,
    });
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });

    const count = workouts.filter(w => {
      const workoutDate = parseISO(w.date);
      return workoutDate >= weekStart && workoutDate <= weekEnd && w.completed;
    }).length;

    weeklyData.push({
      week: weekStart.toLocaleDateString('pl-PL', { month: 'short', day: 'numeric' }),
      count,
    });
  }

  return weeklyData;
}
