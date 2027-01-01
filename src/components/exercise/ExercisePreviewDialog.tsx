import { useRef } from 'react';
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
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import type { Exercise } from '@/types';
import { ExercisePreviewAnimation } from './ExercisePreviewAnimation';

interface ExercisePreviewDialogProps {
  exercise: Exercise | null;
  onClose: () => void;
  onAdd: (exercise: Exercise) => void;
  /** Where focus goes when the preview closes (the image button that opened it). */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * The enlarged illustration of an exercise in the picker. Opening it adds nothing: only its own button does.
 * Rendered next to the picker dialog (not inside it), so taps in here never reach a picker row.
 */
export function ExercisePreviewDialog({ exercise, onClose, onAdd, onCloseAutoFocus }: ExercisePreviewDialogProps) {
  const { t } = useTranslation();
  const lang = useGymStore((s) => s.settings.language);
  // The content stays as it was while the dialog fades out (the parent already passes null by then).
  const lastExercise = useRef<Exercise | null>(null);
  if (exercise) lastExercise.current = exercise;
  const shown = exercise ?? lastExercise.current;
  const name = shown ? (lang === 'en' && shown.nameEn ? shown.nameEn : shown.name) : '';
  const closeRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={exercise !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        className="max-w-sm gap-3"
        // Initial focus on Close, the safe button, although Add comes first in the DOM and on screen.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          closeRef.current?.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        {shown && shown.imageUrl && (
          <>
            <DialogHeader>
              <DialogTitle className="leading-snug">{name}</DialogTitle>
              <DialogDescription className="sr-only">{t('exerciseSelector.previewDescription')}</DialogDescription>
            </DialogHeader>
            <ExercisePreviewAnimation imageUrl={shown.imageUrl} imageUrlPeak={shown.imageUrlPeak} />
            <div className="flex flex-col gap-2">
              <Button type="button" className="h-12 w-full gap-2" onClick={() => exercise && onAdd(exercise)}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                {t('library.addToWorkout')}
              </Button>
              <DialogClose asChild>
                <Button ref={closeRef} type="button" variant="outline" className="h-12 w-full">
                  {t('exerciseSelector.previewClose')}
                </Button>
              </DialogClose>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
