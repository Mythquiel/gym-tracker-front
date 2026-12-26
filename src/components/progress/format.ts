import { format as formatDateFns, parseISO } from 'date-fns';
import { pl } from 'date-fns/locale/pl';
import { enUS } from 'date-fns/locale/en-US';
import type { Locale } from 'date-fns';
import type { ExerciseSession, ProgressMetric } from '@/lib/calculations';
import { formatDistanceKm } from '@/lib/exerciseFlags';
import { formatDuration } from '@/lib/utils';

export type Lang = 'pl' | 'en';

/** Gold accent for records. `--record` may be defined by the design tokens; this falls back to #F4C66C. */
export const RECORD_COLOR = 'hsl(var(--record, 41 87% 70%))';
/** Text colour that stays readable on the gold background in both themes. */
export const ON_RECORD_COLOR = 'hsl(41 60% 12%)';

export function dateLocale(lang: Lang): Locale {
  return lang === 'pl' ? pl : enUS;
}

/** "24 gru 2026" / "24 Dec 2026". */
export function formatShortDate(date: string, lang: Lang): string {
  return formatDateFns(parseISO(date), 'd MMM yyyy', { locale: dateLocale(lang) });
}

/** "24 grudnia 2026" / "December 24, 2026". */
export function formatLongDate(date: string | number, lang: Lang): string {
  const d = typeof date === 'string' ? parseISO(date) : new Date(date);
  return lang === 'pl'
    ? formatDateFns(d, 'd MMMM yyyy', { locale: pl })
    : formatDateFns(d, 'MMMM d, yyyy', { locale: enUS });
}

/** 62.5 -> "62,5" (pl) / "62.5" (en); 45 -> "45"; 66.25 keeps both decimals (1.25 kg plates). */
export function formatNumber(value: number, lang: Lang, maxFractionDigits = 2): string {
  return value.toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-US', { maximumFractionDigits: maxFractionDigits });
}

/** 330 s/km -> "5:30". */
export function formatPace(secPerKm: number): string {
  const total = Math.round(secPerKm);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** "one|few|many" strings picked by the language's plural rules (en: one|other). */
export function pluralWord(forms: string, count: number, lang: Lang): string {
  const [one, few = one, many = few] = forms.split('|');
  const category = new Intl.PluralRules(lang === 'pl' ? 'pl-PL' : 'en-US').select(count);
  if (category === 'one') return one;
  if (category === 'few') return few;
  return many;
}

/** "{n} {unit}" for a span of days: days below 2 weeks, weeks below ~4 months, months above. */
export function formatSpan(
  spanDays: number,
  lang: Lang,
  units: { days: string; weeks: string; months: string }
): string {
  if (spanDays < 14) {
    const n = Math.max(1, spanDays);
    return `${n} ${pluralWord(units.days, n, lang)}`;
  }
  if (spanDays < 120) {
    const n = Math.round(spanDays / 7);
    return `${n} ${pluralWord(units.weeks, n, lang)}`;
  }
  const n = Math.round(spanDays / 30.4);
  return `${n} ${pluralWord(units.months, n, lang)}`;
}

export function formatPercent(percent: number, lang: Lang): string {
  const rounded = Math.round(percent * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(rounded), lang, 1)}%`;
}

/** Display text of a session's value, e.g. "45 kg × 8", "5.25 km", "1h 2m". */
export function formatSessionValue(
  session: ExerciseSession,
  metric: ProgressMetric,
  lang: Lang,
  weightUnit: string,
  repsWord: string
): string {
  switch (metric) {
    case 'weight':
      return `${formatNumber(session.weight ?? 0, lang)} ${weightUnit} × ${session.reps ?? 0}`;
    case 'reps':
      return `${session.bestReps ?? 0} ${repsWord}`;
    case 'distance':
      return formatDistanceKm(session.distance ?? 0).replace('.', lang === 'pl' ? ',' : '.');
    case 'time':
      return formatDuration(session.duration ?? 0);
  }
}
