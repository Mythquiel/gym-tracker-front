import { describe, expect, it } from 'vitest';
import { activeFilterChips, countActiveFilters, EMPTY_FILTERS, withoutFilterValue } from './exerciseFilters';

describe('activeFilterChips', () => {
  it('is empty without filters', () => {
    expect(activeFilterChips(EMPTY_FILTERS)).toEqual([]);
  });

  it('lists every selected value in panel order and matches countActiveFilters', () => {
    const filters = {
      bodyParts: new Set(['back', 'chest']),
      equipment: new Set(['dumbbell']),
      difficulties: new Set(['beginner']),
      categories: new Set(['cardio']),
    };
    const chips = activeFilterChips(filters);
    expect(chips.map((c) => `${c.group}:${c.value}`)).toEqual([
      'bodyParts:chest',
      'bodyParts:back',
      'equipment:dumbbell',
      'difficulties:beginner',
      'categories:cardio',
    ]);
    expect(chips).toHaveLength(countActiveFilters(filters));
    expect(chips.find((c) => c.group === 'equipment')?.label).toBe('Hantle');
    expect(chips.find((c) => c.value === 'chest')?.labelKey).toBe('bodyPart.chest');
  });
});

describe('withoutFilterValue', () => {
  it('removes one value and keeps the rest', () => {
    const filters = { ...EMPTY_FILTERS, bodyParts: new Set(['chest', 'back']), equipment: new Set(['dumbbell']) };
    const next = withoutFilterValue(filters, 'bodyParts', 'chest');
    expect([...next.bodyParts]).toEqual(['back']);
    expect(next.equipment).toBe(filters.equipment);
    expect(filters.bodyParts.has('chest')).toBe(true); // not mutated
  });
});
