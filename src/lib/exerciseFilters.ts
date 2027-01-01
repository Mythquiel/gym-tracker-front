import type { Exercise } from '@/types';
import { EQUIPMENT_FILTER_GROUPS } from '@/lib/translations';
import type { TranslationKey } from '@/i18n/translations';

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

/** The multi-select filters of the library and the exercise picker. Within one group the values are OR-ed, groups are AND-ed. */
export interface ExerciseFilters {
  bodyParts: ReadonlySet<string>;
  equipment: ReadonlySet<string>;
  difficulties: ReadonlySet<string>;
  /** strength / cardio / flexibility; used by the picker. */
  categories: ReadonlySet<string>;
}

export const EMPTY_FILTERS: ExerciseFilters = {
  bodyParts: new Set(),
  equipment: new Set(),
  difficulties: new Set(),
  categories: new Set(),
};

export function countActiveFilters(filters: ExerciseFilters): number {
  return filters.bodyParts.size + filters.equipment.size + filters.difficulties.size + filters.categories.size;
}

export function toggleInSet(set: ReadonlySet<string>, value: string): Set<string> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

const GLUTE_MUSCLES = ['gluteus_maximus', 'gluteus_medius', 'gluteus_minimus'];

function matchesBodyParts(exercise: Exercise, selected: ReadonlySet<string>): boolean {
  if (selected.size === 0) return true;
  return (
    (!!exercise.bodyPart && selected.has(exercise.bodyPart)) ||
    (selected.has('cardio') && exercise.category === 'cardio') ||
    (selected.has('glutes') && exercise.muscleGroups.some((m) => GLUTE_MUSCLES.includes(m)))
  );
}

function matchesEquipment(exercise: Exercise, selected: ReadonlySet<string>): boolean {
  if (selected.size === 0) return true;
  const equipment = exercise.equipment || [];
  for (const value of selected) {
    const group = EQUIPMENT_FILTER_GROUPS.find((g) => g.value === value);
    if (!group) continue;
    if (value === 'none') {
      if (equipment.length === 0 || equipment.every((e) => e === 'none')) return true;
    } else if (equipment.some((e) => group.keys.includes(e))) {
      return true;
    }
  }
  return false;
}

export function matchesFilters(exercise: Exercise, filters: ExerciseFilters): boolean {
  return (
    matchesBodyParts(exercise, filters.bodyParts) &&
    matchesEquipment(exercise, filters.equipment) &&
    (filters.difficulties.size === 0 || (!!exercise.difficulty && filters.difficulties.has(exercise.difficulty))) &&
    (filters.categories.size === 0 || filters.categories.has(exercise.category))
  );
}

export const BODY_PART_OPTIONS: { value: string; key: TranslationKey }[] = [
  { value: 'chest', key: 'bodyPart.chest' },
  { value: 'back', key: 'bodyPart.back' },
  { value: 'shoulders', key: 'bodyPart.shoulders' },
  { value: 'upper_arms', key: 'bodyPart.arms' },
  { value: 'forearms', key: 'bodyPart.forearms' },
  { value: 'upper_legs', key: 'bodyPart.legs' },
  { value: 'glutes', key: 'bodyPart.glutes' },
  { value: 'lower_legs', key: 'bodyPart.calves' },
  { value: 'core', key: 'bodyPart.abs' },
  { value: 'full_body', key: 'bodyPart.fullBody' },
  { value: 'cardio', key: 'bodyPart.cardio' },
];

/** The body parts shown as quick chips above the list; the rest is in the filter panel. */
export const QUICK_BODY_PARTS = ['chest', 'back', 'shoulders', 'upper_arms', 'upper_legs', 'core', 'glutes', 'cardio'];

export const DIFFICULTY_OPTIONS: { value: string; key: TranslationKey }[] = [
  { value: 'beginner', key: 'difficulty.beginner' },
  { value: 'intermediate', key: 'difficulty.intermediate' },
  { value: 'advanced', key: 'difficulty.advanced' },
];

export const CATEGORY_OPTIONS: { value: string; key: TranslationKey }[] = [
  { value: 'strength', key: 'category.strength' },
  { value: 'cardio', key: 'category.cardio' },
  { value: 'flexibility', key: 'category.stretching' },
];

export const EQUIPMENT_OPTIONS = EQUIPMENT_FILTER_GROUPS.filter((g) => g.value !== 'all');

export type FilterGroup = keyof ExerciseFilters;

/** One active filter value, as shown in the compact filter bar. `labelKey` is a translation key, `label` a ready-made label. */
export interface ActiveFilterChip {
  group: FilterGroup;
  value: string;
  labelKey?: TranslationKey;
  label?: string;
}

/** Every selected filter value in panel order (body part, equipment, level, type). */
export function activeFilterChips(filters: ExerciseFilters): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];
  for (const o of BODY_PART_OPTIONS) {
    if (filters.bodyParts.has(o.value)) chips.push({ group: 'bodyParts', value: o.value, labelKey: o.key });
  }
  for (const o of EQUIPMENT_OPTIONS) {
    if (filters.equipment.has(o.value)) chips.push({ group: 'equipment', value: o.value, label: o.label });
  }
  for (const o of DIFFICULTY_OPTIONS) {
    if (filters.difficulties.has(o.value)) chips.push({ group: 'difficulties', value: o.value, labelKey: o.key });
  }
  for (const o of CATEGORY_OPTIONS) {
    if (filters.categories.has(o.value)) chips.push({ group: 'categories', value: o.value, labelKey: o.key });
  }
  return chips;
}

/** The filters without one value (the other groups keep their identity). */
export function withoutFilterValue(filters: ExerciseFilters, group: FilterGroup, value: string): ExerciseFilters {
  const next = new Set(filters[group]);
  next.delete(value);
  return { ...filters, [group]: next };
}
