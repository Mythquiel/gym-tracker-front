import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { DashboardGreeting } from '@/components/dashboard/DashboardGreeting';
import { StartWorkoutCta } from '@/components/dashboard/StartWorkoutCta';
import { WeeklyGoalCard } from '@/components/dashboard/WeeklyGoalCard';
import { LastWorkoutCard } from '@/components/dashboard/LastWorkoutCard';
import { FirstWorkoutCard } from '@/components/dashboard/FirstWorkoutCard';
import { PersonalRecordsWidget } from '@/components/dashboard/PersonalRecordsWidget';
import { WeeklyActivityChart } from '@/components/dashboard/WeeklyActivityChart';
import { findPersonalRecords } from '@/lib/calculations';
import { recoverPendingRepeat } from '@/components/dashboard/repeatWorkout';
import { findLastCompletedWorkout, findUnfinishedWorkout } from '@/components/dashboard/dashboardUtils';

export function Dashboard() {
  const workouts = useGymStore((s) => s.workouts);
  const { t } = useTranslation();
  // Finish a "repeat workout" that was cut off by the app being suspended or killed.
  // Only once workouts are loaded (the list is empty until the first fetch finishes, which would look like "workout gone").
  const loaded = workouts.length > 0;
  useEffect(() => { if (loaded) void recoverPendingRepeat(); }, [loaded]);
  const unfinished = useMemo(() => findUnfinishedWorkout(workouts), [workouts]);
  const last = useMemo(() => findLastCompletedWorkout(workouts), [workouts]);
  const hasRecords = useMemo(() => findPersonalRecords(workouts).length > 0, [workouts]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <DashboardGreeting />

      {!last ? (
        // New account: no zeros, no empty chart - just a way in.
        <div className="mx-auto max-w-2xl space-y-4 lg:mx-0">
          <FirstWorkoutCard />
          <StartWorkoutCta unfinished={unfinished} />
          <p className="text-center text-sm text-muted-foreground">
            <Link to="/settings" className="underline-offset-4 hover:underline">{t('dashboard.firstHint')}</Link>
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <div className="min-w-0 space-y-4">
              <WeeklyGoalCard />
              <StartWorkoutCta unfinished={unfinished} />
            </div>
            <LastWorkoutCard workout={last} />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            {hasRecords && <div className="min-w-0 lg:col-span-2"><PersonalRecordsWidget /></div>}
            <div className={hasRecords ? 'min-w-0 lg:col-span-3' : 'min-w-0 lg:col-span-5'}><WeeklyActivityChart /></div>
          </div>
        </>
      )}
    </div>
  );
}
