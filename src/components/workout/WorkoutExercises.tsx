import { useEffect, useRef, useState } from 'react';
import { Dumbbell, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import { ExerciseSelector } from '@/components/exercise/ExerciseSelector';
import { useGymStore, flushPendingSets, retryFailedSets, discardFailedOrder } from '@/store/useGymStore';
import { useExerciseReorder } from '@/hooks/useExerciseReorder';
import { moveById } from '@/lib/reorder';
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
    reorderExercises,
    reorderProblem,
    dismissReorderProblem,
    exercises,
  } = useGymStore();

  const [expanded, setExpanded] = useState<string[]>(() => {
    const last = workout.exercises[workout.exercises.length - 1];
    return initiallyExpanded === 'last' && last ? [last.id] : [];
  });
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const scrollTimer = useRef<number>();
  const listRef = useRef<HTMLDivElement>(null);
  // Spoken by screen readers (aria-live) after every move, whichever way it was made.
  const [announcement, setAnnouncement] = useState('');
  const [focusHandleOf, setFocusHandleOf] = useState<string | null>(null);
  const ids = workout.exercises.map((e) => e.id);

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

  const commitOrder = (id: string, orderedIds: string[]) => {
    reorderExercises(workout.id, orderedIds);
    const name = workout.exercises.find((e) => e.id === id)?.exercise.name ?? '';
    setAnnouncement(t('reorder.moved', { name, position: orderedIds.indexOf(id) + 1, total: orderedIds.length }));
  };
  const moveBy = (id: string, direction: 'up' | 'down') => {
    const next = moveById(ids, id, direction);
    if (!next) return;
    commitOrder(id, next);
    setFocusHandleOf(id); // the card changes place in the DOM; keep the keyboard / VoiceOver cursor on it
  };
  const { draggingId, getHandleProps, placeholderRef, consumeDragClick } = useExerciseReorder({
    listRef,
    ids,
    onCommit: ({ id, ids: next }) => commitOrder(id, next),
  });

  useEffect(() => {
    if (!focusHandleOf) return;
    const handle = document.getElementById(`we-${focusHandleOf}`)?.querySelector<HTMLElement>('[data-reorder-handle]');
    handle?.focus({ preventScroll: true });
    handle?.scrollIntoView({ block: 'nearest' });
    setFocusHandleOf(null);
  }, [focusHandleOf, ids.join('|')]);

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
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>

      {reorderProblem?.workoutId === workout.id && (
        <div role="alert" className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2 pl-3 text-sm">
          <span className="min-w-40 flex-1">
            {reorderProblem.kind === 'unsaved' ? t('reorder.failed') : t('reorder.rolledBack')}
          </span>
          {reorderProblem.kind === 'unsaved' ? (
            // Still failing: the banner may only go away by fixing it (Retry) or explicitly giving the move up, so that it
            // never disagrees with the sync indicator, which keeps showing the error until then.
            <>
              <Button type="button" variant="outline" size="sm" className="h-11" onClick={() => { retryFailedSets().catch(() => {}); }}>
                {t('sync.retry')}
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-11" onClick={() => discardFailedOrder(workout.id)}>
                {t('reorder.discard')}
              </Button>
            </>
          ) : (
            <Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label={t('reorder.dismiss')} onClick={dismissReorderProblem}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      )}

      <div ref={listRef} className="relative space-y-4">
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
          workout.exercises.map((workoutExercise, index) => (
            <ExerciseCard
              key={workoutExercise.id}
              workoutExercise={workoutExercise}
              // The card being dragged is shown minimised so it is easy to carry past the others.
              expanded={expanded.includes(workoutExercise.id) && draggingId !== workoutExercise.id}
              reorder={workout.exercises.length > 1 ? {
                index,
                total: workout.exercises.length,
                handleProps: getHandleProps(workoutExercise.id),
                consumeDragClick,
                onMoveUp: () => moveBy(workoutExercise.id, 'up'),
                onMoveDown: () => moveBy(workoutExercise.id, 'down'),
              } : undefined}
              onToggle={() => toggle(workoutExercise.id)}
              onAddSet={() => attempt(() => addSetToWorkoutExercise(workout.id, workoutExercise.id))}
              onUpdateSet={(setId, updates) => updateSet(workout.id, workoutExercise.id, setId, updates)}
              onDeleteSet={(setId) => attempt(() => deleteSet(workout.id, workoutExercise.id, setId))}
              onRemove={() => attempt(() => removeExerciseFromWorkout(workout.id, workoutExercise.id))}
            />
          ))
        )}
        {/* Where the held card will land; placed and sized by useExerciseReorder. Last, so `space-y` does not move it. */}
        {draggingId && (
          <div
            ref={placeholderRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 rounded-2xl border-2 border-dashed border-primary/60 bg-primary/10"
            style={{ margin: 0, top: 0, height: 0 }}
          />
        )}
      </div>

      {/* Floating Add Exercise Button */}
      <div className="workout-add-button fixed z-30">
        <ExerciseSelector onSelect={handleAddExercise} variant="fab" />
      </div>
    </>
  );
}
