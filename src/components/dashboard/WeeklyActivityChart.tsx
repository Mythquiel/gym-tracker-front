import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useGymStore } from '@/store/useGymStore';
import { getWeeklyWorkoutCount } from '@/lib/calculations';
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useTranslation } from '@/i18n/useTranslation';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function WeeklyActivityChart() {
  const workouts = useGymStore((s) => s.workouts);
  const weeklyData = useMemo(() => getWeeklyWorkoutCount(workouts, 12), [workouts]);
  const { t } = useTranslation();
  const maxCount = Math.max(...weeklyData.map((d) => d.count), 0);
  // Whole-number axis: ticks 0..max (at least 0..1), never 0.5 / 1.5.
  const ticks = Array.from({ length: Math.max(maxCount, 1) + 1 }, (_, i) => i);
  const step = Math.ceil(ticks.length / 5);
  const yTicks = ticks.filter((v) => v % step === 0);

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="font-heading text-lg">{t('dashboard.weeklyActivity')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('dashboard.weeklyActivityDesc')}</p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={weeklyData} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis
              dataKey="week"
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={16}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            />
            <YAxis
              allowDecimals={false}
              ticks={yTicks}
              domain={[0, yTicks[yTicks.length - 1]]}
              tickLine={false}
              axisLine={false}
              width={40}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: 'hsl(var(--accent))', opacity: 0.5 }}
              formatter={(value) => [value, t('nav.workouts')]}
              contentStyle={{
                backgroundColor: 'hsl(var(--popover))',
                color: 'hsl(var(--popover-foreground))',
                border: 'none',
                borderRadius: '0.75rem',
              }}
              labelStyle={{ color: 'hsl(var(--muted-foreground))' }}
              itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={!reducedMotion()}>
              {weeklyData.map((_, i) => (
                // The current week is solid, earlier weeks are quieter.
                <Cell key={i} fill={i === weeklyData.length - 1 ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.45)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
