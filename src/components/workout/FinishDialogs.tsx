import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useTranslation } from '@/i18n/useTranslation';

/**
 * A workout without any set value cannot be saved as finished. Escape, a tap outside and "Continue" just close
 * the dialog; the destructive button deletes the workout (it stays open, with a spinner, until the server answers,
 * and shows an error with a retry if the delete failed).
 */
export function EmptyWorkoutDialog({
  open,
  busy,
  failed,
  variant = 'finish',
  onContinue,
  onConfirm,
}: {
  open: boolean;
  busy: boolean;
  failed: boolean;
  /** "finish" while training, "edit" when saving a past workout whose sets were all removed. */
  variant?: 'finish' | 'edit';
  onContinue: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const k = variant === 'edit' ? 'emptyWorkout.edit' : 'emptyWorkout';
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next && !busy) onContinue(); }}>
      <AlertDialogContent onOverlayClick={() => { if (!busy) onContinue(); }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(`${k}.title` as 'emptyWorkout.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t(`${k}.desc` as 'emptyWorkout.desc')}</AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <p role="alert" className="text-sm font-medium text-destructive">{t('emptyWorkout.deleteFailed')}</p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} className="h-12">{t(`${k}.continue` as 'emptyWorkout.continue')}</AlertDialogCancel>
          <Button variant="destructive" onClick={onConfirm} disabled={busy} aria-busy={busy} className="h-12">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {failed && !busy ? t('sync.retry') : t(`${k}.confirm` as 'emptyWorkout.confirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
