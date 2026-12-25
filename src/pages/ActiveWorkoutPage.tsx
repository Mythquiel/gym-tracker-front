import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, Clock, Pause, Play } from 'lucide-react';
import { useGymStore, flushPendingSets } from '@/store/useGymStore';
import { useTimer } from '@/hooks/useTimer';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import { ExerciseSelector } from '@/components/exercise/ExerciseSelector';
import { formatTime } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/i18n/useTranslation';

export function ActiveWorkoutPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const { getWorkout, updateWorkout, addSetToWorkoutExercise, updateSet, deleteSet, removeExerciseFromWorkout, addExerciseToWorkout } = useGymStore();
  const workout = id ? getWorkout(id) : null;
  const { seconds, isRunning, start, pause } = useTimer();

  const [finishing, setFinishing] = useState(false);

  // Start once per workout. Depending on the whole workout object would restart a paused timer
  // on every edit, because every typed digit replaces it in the store.
  const workoutId = workout?.id;
  useEffect(() => {
    if (workoutId && !workout?.completed) {
      start();
    }
  }, [workoutId]);

  // Do not lose a value typed just before leaving the page.
  useEffect(() => () => { void flushPendingSets(); }, []);

  const attempt = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch {
      toast({
        title: t('activeWorkout.actionFailed'),
        variant: 'destructive',
      });
    }
  };

  if (!workout) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">{t('activeWorkout.notFound')}</p>
        <Button onClick={() => navigate('/workouts')} className="mt-4">
          {t('activeWorkout.backToWorkouts')}
        </Button>
      </div>
    );
  }

  const totalSets = workout.exercises.reduce((total, ex) => total + ex.sets.length, 0);

  const handleFinishWorkout = async () => {
    if (totalSets === 0) {
      toast({
        title: t('activeWorkout.cannotFinish'),
        description: t('activeWorkout.doAtLeastOneSet'),
        variant: 'destructive',
      });
      return;
    }

    if (finishing) return;
    setFinishing(true);
    try {
      // Values typed in a field that is still focused must reach the server before the workout closes.
      await flushPendingSets();
      await updateWorkout(workout.id, {
        completed: true,
        duration: seconds,
      });
    } catch {
      toast({
        title: t('activeWorkout.cannotFinish'),
        description: t('activeWorkout.finishFailed'),
        variant: 'destructive',
      });
      setFinishing(false);
      return;
    }

    toast({
      title: t('activeWorkout.congrats'),
      description: t('activeWorkout.workoutFinished'),
    });

    navigate(`/workouts/${workout.id}`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24">
      <Card className="sm:sticky sm:top-0 z-20 shadow-lg">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold truncate">{workout.name}</h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {workout.exercises.length} {t('workouts.exercises')}
                </p>
              </div>
              <Badge variant="secondary" className="text-base sm:text-lg px-3 py-2 sm:px-4">
                <Clock className="h-4 w-4 mr-1 sm:mr-2" />
                {formatTime(seconds)}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="text-center">
                <div className="text-2xl sm:text-3xl font-bold">{totalSets}</div>
                <div className="text-xs text-muted-foreground">{t('activeWorkout.sets')}</div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={isRunning ? pause : start}
                  className="h-11 w-11"
                >
                  {isRunning ? (
                    <Pause className="h-5 w-5" />
                  ) : (
                    <Play className="h-5 w-5" />
                  )}
                </Button>
                <Button onClick={handleFinishWorkout} disabled={finishing} size="lg" className="hidden sm:flex">
                  <Check className="h-5 w-5 mr-2" />
                  {t('activeWorkout.finish')}
                </Button>
              </div>
            </div>

            {/* Mobile finish button */}
            <Button onClick={handleFinishWorkout} disabled={finishing} size="lg" className="sm:hidden h-12 w-full">
              <Check className="h-5 w-5 mr-2" />
              {t('activeWorkout.finishWorkout')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {workout.exercises.length === 0 ? (
          <Card className="border-2 border-dashed">
            <CardContent className="pt-6 pb-6 text-center">
              <div className="text-4xl mb-3">🏋️</div>
              <h3 className="text-lg font-semibold mb-2">{t('activeWorkout.readyToTrain')}</h3>
              <p className="text-muted-foreground mb-4">
                {t('activeWorkout.addFirstExercise')}
              </p>
              <Badge variant="secondary" className="text-sm">
                {t('activeWorkout.clickPlus')}
              </Badge>
            </CardContent>
          </Card>
        ) : (
          workout.exercises.map((workoutExercise) => (
            <ExerciseCard
              key={workoutExercise.id}
              workoutExercise={workoutExercise}
              onAddSet={() => attempt(() => addSetToWorkoutExercise(workout.id, workoutExercise.id))}
              onUpdateSet={(setId, updates) => updateSet(workout.id, workoutExercise.id, setId, updates)}
              onDeleteSet={(setId) => attempt(() => deleteSet(workout.id, workoutExercise.id, setId))}
              onRemove={() => attempt(() => removeExerciseFromWorkout(workout.id, workoutExercise.id))}
            />
          ))
        )}
      </div>

      {/* Floating Add Exercise Button */}
      <div className="workout-add-button fixed z-30">
        <ExerciseSelector
          onSelect={(exerciseId) => attempt(() => addExerciseToWorkout(workout.id, exerciseId))}
          variant="fab"
        />
      </div>
    </div>
  );
}
