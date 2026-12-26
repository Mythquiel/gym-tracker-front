import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { format as formatDateFns, parseISO, startOfDay } from 'date-fns';
import type { ExerciseSession } from '@/lib/calculations';
import { useTranslation } from '@/i18n/useTranslation';
import { dateLocale, formatLongDate, formatNumber, RECORD_COLOR } from './format';

export type ChartView = 'weight' | 'reps' | 'distance' | 'time';

interface Row {
  ts: number;
  primary: number;
  secondary?: number;
  weight?: number;
  reps?: number;
  isRecord: boolean;
}

interface ProgressChartProps {
  view: ChartView;
  /** Sessions of the selected range, oldest first. Needs >= 2 to be worth drawing. */
  sessions: ExerciseSession[];
  /** Sessions that set a record (object identity with the entries of `sessions`). */
  records: Set<ExerciseSession>;
  weightUnit: string;
}

const HALF_DAY = 43_200_000;
const AXIS_TICK = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };

function toRow(s: ExerciseSession, view: ChartView, isRecord: boolean): Row | null {
  const ts = startOfDay(parseISO(s.date)).getTime();
  switch (view) {
    case 'weight':
      return s.weight && s.oneRepMax
        ? { ts, primary: s.weight, secondary: s.oneRepMax, weight: s.weight, reps: s.reps, isRecord }
        : null;
    case 'reps':
      return s.bestReps ? { ts, primary: s.bestReps, isRecord } : null;
    case 'distance':
      return s.distance ? { ts, primary: Math.round((s.distance / 1000) * 100) / 100, isRecord } : null;
    case 'time':
      return s.duration ? { ts, primary: Math.round((s.duration / 60) * 10) / 10, isRecord } : null;
  }
}

/** Evenly spaced day ticks that never repeat the same label. */
function buildTicks(min: number, max: number, count: number): number[] {
  if (min === max) return [min];
  const ticks: number[] = [];
  for (let i = 0; i < count; i++) ticks.push(Math.round(min + ((max - min) * i) / (count - 1)));
  return ticks;
}

export function ProgressChart({ view, sessions, records, weightUnit }: ProgressChartProps) {
  const { t, lang } = useTranslation();
  const locale = dateLocale(lang);

  const rows = useMemo(
    () =>
      sessions
        .map((s) => toRow(s, view, records.has(s)))
        .filter((r): r is Row => r !== null),
    [sessions, view, records]
  );

  if (rows.length < 2) return null;

  const min = rows[0].ts;
  const max = rows[rows.length - 1].ts;
  const spanDays = (max - min) / 86_400_000;
  const dateFmt = spanDays > 300 ? 'LLL yy' : 'd MMM';
  const tickFmt = (ts: number) => formatDateFns(new Date(ts), dateFmt, { locale });
  const tickCount = spanDays < 3 ? 2 : spanDays < 14 ? 3 : 4;
  const ticks = buildTicks(min, max, tickCount).filter(
    (tick, i, all) => i === 0 || tickFmt(tick) !== tickFmt(all[i - 1])
  );

  const primaryName =
    view === 'weight'
      ? `${t('progress.weight')} (${weightUnit})`
      : view === 'reps'
        ? t('progress.seriesReps')
        : view === 'distance'
          ? t('progress.seriesDistance')
          : t('progress.seriesTime');

  const dot = (color: string) =>
    function Dot(props: { cx?: number; cy?: number; payload?: Row; index?: number }) {
      const { cx, cy, payload, index } = props;
      if (cx === undefined || cy === undefined) return <g key={index} />;
      return payload?.isRecord ? (
        <circle key={index} cx={cx} cy={cy} r={6} fill={RECORD_COLOR} stroke="hsl(var(--background))" strokeWidth={2} />
      ) : (
        <circle key={index} cx={cx} cy={cy} r={3} fill={color} />
      );
    };

  return (
    <div className="w-full" style={{ height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
          <XAxis
            dataKey="ts"
            type="number"
            scale="time"
            domain={min === max ? [min - HALF_DAY, max + HALF_DAY] : [min, max]}
            ticks={ticks}
            tickFormatter={tickFmt}
            tick={AXIS_TICK}
            padding={{ left: 8, right: 8 }}
          />
          <YAxis
            width={44}
            tick={AXIS_TICK}
            domain={['auto', 'auto']}
            tickFormatter={(v: number) => formatNumber(v, lang, view === 'distance' ? 2 : 1)}
            allowDecimals={view !== 'reps'}
          />
          <Tooltip
            cursor={{ stroke: 'hsl(var(--border))' }}
            content={({ active, payload }) => {
              const row = active && payload?.length ? (payload[0].payload as Row) : null;
              if (!row) return null;
              return (
                <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
                  <p className="font-medium">{formatLongDate(row.ts, lang)}</p>
                  {view === 'weight' ? (
                    <>
                      <p>
                        {formatNumber(row.weight ?? 0, lang)} {weightUnit} × {row.reps}
                      </p>
                      <p className="text-muted-foreground">
                        {t('progress.estimated1RM')}: {formatNumber(row.secondary ?? 0, lang, 1)} {weightUnit}
                      </p>
                    </>
                  ) : (
                    <p>
                      {primaryName}: {formatNumber(row.primary, lang, 2)}
                    </p>
                  )}
                  {row.isRecord && (
                    <p className="mt-1 font-semibold" style={{ color: RECORD_COLOR }}>
                      ★ {t('progress.recordBadge')}
                    </p>
                  )}
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            type="monotone"
            dataKey="primary"
            name={primaryName}
            stroke="hsl(var(--primary))"
            strokeWidth={2}
            dot={dot('hsl(var(--primary))')}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
          />
          {view === 'weight' && (
            <Line
              type="monotone"
              dataKey="secondary"
              name={t('progress.estimated1RM')}
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
