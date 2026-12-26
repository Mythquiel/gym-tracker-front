import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { parseISO } from 'date-fns';
import { ChevronRight, Loader2, RotateCcw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useGymStore } from '@/store/useGymStore';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/i18n/useTranslation';
import { cn } from '@/lib/utils';
import type { Workout } from '@/types';
import { dateLocale } from './dashboardUtils';
import { repeatWorkout } from './repeatWorkout';

export function LastWorkoutCard({ workout }: { workout: Workout }) {
  const { t, lang } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const allWorkouts = useGymStore((s) => s.workouts);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const stats = useMemo(() => {
    const sets = workout.exercises.reduce((sum, ex) => sum + ex.sets.filter((s) => s.completed).length, 0);
    // A record "belongs" to the workout in which that best set was logged.
    const records = useGymStore.getState().getPersonalRecords().filter((r) => r.workoutId === workout.id).length;
    return { exercises: workout.exercises.length, sets, records };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout, allWorkouts]);

  const items = [
    { key: 'ex', label: t('dashboard.statExercises'), value: String(stats.exercises) },
    { key: 'sets', label: t('dashboard.statSets'), value: String(stats.sets) },
    ...(workout.duration ? [{ key: 'time', label: t('dashboard.statDuration'), value: `${Math.max(1, Math.round(workout.duration / 60))}`, unit: t('dashboard.minutesShort') }] : []),
    ...(stats.records > 0 ? [{ key: 'pr', label: t('dashboard.statRecords'), value: String(stats.records), gold: true }] : []),
  ];

  const handleRepeat = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const newId = await repeatWorkout(workout, lang);
      // If the user already left the dashboard, the finished workout simply shows up as "Resume".
      if (mounted.current) navigate(`/workouts/active/${newId}`);
    } catch {
      toast({ title: t('toast.error'), description: t('dashboard.repeatFailed'), variant: 'destructive' });
      if (mounted.current) setBusy(false);
    }
  };

  const date = parseISO(workout.date).toLocaleDateString(dateLocale(lang), { weekday: 'short', day: 'numeric', month: 'long' });

  return (
    <Card>
      <CardContent className="space-y-5 p-5 sm:p-6">
        <Link to={`/workouts/${workout.id}`}
          className="-m-2 flex min-h-11 items-center justify-between gap-3 rounded-xl p-2 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{t('dashboard.lastWorkout')}</p>
            <p className="mt-1 truncate font-heading text-xl font-bold">{workout.name}</p>
            <p className="text-sm text-muted-foreground">{date}</p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>

        <dl className={cn('grid gap-3', items.length >= 4 ? 'grid-cols-4' : items.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
          {items.map((it) => (
            <div key={it.key} className="min-w-0">
              <dd className={cn('stat-number text-3xl', 'gold' in it && it.gold && 'text-record')}>
                {it.value}
                {'unit' in it && it.unit && <span className="ml-0.5 text-sm font-medium text-muted-foreground">{it.unit}</span>}
              </dd>
              <dt className="mt-1.5 truncate text-xs text-muted-foreground">{it.label}</dt>
            </div>
          ))}
        </dl>

        <Button variant="secondary" className="h-12 w-full rounded-xl text-sm font-medium shadow-none" onClick={handleRepeat} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
          {busy ? t('dashboard.repeating') : t('dashboard.repeatWorkout')}
        </Button>
      </CardContent>
    </Card>
  );
}
