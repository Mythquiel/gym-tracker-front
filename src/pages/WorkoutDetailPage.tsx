import { useParams, useNavigate, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Calendar, Clock, Pencil, Trash2 } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { formatDate, formatDuration, formatTime, formatWeight } from '@/lib/utils';
import { bodyDataFromSettings, estimateWorkoutCalories } from '@/lib/calories';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { formatDistanceKm } from '@/lib/exerciseFlags';
import { CardioBadge } from '@/components/exercise/CardioBadge';
import { translateMuscle } from '@/lib/translations';
import { useTranslation } from '@/i18n/useTranslation';
import { countsAsWorkout } from '@/lib/sets';

export function WorkoutDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getWorkout, deleteWorkout, settings } = useGymStore();
  const workout = id ? getWorkout(id) : null;
  const { t } = useTranslation();

  if (!workout) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">{t('workoutDetail.notFound')}</p>
        <Button onClick={() => navigate('/workouts')} className="mt-4">
          {t('workoutDetail.backToWorkouts')}
        </Button>
      </div>
    );
  }

  const completedSets = workout.exercises.reduce(
    (total, ex) => total + ex.sets.filter((s) => s.completed).length,
    0
  );

  const body = bodyDataFromSettings(settings);
  const showCalories = countsAsWorkout(workout) && body !== null;
  const kcal = showCalories ? estimateWorkoutCalories(workout, body) : null;
  // A very short workout rounds down to 0; say so instead of hiding the figure.
  const kcalText = kcal === null ? '—' : kcal === 0 ? '< 5 kcal' : t('calories.approx', { kcal });

  const handleDelete = async () => {
    await deleteWorkout(workout.id);
    navigate('/workouts');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/workouts')}
          aria-label={t('workoutDetail.backToWorkouts')}
          className="h-11 w-11 shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="line-clamp-2 min-w-0 flex-1 break-words text-xl font-bold sm:text-3xl">{workout.name}</h1>
        <Button
          variant="outline"
          size="icon"
          onClick={() => navigate(`/workouts/${workout.id}/edit`)}
          aria-label={t('workoutDetail.edit')}
          className="h-11 w-11 shrink-0"
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="icon" aria-label={t('workoutDetail.delete')} className="h-11 w-11 shrink-0">
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('workoutDetail.confirmDelete')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('workoutDetail.deleteWarning')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete}>{t('common.delete')}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>{formatDate(workout.date)}</span>
            </div>
            {workout.duration && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>{formatTime(workout.duration)}</span>
              </div>
            )}
            <div>
              {workout.completed ? (
                <Badge variant="secondary">{t('workouts.completed')}</Badge>
              ) : (
                <Badge variant="outline">{t('workouts.inProgress')}</Badge>
              )}
            </div>
          </div>

          {workout.notes && (
            <p className="mt-4 whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">
              <span className="font-medium">{t('workoutDetail.notes')}: </span>
              {workout.notes}
            </p>
          )}

          <Separator className="my-4" />

          <div className={`grid gap-2 text-center sm:gap-4 ${showCalories ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div>
              <div className="text-xl sm:text-2xl font-bold">{workout.exercises.length}</div>
              <div className="text-sm text-muted-foreground">{t('workoutDetail.exercises')}</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-bold">{completedSets}</div>
              <div className="text-sm text-muted-foreground">{t('workoutDetail.sets')}</div>
            </div>
            {showCalories && (
              <div>
                <div className="text-xl sm:text-2xl font-bold">{kcalText}</div>
                <div className="text-sm text-muted-foreground">{t('calories.label')}</div>
              </div>
            )}
          </div>
          {workout.completed && settings.caloriesEnabled && !body && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              {t('calories.missingData')}{' '}
              <Link to="/settings" className="font-medium text-foreground underline">
                {t('calories.openSettings')}
              </Link>
            </p>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">{t('workoutDetail.exercisesSection')}</h2>
        {workout.exercises.map((workoutExercise) => (
          <Card key={workoutExercise.id}>
            <CardHeader>
              <div className="flex gap-4 items-start">
                {workoutExercise.exercise.imageUrl && (
                  <img
                    src={workoutExercise.exercise.imageUrl}
                    alt={workoutExercise.exercise.name}
                    className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg">
                    {workoutExercise.exercise.name}
                  </CardTitle>
                  <div className="flex flex-wrap gap-1 mt-2">
                    <CardioBadge exercise={workoutExercise.exercise} className="text-xs" />
                    {workoutExercise.exercise.muscleGroups.map((muscle) => (
                      <Badge key={muscle} variant="secondary" className="text-xs">
                        {translateMuscle(muscle)}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {workoutExercise.sets.map((set, index) => (
                  <div
                    key={set.id}
                    className="flex items-center justify-between gap-2 p-2 sm:p-4 rounded-lg border-2 bg-card"
                  >
                    {/* A single cardio entry (one run) needs no set number. */}
                    {!(workoutExercise.exercise.category === 'cardio' && workoutExercise.sets.length === 1) && (
                      <span className="text-sm sm:text-base font-bold w-6 sm:w-12 shrink-0">#{index + 1}</span>
                    )}
                    <div className="flex flex-wrap items-center gap-3 sm:gap-6 min-w-0 flex-1 justify-center">
                      {set.weight && (
                        <div className="text-center">
                          <div className="text-xl sm:text-2xl font-bold">
                            {set.weight}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {settings.weightUnit}
                          </div>
                        </div>
                      )}
                      {set.reps && (
                        <div className="text-center">
                          <div className="text-xl sm:text-2xl font-bold">
                            {set.reps}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t('workoutDetail.reps')}
                          </div>
                        </div>
                      )}
                      {set.distance && (
                        <div className="text-center">
                          <div className="text-xl sm:text-2xl font-bold">
                            {formatDistanceKm(set.distance)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t('workoutDetail.distance')}
                          </div>
                        </div>
                      )}
                      {set.duration && (
                        <div className="text-center">
                          <div className="text-xl sm:text-2xl font-bold">
                            {formatDuration(set.duration)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t('setInput.duration')}
                          </div>
                        </div>
                      )}
                    </div>
                    {set.completed && (
                      <Badge variant="default" className="text-sm font-bold">
                        {t('workoutDetail.completed')}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
