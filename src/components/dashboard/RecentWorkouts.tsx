import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useGymStore } from '@/store/useGymStore';
import { formatDate } from '@/lib/utils';
import { Calendar, Clock, Dumbbell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '@/i18n/useTranslation';

export function RecentWorkouts() {
  const { workouts } = useGymStore();
  const { t } = useTranslation();

  const recentWorkouts = workouts
    .filter((w) => w.completed)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  if (recentWorkouts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('dashboard.recentWorkouts')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Dumbbell className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">
              {t('dashboard.noWorkouts')}
            </p>
            <Button asChild>
              <Link to="/workouts/new">{t('dashboard.addFirst')}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>{t('dashboard.recentWorkouts')}</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/workouts">{t('dashboard.viewAll')}</Link>
        </Button>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {recentWorkouts.map((workout) => (
            <Link
              key={workout.id}
              to={`/workouts/${workout.id}`}
              className="block"
            >
              <div className="flex items-start justify-between p-3 rounded-lg hover:bg-accent transition-colors">
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="font-medium">{workout.name}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(workout.date)}
                    </span>
                    {workout.duration && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {Math.floor(workout.duration / 60)} min
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {workout.exercises.slice(0, 3).map((ex) => (
                      <Badge key={ex.id} variant="secondary" className="text-xs">
                        {ex.exercise.name}
                      </Badge>
                    ))}
                    {workout.exercises.length > 3 && (
                      <Badge variant="secondary" className="text-xs">
                        +{workout.exercises.length - 3}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
