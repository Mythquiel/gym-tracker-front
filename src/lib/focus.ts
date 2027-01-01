/**
 * Moving focus by itself is only welcome where there is a hardware keyboard and a mouse. On a phone it opens the
 * on-screen keyboard, which covers the form and makes iOS scroll the page, so there the user taps the field.
 */
export function canAutoFocus(matchMedia: ((query: string) => { matches: boolean }) | undefined): boolean {
  if (!matchMedia) return false;
  return matchMedia('(hover: hover) and (pointer: fine)').matches;
}
