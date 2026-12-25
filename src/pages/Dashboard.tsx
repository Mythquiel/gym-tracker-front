import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatsOverview } from '@/components/dashboard/StatsOverview';
import { RecentWorkouts } from '@/components/dashboard/RecentWorkouts';
import { WeeklyActivityChart } from '@/components/dashboard/WeeklyActivityChart';
import { PersonalRecordsWidget } from '@/components/dashboard/PersonalRecordsWidget';
import { useTranslation } from '@/i18n/useTranslation';

export function Dashboard() {
  const { t } = useTranslation();

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold">Dashboard</h1>
        <Button asChild size="lg" className="w-full sm:w-auto h-12">
          <Link to="/workouts/new">
            <Plus className="h-5 w-5 mr-2" />
            {t('dashboard.newWorkout')}
          </Link>
        </Button>
      </div>

      <StatsOverview />

      <div className="grid gap-6 lg:grid-cols-2">
        <RecentWorkouts />
        <PersonalRecordsWidget />
      </div>

      <WeeklyActivityChart />
    </div>
  );
}
