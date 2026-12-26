import type { Exercise } from '@/types';
import { translateMuscle } from '@/lib/translations';

/**
 * Lower-case, strip diacritics and Polish letters, turn punctuation into single spaces.
 * "Łyżka" -> "lyzka", "Pull-Up" -> "pull up", "Martwy ciąg" -> "martwy ciag".
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    // ł/Ł do not decompose with NFD, the rest of the Polish letters (ąćęńóśźż) do.
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Small two-way synonym table (already normalized, a prefix is enough: "podciag" finds "podciąganie").
 * A query word that equals a key (or a phrase) is also searched as each of its alternatives.
 * English names exist in `nameEn`, this mostly helps custom exercises and Polish phrasing.
 */
const SYNONYM_GROUPS: string[][] = [
  ['bench', 'lawce', 'lawka'],
  ['bench press', 'wyciskanie na lawce', 'wyciskanie sztangi'],
  ['squat', 'przysiad'],
  ['deadlift', 'martwy ciag'],
  ['pull up', 'pullup', 'chin up', 'podciaganie'],
  ['push up', 'pushup', 'pompka', 'pompki'],
  ['row', 'wioslowanie'],
  ['curl', 'uginanie'],
  ['press', 'wyciskanie'],
  ['lunge', 'wykrok', 'wypad'],
  ['plank', 'deska'],
  ['fly', 'flye', 'rozpietki'],
  ['crunch', 'spiecie'],
  ['dip', 'dipy', 'poreczach'],
  ['shrug', 'szrugsy', 'wzruszanie'],
  ['lateral raise', 'unoszenie bokiem'],
  ['hip thrust', 'unoszenie bioder'],
  ['calf raise', 'wspiecia na palce'],
  ['dumbbell', 'hantle', 'hantlami'],
  ['barbell', 'sztanga', 'sztangi'],
  ['cable', 'wyciag', 'wyciagu'],
  ['abs', 'brzuch', 'brzucha'],
  ['glutes', 'posladki', 'posladkow'],
  ['legs', 'nogi', 'nog'],
  ['back', 'plecy', 'plecow'],
  ['chest', 'klatka', 'klatki'],
  ['shoulders', 'barki', 'barkow'],
];

const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    const others = group.filter((g) => g !== term);
    SYNONYMS.set(term, [...(SYNONYMS.get(term) ?? []), ...others]);
  }
}

/** Words/phrases a query part may stand for: itself plus its synonyms. */
function alternatives(part: string): string[] {
  return [part, ...(SYNONYMS.get(part) ?? [])];
}

/**
 * Turn the typed text into groups that must ALL match (AND), each group matching if ANY of its
 * alternatives is found (OR). The whole phrase is tried as a synonym key first ("pull up"), then
 * every word on its own ("wyciskanie lawka").
 */
export function parseQuery(query: string): string[][] {
  const normalized = normalizeText(query);
  if (!normalized) return [];
  const words = normalized.split(' ');
  const groups: string[][] = [];

  let i = 0;
  while (i < words.length) {
    // Longest phrase starting here that is a known synonym key (up to 3 words).
    let matched = false;
    for (let len = Math.min(3, words.length - i); len >= 2; len--) {
      const phrase = words.slice(i, i + len).join(' ');
      if (SYNONYMS.has(phrase)) {
        groups.push(alternatives(phrase));
        i += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    groups.push(alternatives(words[i]));
    i += 1;
  }
  return groups;
}

/**
 * Whether every group has at least one alternative in `haystack` (a normalized string).
 * Parts are matched anywhere inside a word ("ciag" finds "martwy ciag", "bell" finds "dumbbell"),
 * except very short ones ("up", "na", "row"), which must start a word so they do not match "upper", "narrow".
 */
export function matchesQuery(haystack: string, groups: string[][]): boolean {
  const padded = ` ${haystack}`;
  for (const group of groups) {
    let found = false;
    for (const alt of group) {
      if (alt.length <= SHORT_PART ? padded.includes(` ${alt}`) : padded.includes(alt)) {
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

const SHORT_PART = 3;

const haystackCache = new WeakMap<Exercise, string>();

/**
 * The normalized text an exercise is searched in: Polish and English name plus muscle names.
 * Cached per exercise object. Invariant: nothing in it depends on the UI language (muscle names are always
 * the Polish ones), so the cache needs no language key; if that changes, key the cache by language.
 */
export function exerciseSearchText(exercise: Exercise): string {
  let cached = haystackCache.get(exercise);
  if (cached === undefined) {
    cached = normalizeText(
      [exercise.name, exercise.nameEn ?? '', ...exercise.muscleGroups.map(translateMuscle)].join(' ')
    );
    haystackCache.set(exercise, cached);
  }
  return cached;
}

/**
 * Build a reusable predicate for a query. A blank query matches everything; a query that has text but
 * nothing searchable in it ("??", Cyrillic) matches nothing, instead of silently showing the whole list.
 */
export function createExerciseMatcher(query: string): (exercise: Exercise) => boolean {
  const groups = parseQuery(query);
  if (groups.length === 0) return query.trim() === '' ? () => true : () => false;
  return (exercise) => matchesQuery(exerciseSearchText(exercise), groups);
}

export function matchesExerciseSearch(exercise: Exercise, query: string): boolean {
  return createExerciseMatcher(query)(exercise);
}
