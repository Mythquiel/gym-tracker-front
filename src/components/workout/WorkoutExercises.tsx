import { useEffect, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import { ExerciseSelector } from '@/components/exercise/ExerciseSelector';
import { useGymStore, flushPendingSets } from '@/store/useGymStore';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/i18n/useTranslation';
import type { Workout } from '@/types';

interface WorkoutExercisesProps {
  workout: Workout;
  /** Which exercises start opened: the one being worked on, or none (a past workout opens on demand). */
  initiallyExpanded: 'last' | 'none';
}

/**
 * The list of exercises with sets, shared by the active workout and the workout editor.
 * Adding an exercise opens it and scrolls it into view; the others shrink to a one-line
 * summary and can be opened again with a tap.
 */
export function WorkoutExercises({ workout, initiallyExpanded }: WorkoutExercisesProps) {
  const { toast } = useToast();
  const { t } = useTranslation();
  const {
    addSetToWorkoutExercise,
    updateSet,
    deleteSet,
    removeExerciseFromWorkout,
    addExerciseToWorkout,
  } = useGymStore();

  const [expanded, setExpanded] = useState<string[]>(() => {
    const last = workout.exercises[workout.exercises.length - 1];
    return initiallyExpanded === 'last' && last ? [last.id] : [];
  });
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const scrollTimer = useRef<number>();

  // Do not lose a value typed just before leaving the page.
  useEffect(() => () => { void flushPendingSets(); }, []);
  useEffect(() => () => window.clearTimeout(scrollTimer.current), []);

  useEffect(() => {
    if (!scrollTarget) return;
    const el = document.getElementById(`we-${scrollTarget}`);
    if (!el) return;
    // Let the dialog finish closing and the other cards shrink before measuring the position.
    scrollTimer.current = window.setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
    setScrollTarget(null);
  }, [scrollTarget, workout.exercises.length]);

  const attempt = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch {
      toast({ title: t('activeWorkout.actionFailed'), variant: 'destructive' });
    }
  };

  const toggle = (id: string) =>
    setExpanded((open) => (open.includes(id) ? open.filter((x) => x !== id) : [...open, id]));

  const handleAddExercise = (exerciseId: string) =>
    attempt(async () => {
      const newId = await addExerciseToWorkout(workout.id, exerciseId);
      setExpanded([newId]);
      setScrollTarget(newId);
    });

  return (
    <>
      <div className="space-y-4">
        {workout.exercises.length === 0 ? (
          <Card className="border-2 border-dashed">
            <CardContent className="pb-6 pt-6 text-center">
              <div className="mb-3 text-4xl">{'\u{1F3CB}\uFE0F'}</div>
              <h3 className="mb-2 text-lg font-semibold">{t('activeWorkout.readyToTrain')}</h3>
              <p className="mb-4 text-muted-foreground">{t('activeWorkout.addFirstExercise')}</p>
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
              expanded={expanded.includes(workoutExercise.id)}
              onToggle={() => toggle(workoutExercise.id)}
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
        <ExerciseSelector onSelect={handleAddExercise} variant="fab" />
      </div>
    </>
  );
}
