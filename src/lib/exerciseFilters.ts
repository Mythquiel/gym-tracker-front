import type { Exercise } from '@/types';
import { EQUIPMENT_FILTER_GROUPS } from '@/lib/translations';

/**
 * Whether the user's exercise preferences (Settings -> hidden body parts / equipment) hide this exercise.
 *
 * Cardio exercises belong to the "Cardio" body part. Their anatomical body part (full body, legs, core)
 * is not what the user switched off when they kept "Cardio" visible, so only the "cardio" entry decides
 * for them. Otherwise hiding "Full body" would silently remove nearly all cardio, and the Cardio filter
 * would show nothing.
 */
export function isHiddenByPreferences(
  exercise: Exercise,
  hiddenBodyParts: string[],
  hiddenEquipment: string[]
): boolean {
  if (exercise.category === 'cardio') {
    if (hiddenBodyParts.includes('cardio')) return true;
  } else if (exercise.bodyPart && hiddenBodyParts.includes(exercise.bodyPart)) {
    return true;
  }

  if (hiddenEquipment.length > 0) {
    const eq = exercise.equipment || [];
    return hiddenEquipment.some((hv) => {
      const group = EQUIPMENT_FILTER_GROUPS.find((g) => g.value === hv);
      if (!group) return false;
      if (hv === 'none') return eq.length === 0 || eq.every((e) => e === 'none');
      return eq.length > 0 && eq.every((e) => group.keys.includes(e));
    });
  }
  return false;
}
