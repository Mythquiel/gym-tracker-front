import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, Clock, Pause, Play } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { useWorkoutClock } from '@/hooks/useWorkoutClock';
import { useFlushSets } from '@/hooks/useFlushSets';
import { SyncIndicator } from '@/components/workout/SyncIndicator';
import { WorkoutExercises } from '@/components/workout/WorkoutExercises';
import { EmptyWorkoutDialog } from '@/components/workout/FinishDialogs';
import { isWorkoutEmpty } from '@/lib/sets';
import { formatTime } from '@/lib/utils';
import { bodyDataFromSettings, estimateWorkoutCalories } from '@/lib/calories';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/i18n/useTranslation';

export function ActiveWorkoutPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const { getWorkout, updateWorkout, deleteWorkout, removeEmptySets, settings } = useGymStore();
  const workout = id ? getWorkout(id) : null;
  // Timestamp-based: counts from the workout's creation time, so it is right after the phone slept or the page reloaded.
  const clock = useWorkoutClock(workout?.id, workout?.createdAt);
  const seconds = workout?.completed && workout.duration != null ? workout.duration : clock.seconds;
  const { flushOrConfirm, flushDialog } = useFlushSets();

  const [finishing, setFinishing] = useState(false);
  const [emptyOpen, setEmptyOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  if (!workout) {
    // The empty workout has just been deleted and we are about to navigate away: render nothing, not "not found".
    if (deleting) return null;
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
    if (finishing) return;
    setFinishing(true);
    // First save everything typed so far (a value in a field that is still focused must be in the store and on the
    // server before we judge the workout). If it cannot be saved the user chooses: retry, discard and continue, or cancel
    // (then nothing has been changed or deleted).
    if (!(await flushOrConfirm())) {
      setFinishing(false);
      return;
    }
    // Only now look at what the workout contains. Nothing with a value at all: an empty workout is never saved as finished.
    const current = useGymStore.getState().getWorkout(workout.id) ?? workout;
    if (isWorkoutEmpty(current)) {
      setDeleteFailed(false);
      setEmptyOpen(true);
      setFinishing(false);
      return;
    }
    try {
      // Sets with nothing in them are dropped (one by one); sets with values stay as they are.
      await removeEmptySets(workout.id);
    } catch {
      // The set the server refused is back on screen; nothing else was touched and the workout stays open.
      toast({ title: t('activeWorkout.cannotFinish'), description: t('activeWorkout.actionFailed'), variant: 'destructive' });
      setFinishing(false);
      return;
    }
    const finalSeconds = clock.getElapsedSeconds();
    try {
      await updateWorkout(workout.id, {
        completed: true,
        duration: finalSeconds,
      });
      clock.clear();
    } catch {
      toast({
        title: t('activeWorkout.cannotFinish'),
        description: t('activeWorkout.finishFailed'),
        variant: 'destructive',
      });
      setFinishing(false);
      return;
    }

    const body = bodyDataFromSettings(settings);
    // The saved workout (without the empty sets just removed), not the one rendered before finishing.
    const saved = useGymStore.getState().getWorkout(workout.id) ?? workout;
    const kcal = body ? estimateWorkoutCalories({ ...saved, duration: finalSeconds }, body) : null;
    toast({
      title: t('activeWorkout.congrats'),
      description:
        t('activeWorkout.workoutFinished') + (kcal ? ` ${t('calories.approx', { kcal })}` : ''),
    });

    navigate(`/workouts/${workout.id}`);
  };

  const handleDeleteEmpty = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteFailed(false);
    try {
      // The store drops the queued set writes: the sets go away with the workout.
      await deleteWorkout(workout.id);
    } catch {
      // Nothing was removed: stay here with everything as it was, and let the user try again.
      setDeleting(false);
      setDeleteFailed(true);
      toast({ title: t('emptyWorkout.deleteFailed'), variant: 'destructive' });
      return;
    }
    clock.clear();
    toast({ title: t('emptyWorkout.deleted') });
    navigate('/dashboard');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-24 sm:space-y-6">
      {/* Compact on phones: name, counts and timer on one row, pause and finish on the next. */}
      <Card className="sm:sticky sm:top-0 z-20 shadow-lg">
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-bold sm:text-2xl">{workout.name}</h1>
              <p className="truncate text-sm text-muted-foreground">
                {workout.exercises.length} {t('workouts.exercises')} · {totalSets} {t('activeWorkout.sets').toLowerCase()}
              </p>
              <SyncIndicator />
            </div>
            <Badge variant="secondary" className="shrink-0 px-3 py-1.5 text-base sm:px-4 sm:py-2 sm:text-lg">
              <Clock className="mr-1 h-4 w-4 sm:mr-2" />
              {formatTime(seconds)}
            </Badge>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={clock.isRunning ? clock.pause : clock.resume}
              aria-label={clock.isRunning ? 'Pause' : 'Start'}
              className="h-12 w-12 shrink-0"
            >
              {clock.isRunning ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </Button>
            <Button onClick={handleFinishWorkout} disabled={finishing} size="lg" className="h-12 flex-1">
              <Check className="mr-2 h-5 w-5" />
              {t('activeWorkout.finishWorkout')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <WorkoutExercises workout={workout} initiallyExpanded="last" />
      {flushDialog}
      <EmptyWorkoutDialog
        open={emptyOpen}
        busy={deleting}
        failed={deleteFailed}
        onContinue={() => setEmptyOpen(false)}
        onConfirm={handleDeleteEmpty}
      />
    </div>
  );
}
