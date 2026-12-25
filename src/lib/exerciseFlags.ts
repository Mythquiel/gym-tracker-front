import type { Exercise } from '@/types';

// Cardio equipment on which a distance is normally read off or logged.
const DISTANCE_EQUIPMENT = ['treadmill', 'bicycle', 'stationary_bike', 'air_bike', 'rower', 'ski_erg', 'elliptical'];
// Cardio without equipment where distance is meaningful (by the English name in the exercise data).
const DISTANCE_NAMES = ['running', 'walking'];

/**
 * Whether a distance field makes sense for the exercise: running, walking, cycling, rowing and similar.
 * Not for burpees, jump rope, battle ropes, stair climber (floors, not distance) and the like.
 * Custom cardio exercises get it too, since there is no way to tell what they are.
 */
export function hasDistance(exercise: Pick<Exercise, 'category' | 'equipment' | 'nameEn' | 'isCustom'>): boolean {
  if (exercise.category !== 'cardio') return false;
  if (exercise.isCustom) return true;
  if ((exercise.equipment ?? []).some((e) => DISTANCE_EQUIPMENT.includes(e))) return true;
  return DISTANCE_NAMES.includes((exercise.nameEn ?? '').toLowerCase());
}

/** 5000 -> "5 km", 850 -> "0.85 km", 5250 -> "5.25 km". */
export function formatDistanceKm(meters: number): string {
  const km = Math.round(meters / 10) / 100;
  return `${km} km`;
}
