import { Plus } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/i18n/useTranslation';
import type { Exercise } from '@/types';
import { ExercisePreviewAnimation } from './ExercisePreviewAnimation';

interface ExercisePreviewDialogProps {
  exercise: Exercise | null;
  name: string;
  onClose: () => void;
  onAdd: (exercise: Exercise) => void;
  /** Where focus goes when the preview closes (the image button that opened it). */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * The enlarged illustration of an exercise in the picker. Opening it adds nothing: only its own button does.
 * Rendered next to the picker dialog (not inside it), so taps in here never reach a picker row.
 */
export function ExercisePreviewDialog({ exercise, name, onClose, onAdd, onCloseAutoFocus }: ExercisePreviewDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={exercise !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm gap-3" onCloseAutoFocus={onCloseAutoFocus}>
        {exercise && exercise.imageUrl && (
          <>
            <DialogHeader>
              <DialogTitle className="leading-snug">{name}</DialogTitle>
              <DialogDescription className="sr-only">{t('exerciseSelector.previewDescription')}</DialogDescription>
            </DialogHeader>
            <ExercisePreviewAnimation imageUrl={exercise.imageUrl} imageUrlPeak={exercise.imageUrlPeak} />
            {/* Close comes first in the DOM so it gets the initial focus (Enter cannot add by accident); the column is reversed. */}
            <div className="flex flex-col-reverse gap-2">
              <DialogClose asChild>
                <Button type="button" variant="outline" className="h-12 w-full">
                  {t('exerciseSelector.previewClose')}
                </Button>
              </DialogClose>
              <Button type="button" className="h-12 w-full gap-2" onClick={() => onAdd(exercise)}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                {t('library.addToWorkout')}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
