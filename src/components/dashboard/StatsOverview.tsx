import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dumbbell, TrendingUp, Award, Calendar } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { calculateWorkoutStats } from '@/lib/calculations';
import { useTranslation } from '@/i18n/useTranslation';

export function StatsOverview() {
  const { workouts } = useGymStore();
  const stats = calculateWorkoutStats(workouts);
  const { t } = useTranslation();

  const statCards = [
    {
      title: t('dashboard.allWorkouts'),
      value: stats.totalWorkouts,
      icon: Dumbbell,
      description: t('dashboard.completedSessions'),
    },
    {
      title: t('dashboard.weeklyAverage'),
      value: stats.averageWorkoutsPerWeek.toFixed(1),
      icon: Calendar,
      description: t('dashboard.workoutsPerWeek'),
    },
    {
      title: t('dashboard.currentStreak'),
      value: stats.currentStreak,
      icon: TrendingUp,
      description: t('dashboard.daysInRow'),
    },
    {
      title: t('dashboard.longestStreak'),
      value: stats.longestStreak,
      icon: Award,
      description: t('dashboard.record'),
    },
  ];

  return (
    <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title} className="touch-manipulation">
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 p-3 pb-2 sm:p-6 sm:pb-3">
              <CardTitle className="text-xs sm:text-sm font-medium leading-snug">
                {stat.title}
              </CardTitle>
              <Icon className="h-5 w-5 sm:h-4 sm:w-4 text-muted-foreground flex-shrink-0" />
            </CardHeader>
            <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
              <div className="text-3xl sm:text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {stat.description}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
