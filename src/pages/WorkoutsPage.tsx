import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Calendar, Clock, Dumbbell, Flame } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { formatDate, formatTime } from '@/lib/utils';
import { bodyDataFromSettings, estimateWorkoutCalories } from '@/lib/calories';
import { useTranslation } from '@/i18n/useTranslation';
import { countsAsWorkout } from '@/lib/sets';

export function WorkoutsPage() {
  const { workouts, settings } = useGymStore();
  const { t } = useTranslation();

  const body = bodyDataFromSettings(settings);

  const sortedWorkouts = [...workouts]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('workouts.title')}</h1>
        <Button asChild size="lg" className="w-full sm:w-auto h-12">
          <Link to="/workouts/new">
            <Plus className="h-5 w-5 mr-2" />
            {t('workouts.new')}
          </Link>
        </Button>
      </div>

      {sortedWorkouts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Dumbbell className="h-16 w-16 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">
              {t('workouts.empty')}
            </p>
            <Button asChild>
              <Link to="/workouts/new">{t('workouts.addFirst')}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sortedWorkouts.map((workout) => {
            const kcal = countsAsWorkout(workout) && body ? estimateWorkoutCalories(workout, body) : null;
            return (
              <Link key={workout.id} to={`/workouts/${workout.id}`} className="block touch-manipulation">
                <Card className="hover:bg-accent transition-colors active:scale-[0.99]">
                  <CardContent className="pt-5 pb-5">
                    <div className="flex items-start justify-between">
                      <div className="space-y-3 min-w-0 flex-1">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <h3 className="font-semibold text-lg sm:text-xl">{workout.name}</h3>
                          {workout.completed ? (
                            <Badge variant="secondary" className="w-fit">{t('workouts.completed')}</Badge>
                          ) : (
                            <Badge variant="outline" className="w-fit">{t('workouts.inProgress')}</Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="h-4 w-4" />
                            {formatDate(workout.date)}
                          </span>
                          {workout.duration && (
                            <span className="flex items-center gap-1.5">
                              <Clock className="h-4 w-4" />
                              {formatTime(workout.duration)}
                            </span>
                          )}
                          <span className="flex items-center gap-1.5">
                            <Dumbbell className="h-4 w-4" />
                            {workout.exercises.length} {t('workouts.exercises')}
                          </span>
                          {kcal !== null && (
                            <span className="flex items-center gap-1.5">
                              <Flame className="h-4 w-4" />
                              {kcal === 0 ? '< 5 kcal' : t('calories.approx', { kcal })}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 mt-2">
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
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
