import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import { WorkoutExercise, Set } from '@/types';
import { SetInput } from './SetInput';
import { useTranslation } from '@/i18n/useTranslation';
import { ExerciseDetailDialog } from '@/components/exercise/ExerciseDetailDialog';

interface ExerciseCardProps {
  workoutExercise: WorkoutExercise;
  onAddSet: () => void;
  onUpdateSet: (setId: string, updates: Partial<Set>) => void;
  onDeleteSet: (setId: string) => void;
  onRemove: () => void;
}

export function ExerciseCard({
  workoutExercise,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onRemove,
}: ExerciseCardProps) {
  const { exercise, sets } = workoutExercise;
  const isCardio = exercise.category === 'cardio';
  const { t } = useTranslation();
  const [detailOpen, setDetailOpen] = useState(false);

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 flex-1">
              {exercise.imageUrl && (
                <img
                  src={exercise.imageUrl}
                  alt={exercise.name}
                  className="w-20 h-20 rounded-lg object-cover flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                  onClick={() => setDetailOpen(true)}
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2">
                  <GripVertical className="h-5 w-5 text-muted-foreground mt-1 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <CardTitle
                      className="text-lg cursor-pointer hover:text-primary transition-colors"
                      onClick={() => setDetailOpen(true)}
                    >
                      {exercise.name}
                    </CardTitle>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {exercise.muscleGroups.map((muscle) => (
                        <Badge key={muscle} variant="secondary" className="text-xs">
                          {muscle}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onRemove}
              className="flex-shrink-0"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {sets.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              {t('exerciseCard.addFirstSet')}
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
                  onUpdate={(updates) => onUpdateSet(set.id, updates)}
                  onDelete={() => onDeleteSet(set.id)}
                />
              ))}
            </div>
          )}
          <Button
            variant="outline"
            size="lg"
            className="w-full h-12 mt-4"
            onClick={onAddSet}
          >
            <Plus className="h-5 w-5 mr-2" />
            {t('exerciseCard.addSet')}
          </Button>
        </CardContent>
      </Card>

      <ExerciseDetailDialog
        exercise={exercise}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />
    </>
  );
}
