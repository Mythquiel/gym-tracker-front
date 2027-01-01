/** Validation of the body data behind the calorie estimate (weight in kg, height in cm, age in years). */
export interface Limits { min: number; max: number }

export const CALORIE_LIMITS = {
  weight: { min: 20, max: 400 },
  height: { min: 100, max: 250 },
  age: { min: 10, max: 100 },
} as const satisfies Record<string, Limits>;

export type BodyField = keyof typeof CALORIE_LIMITS;

/** Parses a typed number ("72,5" is fine); NaN when empty, not a number or out of range. */
export function parseInRange(text: string, { min, max }: Limits, integer: boolean): number {
  const value = Number(text.trim().replace(',', '.'));
  if (!text.trim() || !Number.isFinite(value) || value < min || value > max) return NaN;
  return integer ? Math.round(value) : Math.round(value * 10) / 10;
}

export function parseBodyField(field: BodyField, text: string): number {
  return parseInRange(text, CALORIE_LIMITS[field], field !== 'weight');
}

/**
 * Which fields show an error: a field that is invalid AND was already left once (or has an error forced by `force`).
 * Nothing is flagged while the user is still typing their first value.
 */
export function visibleFieldErrors(
  values: Record<BodyField, string>,
  touched: Partial<Record<BodyField, boolean>>,
  force = false,
): BodyField[] {
  return (Object.keys(CALORIE_LIMITS) as BodyField[]).filter(
    (field) => (force || touched[field]) && isNaN(parseBodyField(field, values[field])),
  );
}
