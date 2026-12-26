import { ReactNode } from 'react';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type { CardioMetrics, ExerciseSession, ProgressChange, ProgressMetric } from '@/lib/calculations';
import { formatDistanceKm } from '@/lib/exerciseFlags';
import { formatDuration } from '@/lib/utils';
import { useTranslation } from '@/i18n/useTranslation';
import {
  formatNumber,
  formatPace,
  formatPercent,
  formatSessionValue,
  formatShortDate,
  formatSpan,
} from './format';

function Tile({ label, children, sub }: { label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-base font-bold min-[380px]:text-lg leading-tight tabular-nums">{children}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

interface SummaryTilesProps {
  metric: ProgressMetric;
  /** Best session of the selected range for the metric. */
  best: ExerciseSession | null;
  /** Sessions of the selected range that carry the metric. */
  sessionCount: number;
  change: ProgressChange | null;
  /** Date of the most recent session ever (not limited to the range). */
  lastDate: string;
  weightUnit: string;
  cardio?: CardioMetrics;
}

export function SummaryTiles({ metric, best, sessionCount, change, lastDate, weightUnit, cardio }: SummaryTilesProps) {
  const { t, lang } = useTranslation();
  const repsWord = t('workoutDetail.reps');
  const km = (m: number) => formatDistanceKm(m).replace('.', lang === 'pl' ? ',' : '.');

  const spanText = change
    ? formatSpan(change.spanDays, lang, {
        days: t('progress.unitDays'),
        weeks: t('progress.unitWeeks'),
        months: t('progress.unitMonths'),
      })
    : '';
  const TrendIcon = !change || Math.abs(change.percent) < 0.05 ? Minus : change.percent > 0 ? TrendingUp : TrendingDown;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Tile
          label={t('progress.summaryCurrent')}
          sub={
            !best
              ? undefined
              : metric === 'weight' && best.oneRepMax
                ? `${t('progress.estimated1RM')}: ${formatNumber(best.oneRepMax, lang, 1)} ${weightUnit}`
                : formatShortDate(best.date, lang)
          }
        >
          {best ? formatSessionValue(best, metric, lang, weightUnit, repsWord) : '–'}
        </Tile>

        <Tile
          label={t('progress.summaryChange')}
          sub={change ? t('progress.changeOver', { span: spanText }) : t('progress.changeNotEnoughHint')}
        >
          {change ? (
            <span className={`inline-flex items-center gap-1.5 ${change.percent > 0.05 ? 'text-primary' : ''}`}>
              <TrendIcon className="h-5 w-5 shrink-0" aria-hidden />
              {formatPercent(change.percent, lang)}
            </span>
          ) : (
            <span className="text-base font-semibold text-muted-foreground">{t('progress.changeNotEnough')}</span>
          )}
        </Tile>

        <Tile label={t('progress.summarySessions')}>{sessionCount}</Tile>
        <Tile label={t('progress.summaryLast')}>{formatShortDate(lastDate, lang)}</Tile>
      </div>

      {cardio && (cardio.bestDistance || cardio.longestTime || cardio.bestPace) && (
        <div className="grid grid-cols-2 gap-3">
          {cardio.bestDistance && (
            <Tile label={t('progress.cardioBestDistance')} sub={formatShortDate(cardio.bestDistance.date, lang)}>
              {km(cardio.bestDistance.meters)}
            </Tile>
          )}
          {cardio.longestTime && (
            <Tile label={t('progress.cardioLongestTime')} sub={formatShortDate(cardio.longestTime.date, lang)}>
              {formatDuration(cardio.longestTime.seconds)}
            </Tile>
          )}
          {cardio.bestPace && (
            <Tile
              label={t('progress.cardioBestPace')}
              sub={`${formatNumber(cardio.bestPace.kmh, lang, 1)} km/h · ${formatShortDate(cardio.bestPace.date, lang)}`}
            >
              {formatPace(cardio.bestPace.secPerKm)}{' '}
              <span className="text-xs font-normal text-muted-foreground">{t('progress.paceUnit')}</span>
            </Tile>
          )}
        </div>
      )}
    </div>
  );
}
