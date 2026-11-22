import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dumbbell, TrendingUp, Award, Calendar } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { calculateWorkoutStats } from '@/lib/calculations';

export function StatsOverview() {
  const { workouts } = useGymStore();
  const stats = calculateWorkoutStats(workouts);

  const statCards = [
    {
      title: 'Wszystkie Treningi',
      value: stats.totalWorkouts,
      icon: Dumbbell,
      description: 'Ukończone sesje',
    },
    {
      title: 'Średnia Tygodniowa',
      value: stats.averageWorkoutsPerWeek.toFixed(1),
      icon: Calendar,
      description: 'Treningów na tydzień',
    },
    {
      title: 'Obecna Passa',
      value: stats.currentStreak,
      icon: TrendingUp,
      description: 'Dni z rzędu',
    },
    {
      title: 'Najdłuższa Passa',
      value: stats.longestStreak,
      icon: Award,
      description: 'Rekord',
    },
  ];

  return (
    <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title} className="touch-manipulation">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-xs sm:text-sm font-medium">
                {stat.title}
              </CardTitle>
              <Icon className="h-5 w-5 sm:h-4 sm:w-4 text-muted-foreground flex-shrink-0" />
            </CardHeader>
            <CardContent>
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
