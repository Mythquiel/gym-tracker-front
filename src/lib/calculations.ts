import { Workout, Set, PersonalRecord, WorkoutStats, ExerciseProgress } from '@/types';
import { differenceInCalendarDays, differenceInDays, startOfDay, startOfWeek, endOfWeek, parseISO, subMonths } from 'date-fns';
import type { Exercise } from '@/types';
import { countsAsWorkout } from '@/lib/sets';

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
  // A finished workout without a single set with values (old data) does not count anywhere.
  const completedWorkouts = workouts.filter(countsAsWorkout);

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
    .filter(countsAsWorkout)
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

// ---------------------------------------------------------------------------
// S6 progress: per-session exercise stats (strength, reps-only, cardio, timed)
// ---------------------------------------------------------------------------

/** What the progress screen measures for an exercise. */
export type ProgressMetric = 'weight' | 'reps' | 'distance' | 'time';
export type ProgressRange = '1M' | '3M' | '6M' | '1Y' | 'ALL';

/** One workout's worth of completed sets for one exercise. Only `completed` sets are counted. */
export interface ExerciseSession {
  date: string;
  workoutId: string;
  setCount: number;
  /** Best set by estimated 1RM (sets with weight and reps). */
  weight?: number;
  reps?: number;
  oneRepMax?: number;
  /** Most reps in a single set (any weight, including bodyweight). */
  bestReps?: number;
  /** Total distance in metres (sum of sets). */
  distance?: number;
  /** Total time in seconds (sum of sets). */
  duration?: number;
  /** Seconds per km over the sets that have both distance and duration. */
  paceSecPerKm?: number;
}

function compareSessions(a: { date: string; createdAt: string }, b: { date: string; createdAt: string }): number {
  return parseISO(a.date).getTime() - parseISO(b.date).getTime() || a.createdAt.localeCompare(b.createdAt);
}

/**
 * Chronological sessions (oldest first) of an exercise from completed workouts.
 * A session needs at least one completed set that carries any data (weight+reps, reps, time or distance).
 */
export function getExerciseSessions(
  workouts: Workout[],
  exerciseId: string
): { exercise: Exercise | null; sessions: ExerciseSession[] } {
  let exercise: Exercise | null = null;
  const sessions: ExerciseSession[] = [];

  workouts
    .filter(w => countsAsWorkout(w) && w.exercises.some(e => e.exerciseId === exerciseId))
    .sort(compareSessions)
    .forEach(workout => {
      workout.exercises
        .filter(e => e.exerciseId === exerciseId)
        .forEach(we => {
          exercise = we.exercise ?? exercise;
          const sets = we.sets.filter(s => s.completed);
          const session: ExerciseSession = { date: workout.date, workoutId: workout.id, setCount: 0 };

          let bestOneRm = 0;
          let distance = 0;
          let duration = 0;
          let paceDistance = 0;
          let paceDuration = 0;
          sets.forEach(set => {
            let counted = false;
            if (set.weight && set.reps) {
              const oneRm = calculateOneRepMax(set.weight, set.reps);
              if (oneRm > bestOneRm) {
                bestOneRm = oneRm;
                session.weight = set.weight;
                session.reps = set.reps;
                session.oneRepMax = oneRm;
              }
              counted = true;
            }
            if (set.reps) {
              session.bestReps = Math.max(session.bestReps ?? 0, set.reps);
              counted = true;
            }
            if (set.distance && set.distance > 0) {
              distance += set.distance;
              counted = true;
            }
            if (set.duration && set.duration > 0) {
              duration += set.duration;
              counted = true;
            }
            if (set.distance && set.distance > 0 && set.duration && set.duration > 0) {
              paceDistance += set.distance;
              paceDuration += set.duration;
            }
            if (counted) session.setCount++;
          });

          if (session.setCount === 0) return;
          if (distance > 0) session.distance = distance;
          if (duration > 0) session.duration = duration;
          if (paceDistance > 0) session.paceSecPerKm = paceDuration / (paceDistance / 1000);
          sessions.push(session);
        });
    });

  return { exercise, sessions };
}

/** Which metric to chart for an exercise (cardio -> distance/time, strength -> weight, ...). Null if no data at all. */
export function getProgressMetric(
  exercise: Pick<Exercise, 'category'> | null,
  sessions: ExerciseSession[]
): ProgressMetric | null {
  const any = (f: (s: ExerciseSession) => unknown) => sessions.some(f);
  if (exercise?.category === 'cardio') {
    if (any(s => s.distance)) return 'distance';
    if (any(s => s.duration)) return 'time';
    if (any(s => s.bestReps)) return 'reps';
    return null;
  }
  if (any(s => s.oneRepMax)) return 'weight';
  if (any(s => s.bestReps)) return 'reps';
  if (any(s => s.duration)) return 'time';
  if (any(s => s.distance)) return 'distance';
  return null;
}

/** The comparable number of a session for a metric (1RM for weight). Undefined if the session has none. */
export function sessionValue(session: ExerciseSession, metric: ProgressMetric): number | undefined {
  switch (metric) {
    case 'weight': return session.oneRepMax;
    case 'reps': return session.bestReps;
    case 'distance': return session.distance;
    case 'time': return session.duration;
  }
}

/** Sessions that carry a value for the metric. */
export function sessionsWithMetric(sessions: ExerciseSession[], metric: ProgressMetric): ExerciseSession[] {
  return sessions.filter(s => sessionValue(s, metric) !== undefined);
}

