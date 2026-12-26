import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useTranslation } from '@/i18n/useTranslation';
import type { TranslationKey } from '@/i18n/translations';

type Variant = 'finish' | 'edit';

// Typed, so a key that is missing from the translations is a compile error.
const TEXT = {
  finish: {
    title: 'emptyWorkout.title',
    desc: 'emptyWorkout.desc',
    confirm: 'emptyWorkout.confirm',
    continue: 'emptyWorkout.continue',
  },
  edit: {
    title: 'emptyWorkout.edit.title',
    desc: 'emptyWorkout.edit.desc',
    confirm: 'emptyWorkout.edit.confirm',
    continue: 'emptyWorkout.edit.continue',
  },
} as const satisfies Record<Variant, Record<'title' | 'desc' | 'confirm' | 'continue', TranslationKey>>;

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
  variant?: Variant;
  onContinue: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const text = TEXT[variant];
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next && !busy) onContinue(); }}>
      <AlertDialogContent onOverlayClick={() => { if (!busy) onContinue(); }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(text.title)}</AlertDialogTitle>
          <AlertDialogDescription>{t(text.desc)}</AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <p role="alert" className="text-sm font-medium text-destructive">{t('emptyWorkout.deleteFailed')}</p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} className="h-12">{t(text.continue)}</AlertDialogCancel>
          {/* Destructive for the delete itself; the retry after a failure is a neutral button. */}
          <Button variant={failed && !busy ? 'default' : 'destructive'} onClick={onConfirm} disabled={busy} aria-busy={busy} className="h-12">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {failed && !busy ? t('sync.retry') : t(text.confirm)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
