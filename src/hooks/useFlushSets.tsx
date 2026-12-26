import { useCallback, useRef, useState, type ReactNode } from 'react';
import { flushPendingSets, discardFailedSets } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

/**
 * For flows that close, leave or log out of a workout.
 *
 * `flushOrConfirm()` saves every unsaved set edit and resolves with true. If something cannot be saved
 * it opens a dialog (render `flushDialog` somewhere in the component): "Retry" tries again,
 * "Discard and continue" gives up on the failed writes and resolves with true, "Cancel" resolves with false.
 * Callers must stop when it resolves with false.
 */
export function useFlushSets(): { flushOrConfirm: () => Promise<boolean>; flushDialog: ReactNode } {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const close = (ok: boolean) => {
    setOpen(false);
    resolver.current?.(ok);
    resolver.current = null;
  };

  const flushOrConfirm = useCallback(async (): Promise<boolean> => {
    try {
      await flushPendingSets();
      return true;
    } catch {
      return new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setOpen(true);
      });
    }
  }, []);

  const retry = async () => {
    setRetrying(true);
    try {
      await flushPendingSets();
      close(true);
    } catch {
      // still failing: keep the dialog open so the user can choose
    } finally {
      setRetrying(false);
    }
  };

  const discard = () => {
    discardFailedSets();
    close(true);
  };

  const flushDialog = (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next && !retrying) close(false); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('sync.saveFailedTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('sync.saveFailedDesc')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={retrying}>{t('common.cancel')}</AlertDialogCancel>
          <Button variant="outline" onClick={discard} disabled={retrying}>{t('sync.discardContinue')}</Button>
          <Button onClick={retry} disabled={retrying}>{retrying ? t('sync.saving') : t('sync.retry')}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { flushOrConfirm, flushDialog };
}