/** Earliest day included in a range (start of day), or null for "all". Calendar months back from `now`. */
export function getRangeStart(range: ProgressRange, now: Date = new Date()): Date | null {
  const months = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12, ALL: 0 }[range];
  return months ? startOfDay(subMonths(now, months)) : null;
}

/** Sessions that fall within the range (start inclusive; future-dated sessions are kept). */
export function filterSessionsByRange(
  sessions: ExerciseSession[],
  range: ProgressRange,
  now: Date = new Date()
): ExerciseSession[] {
  const start = getRangeStart(range, now);
  if (!start) return sessions;
  return sessions.filter(s => parseISO(s.date).getTime() >= start.getTime());
}

export interface ProgressChange {
  /** Relative change of the first vs last session value in the range, in %. */
  percent: number;
  /** Calendar days between the first and the last session. */
  spanDays: number;
  from: number;
  to: number;
}

/**
 * Change between the first and the last session of the (already range-filtered) list.
 * Null if < 2 sessions, if they all fall on the same day (nothing to compare over time) or the baseline is 0.
 */
export function calculateProgressChange(
  sessions: ExerciseSession[],
  metric: ProgressMetric
): ProgressChange | null {
  const valid = sessionsWithMetric(sessions, metric);
  if (valid.length < 2) return null;
  const first = valid[0];
  const last = valid[valid.length - 1];
  const from = sessionValue(first, metric)!;
  const to = sessionValue(last, metric)!;
  const spanDays = differenceInCalendarDays(parseISO(last.date), parseISO(first.date));
  if (from <= 0 || spanDays < 1) return null;
  return { percent: ((to - from) / from) * 100, spanDays, from, to };
}

export interface RecordEntry {
  session: ExerciseSession;
  value: number;
  /** Value of the previous record, undefined for the very first one. */
  previous?: number;
}

/**
 * Every session that beat all earlier sessions (strictly), newest first.
 * The first session counts as the first record. Use ALL sessions here, not a range-filtered list.
 */
export function getRecordHistory(sessions: ExerciseSession[], metric: ProgressMetric): RecordEntry[] {
  const records: RecordEntry[] = [];
  let best = 0;
  sessionsWithMetric(sessions, metric).forEach(session => {
    const value = sessionValue(session, metric)!;
    if (value > best) {
      records.push({ session, value, previous: records.length ? best : undefined });
      best = value;
    }
  });
  return records.reverse();
}

export interface CardioMetrics {
  bestDistance?: { meters: number; date: string };
  longestTime?: { seconds: number; date: string };
  /** Fastest pace; speed is derived from it. */
  bestPace?: { secPerKm: number; kmh: number; date: string };
}

/** Best distance, longest time and fastest pace over the sessions (pass all, or a range-filtered list). */
export function getCardioMetrics(sessions: ExerciseSession[]): CardioMetrics {
  const result: CardioMetrics = {};
  sessions.forEach(s => {
    if (s.distance && (!result.bestDistance || s.distance > result.bestDistance.meters)) {
      result.bestDistance = { meters: s.distance, date: s.date };
    }
    if (s.duration && (!result.longestTime || s.duration > result.longestTime.seconds)) {
      result.longestTime = { seconds: s.duration, date: s.date };
    }
    if (s.paceSecPerKm && (!result.bestPace || s.paceSecPerKm < result.bestPace.secPerKm)) {
      result.bestPace = { secPerKm: s.paceSecPerKm, kmh: 3600 / s.paceSecPerKm, date: s.date };
    }
  });
  return result;
}

/** Session with the highest value for the metric (the latest one on ties). */
export function getBestSession(sessions: ExerciseSession[], metric: ProgressMetric): ExerciseSession | null {
  let best: ExerciseSession | null = null;
  let bestValue = -Infinity;
  sessions.forEach(s => {
    const v = sessionValue(s, metric);
    if (v !== undefined && v >= bestValue) {
      best = s;
      bestValue = v;
    }
  });
  return best;
}

export interface ProgressView {
  /** Sessions with a value for the metric, all time. */
  all: ExerciseSession[];
  /** `all` limited to the range. */
  inRange: ExerciseSession[];
  /** Record history of the metric, all time, newest first. */
  records: RecordEntry[];
  change: ProgressChange | null;
  /** Best session of the range. */
  best: ExerciseSession | null;
  /** Cardio metrics over ALL sessions of the range, whatever metric is displayed (time-only sessions count too). */
  cardio: CardioMetrics;
}

/** Everything the progress screen shows for one metric and range. Pass the unfiltered sessions of the exercise. */
export function getProgressView(
  sessions: ExerciseSession[],
  metric: ProgressMetric,
  range: ProgressRange,
  now: Date = new Date()
): ProgressView {
  const all = sessionsWithMetric(sessions, metric);
  const inRange = filterSessionsByRange(all, range, now);
  return {
    all,
    inRange,
    records: getRecordHistory(all, metric),
    change: calculateProgressChange(inRange, metric),
    best: getBestSession(inRange, metric),
    cardio: getCardioMetrics(filterSessionsByRange(sessions, range, now)),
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
      return workoutDate >= weekStart && workoutDate <= weekEnd && countsAsWorkout(w);
    }).length;

    weeklyData.push({
      week: weekStart.toLocaleDateString('pl-PL', { month: 'short', day: 'numeric' }),
      count,
    });
  }

  return weeklyData;
}
