import { useMemo, useState } from 'react';
import { ChevronRight, Trophy } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useGymStore } from '@/store/useGymStore';
import {
  getExerciseSessions,
  getProgressMetric,
  getProgressView,
  type ProgressMetric,
  type ProgressRange,
} from '@/lib/calculations';
import { useTranslation } from '@/i18n/useTranslation';
import { cn } from '@/lib/utils';
import { RangeChips, loadSavedRange, saveRange } from '@/components/progress/RangeChips';
import { SummaryTiles } from '@/components/progress/SummaryTiles';
import { ProgressChart, type ChartView } from '@/components/progress/ProgressChart';
import { RecordHistory } from '@/components/progress/RecordHistory';
import { OneRmInfo } from '@/components/progress/OneRmInfo';
import { countsAsWorkout, hasSetValues } from '@/lib/sets';
import {
  formatNumber,
  formatShortDate,
  ON_RECORD_COLOR,
  RECORD_COLOR,
} from '@/components/progress/format';

const RECORDS_COLLAPSED_COUNT = 6;

function EmptyNote({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="space-y-3 py-6 text-center">
      <p className="text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

export function ProgressPage() {
  const { workouts, exercises, getPersonalRecords, settings } = useGymStore();
  const { t, lang } = useTranslation();
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [range, setRangeState] = useState<ProgressRange>(loadSavedRange);
  const [cardioView, setCardioView] = useState<'distance' | 'time'>('distance');
  const [showAllRecords, setShowAllRecords] = useState(false);

  const setRange = (next: ProgressRange) => {
    setRangeState(next);
    saveRange(next);
  };

  const personalRecords = useMemo(
    () => [...getPersonalRecords()].sort((a, b) => b.date.localeCompare(a.date)),
    [getPersonalRecords, workouts]
  );

  // Exercises that have been performed in a completed workout, A-Z, plus the most recently performed one.
  const { performedExercises, latestExerciseId } = useMemo(() => {
    const lastDate = new Map<string, string>();
    workouts
      .filter(countsAsWorkout)
      .forEach((w) =>
        w.exercises.forEach((we) => {
          if (!we.sets.some(hasSetValues)) return; // an exercise without any logged set was not performed
          const prev = lastDate.get(we.exerciseId);
          if (!prev || w.date > prev) lastDate.set(we.exerciseId, w.date);
        })
      );
    const performed = exercises
      .filter((e) => lastDate.has(e.id))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
    let latest = '';
    let latestDate = '';
    performed.forEach((e) => {
      const d = lastDate.get(e.id)!;
      if (d > latestDate) {
        latestDate = d;
        latest = e.id;
      }
    });
    return { performedExercises: performed, latestExerciseId: latest };
  }, [workouts, exercises, lang]);

  const activeId = performedExercises.some((e) => e.id === selectedExerciseId)
    ? selectedExerciseId
    : latestExerciseId;

  const details = useMemo(() => {
    if (!activeId) return null;
    const { exercise, sessions } = getExerciseSessions(workouts, activeId);
    const primary = getProgressMetric(exercise, sessions);
    if (!primary) return null;
    // Cardio with distance can also be viewed by time; then every figure on screen follows the time metric.
    const hasTimeView = primary === 'distance' && sessions.some((s) => s.duration);
    const metric: ProgressMetric = hasTimeView && cardioView === 'time' ? 'time' : primary;
    const isCardio = exercise?.category === 'cardio';
    const view = getProgressView(sessions, metric, range);
    const lastDate = sessions[sessions.length - 1].date;
    return { metric, hasTimeView, lastDate, ...view, cardio: isCardio ? view.cardio : undefined };
  }, [workouts, activeId, range, cardioView]);

  const weightUnit = settings.weightUnit;
  const selectExercise = (id: string) => {
    setSelectedExerciseId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderDetails = () => {
    if (!activeId) return null;

    if (!details) {
      return (
        <Card>
          <CardContent className="pt-6">
            <EmptyNote>{t('progress.emptyNoSets')}</EmptyNote>
          </CardContent>
        </Card>
      );
    }

    const { metric, hasTimeView, lastDate, all, inRange, records, change, cardio, best } = details;
    const recordSessions = new Set(records.map((r) => r.session));
    const chartView: ChartView = metric;
    const chartTitle =
      chartView === 'weight'
        ? t('progress.chartWeight')
        : chartView === 'reps'
          ? t('progress.chartReps')
          : chartView === 'distance'
            ? t('progress.chartDistance')
            : t('progress.chartTime');

    if (inRange.length === 0) {
      return (
        <Card>
          <CardContent className="pt-6">
            <EmptyNote
              action={
                <button
                  type="button"
                  onClick={() => setRange('ALL')}
                  className="h-11 touch-manipulation rounded-md border border-input px-4 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {t('progress.emptyShowAll')}
                </button>
              }
            >
              {t('progress.emptyNoneInRange', { date: formatShortDate(lastDate, lang) })}
            </EmptyNote>
          </CardContent>
        </Card>
      );
    }

    return (
      <>
        <SummaryTiles
          metric={metric}
          best={best}
          sessionCount={inRange.length}
          change={change}
          lastDate={lastDate}
          weightUnit={weightUnit}
          cardio={cardio}
        />

        {inRange.length >= 2 ? (
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <CardTitle className="text-base">{chartTitle}</CardTitle>
              {chartView === 'weight' && <OneRmInfo />}
              {hasTimeView && (
                <div role="radiogroup" aria-label={chartTitle} className="flex gap-1.5">
                  {(['distance', 'time'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={chartView === v}
                      onClick={() => setCardioView(v)}
                      className={cn(
                        'h-11 touch-manipulation rounded-md border px-3 text-sm font-medium',
                        chartView === v
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input hover:bg-accent'
                      )}
                    >
                      {t(v === 'distance' ? 'progress.toggleDistance' : 'progress.toggleTime')}
                    </button>
                  ))}
                </div>
              )}
            </CardHeader>
            <CardContent className="px-2 sm:px-6">
              <ProgressChart view={chartView} sessions={inRange} records={recordSessions} weightUnit={weightUnit} />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="pt-6">
              <EmptyNote>{all.length === 1 ? t('progress.emptyOneSession') : t('progress.emptyOneInRange')}</EmptyNote>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-5 w-5" style={{ color: RECORD_COLOR }} aria-hidden />
              {t('progress.recordHistory')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RecordHistory records={records} metric={metric} weightUnit={weightUnit} />
          </CardContent>
        </Card>
      </>
    );
  };

  const visibleRecords = showAllRecords ? personalRecords : personalRecords.slice(0, RECORDS_COLLAPSED_COUNT);

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
      <h1 className="text-2xl font-bold sm:text-3xl">{t('progress.title')}</h1>

      {performedExercises.length > 0 ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{t('progress.exerciseProgress')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select value={activeId} onValueChange={setSelectedExerciseId}>
                <SelectTrigger>
                  <SelectValue placeholder={t('progress.selectExercise')} />
                </SelectTrigger>
                <SelectContent>
                  {performedExercises.map((exercise) => (
                    <SelectItem key={exercise.id} value={exercise.id}>
                      {exercise.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <RangeChips value={range} onChange={setRange} />
            </CardContent>
          </Card>

          {renderDetails()}
        </>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">{t('progress.doFirstWorkoutsProgress')}</p>
          </CardContent>
        </Card>
      )}

      {(personalRecords.length > 0 || performedExercises.length === 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-5 w-5" style={{ color: RECORD_COLOR }} aria-hidden />
              {t('progress.allRecords')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {personalRecords.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">{t('progress.doFirstWorkouts')}</p>
            ) : (
              <>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {visibleRecords.map((record) => (
                    <li key={record.exerciseId} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => selectExercise(record.exerciseId)}
                        aria-label={t('progress.openExercise', { name: record.exerciseName })}
                        className="flex min-h-[44px] w-full touch-manipulation items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        style={{ borderLeft: `3px solid ${RECORD_COLOR}` }}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{record.exerciseName}</p>
                          <p className="text-xs text-muted-foreground">{formatShortDate(record.date, lang)}</p>
                        </div>
                        <span
                          className="shrink-0 rounded-full px-2.5 py-1 text-sm font-bold tabular-nums"
                          style={{ backgroundColor: RECORD_COLOR, color: ON_RECORD_COLOR }}
                        >
                          {formatNumber(record.weight, lang)} {weightUnit} × {record.reps}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                {personalRecords.length > RECORDS_COLLAPSED_COUNT && (
                  <button
                    type="button"
                    onClick={() => setShowAllRecords((v) => !v)}
                    className="mt-2 h-11 w-full touch-manipulation rounded-md text-sm font-medium text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {showAllRecords
                      ? t('progress.showFewerRecords')
                      : t('progress.showAllRecords', { count: personalRecords.length })}
                  </button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
