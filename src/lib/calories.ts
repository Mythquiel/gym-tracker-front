import type { Workout } from '@/types';

/**
 * Rough, deliberately conservative estimate of the calories burned in a workout.
 *
 * Method: MET values from the Compendium of Physical Activities, applied only to the part of the
 * session that is actually exercise, minus what the body burns at rest anyway ("net" calories):
 *
 *   kcal = (MET x body weight [kg] - resting kcal per hour) x hours
 *
 * Resting energy comes from the Mifflin-St Jeor equation, which is why height, age and (optionally)
 * sex are needed. Without a sex the lower (female) constant is used, so the result errs low.
 *
 * Choices that keep the number on the low side:
 * - strength work counts as 3.5 MET (the Compendium's light/moderate resistance training) even for
 *   heavy sessions, and the time counted is capped at 4 minutes per completed set, so a forgotten
 *   timer or a long break does not inflate it;
 * - cardio MET follows the speed when a distance was logged, capped at 8 because the exercise type
 *   (run, bike, rowing...) is not known, and is a flat 5 without a distance;
 * - the result is rounded down to a multiple of 5 so it does not look more exact than it is.
 *
 * It is an estimate for motivation, not a medical figure.
 */
export interface BodyData {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  sex?: 'male' | 'female' | null;
}

const STRENGTH_MET = 3.5;
const CARDIO_MET_WITHOUT_DISTANCE = 5;
const CARDIO_MET_CAP = 8;
const MAX_STRENGTH_SECONDS_PER_SET = 240;
const ESTIMATED_STRENGTH_SECONDS_PER_SET = 120;

/** Resting energy expenditure in kcal per hour (Mifflin-St Jeor). */
export function restingKcalPerHour(body: BodyData): number {
  const constant = body.sex === 'male' ? 5 : -161;
  const perDay = 10 * body.weightKg + 6.25 * body.heightCm - 5 * body.ageYears + constant;
  return Math.max(0, perDay) / 24;
}

/** MET for a cardio set from its speed; flat value when no distance was logged. */
export function cardioMet(durationSeconds: number, distanceMeters?: number): number {
  if (!distanceMeters || distanceMeters <= 0 || durationSeconds <= 0) return CARDIO_MET_WITHOUT_DISTANCE;
  const kmh = (distanceMeters / 1000) / (durationSeconds / 3600);
  let met: number;
  if (kmh < 4) met = 3.0;
  else if (kmh < 5.5) met = 3.5;
  else if (kmh < 6.5) met = 4.5;
  else if (kmh < 8) met = 6.0;
  else met = CARDIO_MET_CAP;
  return Math.min(met, CARDIO_MET_CAP);
}

/** Estimated net kcal for the workout, or null when there is nothing to base a positive figure on. */
export function estimateWorkoutCalories(workout: Workout, body: BodyData): number | null {
  const resting = restingKcalPerHour(body);
  const netPerHour = (met: number) => Math.max(0, met * body.weightKg - resting);

  let cardioSeconds = 0;
  let cardioKcal = 0;
  let strengthSets = 0;

  for (const we of workout.exercises) {
    const isCardio = we.exercise.category === 'cardio';
    for (const set of we.sets) {
      if (!set.completed) continue;
      if (isCardio) {
        const seconds = set.duration ?? 0;
        if (seconds <= 0) continue;
        cardioSeconds += seconds;
        cardioKcal += netPerHour(cardioMet(seconds, set.distance)) * (seconds / 3600);
      } else {
        strengthSets += 1;
      }
    }
  }

  if (strengthSets === 0 && cardioSeconds === 0) return null;

  // Time left for strength work once cardio is taken out of the session.
  const sessionSeconds =
    workout.duration && workout.duration > 0
      ? workout.duration
      : strengthSets * ESTIMATED_STRENGTH_SECONDS_PER_SET + cardioSeconds;
  const strengthSeconds = Math.min(
    Math.max(0, sessionSeconds - cardioSeconds),
    strengthSets * MAX_STRENGTH_SECONDS_PER_SET
  );
  const strengthKcal = netPerHour(STRENGTH_MET) * (strengthSeconds / 3600);

  const kcal = Math.floor((strengthKcal + cardioKcal) / 5) * 5;
  return kcal > 0 ? kcal : null;
}

/** Body data from the settings, or null if calories are off or something is still missing. */
export function bodyDataFromSettings(settings: {
  caloriesEnabled: boolean;
  bodyWeightKg: number | null;
  heightCm: number | null;
  ageYears: number | null;
  sex: 'male' | 'female' | null;
}): BodyData | null {
  if (!settings.caloriesEnabled) return null;
  const { bodyWeightKg, heightCm, ageYears } = settings;
  if (!bodyWeightKg || !heightCm || !ageYears) return null;
  return { weightKg: bodyWeightKg, heightCm, ageYears, sex: settings.sex };
}
