import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/i18n/useTranslation';
import type { Workout } from '@/types';

/** Primary action of the dashboard: start a workout, or resume the one that is still open. */
export function StartWorkoutCta({ unfinished }: { unfinished: Workout | null }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      {unfinished && (
        <p className="truncate text-sm text-muted-foreground">{t('dashboard.resumeHint', { name: unfinished.name })}</p>
      )}
      <Button asChild size="lg" className="h-14 w-full rounded-2xl text-base font-semibold shadow-none [&_svg]:size-5">
        <Link to={unfinished ? `/workouts/active/${unfinished.id}` : '/workouts/new'}>
          <Play className="fill-current" aria-hidden="true" />
          {unfinished ? t('dashboard.resumeWorkout') : t('dashboard.startWorkout')}
        </Link>
      </Button>
    </div>
  );
}
