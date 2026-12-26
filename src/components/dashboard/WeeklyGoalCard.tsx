import { useMemo } from 'react';
import { Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthContext';
import { getWeekProgress, useWeeklyGoal } from '@/lib/weeklyGoal';
import { dateLocale } from './dashboardUtils';

/** The single most important element of the dashboard (hence the only gradient): progress towards the weekly goal. */
export function WeeklyGoalCard() {
  const workouts = useGymStore((s) => s.workouts);
  const weekStartsOn = useGymStore((s) => s.settings.firstDayOfWeek);
  const { t, lang } = useTranslation();
  const { user } = useAuth();
  const [goal] = useWeeklyGoal(user?.id);
  const { done, days } = useMemo(() => getWeekProgress(workouts, weekStartsOn === 0 ? 0 : 1), [workouts, weekStartsOn]);
  const reached = done >= goal;
  const locale = dateLocale(lang);

  return (
    <Card className="surface-hero">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{t('dashboard.goalTitle')}</p>
            <p className="mt-2 flex items-baseline gap-1" aria-label={`${done}/${goal} ${t('dashboard.goalProgress')}`}>
              <span className="stat-number text-6xl" aria-hidden="true">{done}</span>
              <span className="stat-number text-3xl text-muted-foreground" aria-hidden="true">/{goal}</span>
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">{t('dashboard.goalProgress')}</p>
          </div>
          {reached && (
            <span className="mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden="true">
              <Check className="h-6 w-6" strokeWidth={3} />
            </span>
          )}
        </div>

        <ul className="grid grid-cols-7 gap-1" aria-label={t('dashboard.goalTitle')}>
          {days.map(({ date, hasWorkout, isToday }) => {
            const label = date.toLocaleDateString(locale, { weekday: 'long' });
            return (
              <li key={date.toISOString()} className="flex min-w-0 flex-col items-center gap-1.5"
                aria-label={`${label}${isToday ? ` (${t('dashboard.today')})` : ''}: ${t(hasWorkout ? 'dashboard.dayDone' : 'dashboard.dayEmpty')}`}>
                <span className={cn('text-xs font-medium uppercase', isToday ? 'text-foreground' : 'text-muted-foreground')} aria-hidden="true">
                  {date.toLocaleDateString(locale, { weekday: 'narrow' })}
                </span>
                <span aria-hidden="true"
                  className={cn(
                    'flex h-8 w-8 items-center min-[360px]:h-9 min-[360px]:w-9 justify-center rounded-full transition-colors',
                    hasWorkout ? 'bg-primary text-primary-foreground' : 'bg-secondary',
                    isToday && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
                  )}>
                  {hasWorkout && <Check className="h-4 w-4" strokeWidth={3} />}
                </span>
              </li>
            );
          })}
        </ul>

        <p className={cn('text-sm', reached ? 'font-medium text-primary' : 'text-muted-foreground')}>
          {reached ? t('dashboard.goalReached') : t('dashboard.goalLeft', { n: goal - done })}
        </p>
      </CardContent>
    </Card>
  );
}
