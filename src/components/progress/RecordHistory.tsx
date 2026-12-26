import { useState } from 'react';
import { Trophy } from 'lucide-react';
import type { ProgressMetric, RecordEntry } from '@/lib/calculations';
import { useTranslation } from '@/i18n/useTranslation';
import { formatSessionValue, formatShortDate, RECORD_COLOR } from './format';

const COLLAPSED_COUNT = 5;

interface RecordHistoryProps {
  /** Newest first. */
  records: RecordEntry[];
  metric: ProgressMetric;
  weightUnit: string;
}

export function RecordHistory({ records, metric, weightUnit }: RecordHistoryProps) {
  const { t, lang } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const repsWord = t('workoutDetail.reps');
  const visible = expanded ? records : records.slice(0, COLLAPSED_COUNT);

  return (
    <div>
      <ul className="space-y-2">
        {visible.map((entry, i) => {
          const older = records[i + 1];
          const isLatest = i === 0;
          return (
            <li
              key={`${entry.session.workoutId}-${entry.session.date}-${i}`}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
              style={isLatest ? { borderLeft: `3px solid ${RECORD_COLOR}` } : undefined}
            >
              <Trophy className="h-5 w-5 shrink-0" style={{ color: RECORD_COLOR }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="whitespace-nowrap font-semibold tabular-nums">
                  {formatSessionValue(entry.session, metric, lang, weightUnit, repsWord)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatShortDate(entry.session.date, lang)}
                  {' · '}
                  {older
                    ? t('progress.recordPrevious', {
                        value: formatSessionValue(older.session, metric, lang, weightUnit, repsWord),
                      })
                    : t('progress.recordFirst')}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {records.length > COLLAPSED_COUNT && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 h-11 w-full touch-manipulation rounded-md text-sm font-medium text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {expanded ? t('progress.showFewerRecords') : t('progress.showAllRecords', { count: records.length })}
        </button>
      )}
    </div>
  );
}
