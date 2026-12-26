import { useEffect, useRef, useState } from 'react';
import { Dumbbell, Plus } from 'lucide-react';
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
    exercises,
  } = useGymStore();

  const [expanded, setExpanded] = useState<string[]>(() => {
    const last = workout.exercises[workout.exercises.length - 1];
    return initiallyExpanded === 'last' && last ? [last.id] : [];
  });
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const scrollTimer = useRef<number>();

  // Do not lose a value typed just before leaving the page.
  useEffect(() => () => { flushPendingSets().catch(() => {}); }, []);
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
      // Cardio is one entry (time, distance), so it starts with its fields ready instead of an empty "sets" list.
      if (exercises.find((e) => e.id === exerciseId)?.category === 'cardio') {
        await addSetToWorkoutExercise(workout.id, newId);
      }
      setExpanded([newId]);
      setScrollTarget(newId);
    });

  return (
    <>
      <div className="space-y-4">
        {workout.exercises.length === 0 ? (
          // The whole card opens the exercise picker, as the + button at the bottom does.
          <ExerciseSelector
            onSelect={handleAddExercise}
            trigger={
              <button
                type="button"
                className="block w-full rounded-xl border-2 border-dashed bg-card p-6 text-center transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Dumbbell className="mx-auto mb-3 h-10 w-10 text-primary" aria-hidden="true" />
                <h3 className="mb-2 text-lg font-semibold">{t('activeWorkout.readyToTrain')}</h3>
                <p className="mb-4 text-muted-foreground">{t('activeWorkout.addFirstExercise')}</p>
                <span className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground">
                  <Plus className="h-4 w-4" />
                  {t('exerciseSelector.addExercise')}
                </span>
              </button>
            }
          />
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
