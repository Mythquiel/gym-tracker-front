import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { WorkoutExercise, Set } from '@/types';
import { SetInput } from './SetInput';
import { CardioBadge } from '@/components/exercise/CardioBadge';
import { useTranslation } from '@/i18n/useTranslation';
import { useGymStore } from '@/store/useGymStore';
import { translateMuscle } from '@/lib/translations';
import { formatDuration } from '@/lib/utils';
import { formatDistanceKm, hasDistance } from '@/lib/exerciseFlags';
import { ExerciseDetailDialog } from '@/components/exercise/ExerciseDetailDialog';
import { ReorderHandle, type ReorderControls } from './ReorderHandle';
import { cn } from '@/lib/utils';

interface ExerciseCardProps {
  workoutExercise: WorkoutExercise;
  expanded: boolean;
  onToggle: () => void;
  onAddSet: () => void;
  onUpdateSet: (setId: string, updates: Partial<Set>) => void;
  onDeleteSet: (setId: string) => void;
  onRemove: () => void;
  /** Drag handle + move up/down menu. Left out when there is nothing to reorder (one exercise). */
  reorder?: ReorderControls;
}

/** "60×8", "×8" or "45 s": one short token per set for the minimised summary. */
function describeSet(set: Set, isCardio: boolean): string {
  if (isCardio) {
    const parts = [set.duration ? formatDuration(set.duration) : '', set.distance ? formatDistanceKm(set.distance) : ''].filter(Boolean);
    return parts.length ? parts.join(' ') : '–';
  }
  if (set.weight !== undefined && set.reps !== undefined) return `${set.weight}×${set.reps}`;
  if (set.weight !== undefined) return `${set.weight}`;
  if (set.reps !== undefined) return `×${set.reps}`;
  return '–';
}

export function ExerciseCard({
  workoutExercise,
  expanded,
  onToggle,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onRemove,
  reorder,
}: ExerciseCardProps) {
  const { exercise, sets } = workoutExercise;
  const isCardio = exercise.category === 'cardio';
  const { t } = useTranslation();
  const weightUnit = useGymStore((state) => state.settings.weightUnit);
  const [detailOpen, setDetailOpen] = useState(false);

  const summary = sets.map((s) => describeSet(s, isCardio)).join(' · ') + (isCardio ? '' : ` ${weightUnit}`);

  return (
    <>
      <Card id={`we-${workoutExercise.id}`} className="relative scroll-mt-4 sm:scroll-mt-40">
        {/* Always first and always in the same place of the tree, so it stays mounted (and keeps the pointer) when the card opens/closes. */}
        {reorder && <ReorderHandle name={exercise.name} controls={reorder} />}
        {!expanded ? (
          // Minimised: one tappable row with the name and a one-line summary of the sets.
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={false}
            aria-label={`${t('exerciseCard.expand')}: ${exercise.name}`}
            className={cn(
              'flex min-h-16 w-full items-center gap-3 rounded-xl p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              reorder && 'pl-11',
            )}
          >
            {exercise.imageUrl && (
              <img src={exercise.imageUrl} alt="" className="h-10 w-10 flex-shrink-0 rounded-md object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{exercise.name}</div>
              <div className="truncate text-sm text-muted-foreground">
                {sets.length === 0 ? (
                  t('exerciseCard.noSets')
                ) : (
                  <>
                    {isCardio && sets.length === 1 ? (
                      <span>{summary}</span>
                    ) : (
                      <>
                        <span className="font-medium">
                          {isCardio ? t('exerciseCard.intervalsLabel') : t('exerciseCard.setsLabel')}: {sets.length}
                        </span>
                        <span> · {summary}</span>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
            <ChevronDown className="h-5 w-5 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        ) : (
          <>
            <CardHeader className={cn('pb-3', reorder && 'pl-11 sm:pl-12')}>
              <div className="flex items-start justify-between gap-2 sm:gap-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {exercise.imageUrl && (
                    <img
                      src={exercise.imageUrl}
                      alt={exercise.name}
                      className="h-12 w-12 flex-shrink-0 cursor-pointer rounded-lg object-cover transition-opacity hover:opacity-80 sm:h-20 sm:w-20"
                      onClick={() => setDetailOpen(true)}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <CardTitle
                      className="cursor-pointer text-lg transition-colors hover:text-primary"
                      onClick={() => setDetailOpen(true)}
                    >
                      {exercise.name}
                    </CardTitle>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <CardioBadge exercise={exercise} className="text-xs" />
                      {exercise.muscleGroups.map((muscle) => (
                        <Badge key={muscle} variant="secondary" className="text-xs">
                          {translateMuscle(muscle)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex flex-shrink-0 items-center">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onToggle}
                    aria-expanded={true}
                    aria-label={`${t('exerciseCard.collapse')}: ${exercise.name}`}
                    className="h-10 w-10"
                  >
                    <ChevronUp className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onRemove}
                    aria-label={t('common.delete')}
                    className="h-10 w-10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {sets.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  {isCardio ? t('exerciseCard.addFirstCardioEntry') : t('exerciseCard.addFirstSet')}
                </p>
              ) : (
                <div className="space-y-3">
                  {sets.map((set, index) => (
                    <SetInput
                      key={set.id}
                      set={set}
                      index={index}
                      showWeight={!isCardio}
                      showReps={!isCardio}
                      showDuration={isCardio}
                      showDistance={hasDistance(exercise)}
                      hideIndex={isCardio && sets.length === 1}
                      onUpdate={(updates) => onUpdateSet(set.id, updates)}
                      onDelete={() => onDeleteSet(set.id)}
                    />
                  ))}
                </div>
              )}
              {/* A cardio exercise is normally one entry (time, distance); more are for intervals. */}
              {(!isCardio || sets.length === 0) && (
                <Button variant={isCardio ? 'default' : 'outline'} size="lg" className="mt-4 h-12 w-full" onClick={onAddSet}>
                  <Plus className="mr-2 h-5 w-5" />
                  {isCardio ? t('exerciseCard.addCardioEntry') : t('exerciseCard.addSet')}
                </Button>
              )}
              {isCardio && sets.length > 0 && (
                <Button variant="ghost" size="sm" className="mt-2 w-full text-muted-foreground" onClick={onAddSet}>
                  <Plus className="mr-1 h-4 w-4" />
                  {t('exerciseCard.addInterval')}
                </Button>
              )}
            </CardContent>
          </>
        )}
      </Card>

      <ExerciseDetailDialog exercise={exercise} open={detailOpen} onOpenChange={setDetailOpen} />
    </>
  );
}
