import { Check, Circle, Loader2, RotateCw } from 'lucide-react';
import { useTranslation } from '@/i18n/useTranslation';
import type { SavePhase } from '@/lib/saveStatus';
import { cn } from '@/lib/utils';

/**
 * One-line save status, same look as SyncIndicator ("Saved" / "Saving…" / "Save error — Retry") but for settings.
 * Always occupies one line (h-5) - also when there is nothing to say - so it never moves the content around; the retry
 * button gets its 44 px tap target from negative margins instead of a taller line. Icon + text, never colour alone.
 */
export function SaveStatus({ phase, onRetry, unsaved = false, reverted = false, className }: {
  phase: SavePhase;
  onRetry: () => void;
  /** The form has edits that were not saved yet (shown unless a save is running or failed). */
  unsaved?: boolean;
  /**
   * For settings that are applied at once: a refused save rolls the control back to the saved value, and the error text
   * says so. "Retry" then applies the change again. (Draft forms keep what the user typed instead.)
   */
  reverted?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className={cn('flex h-5 items-center text-xs', className)} role="status" aria-live="polite" data-phase={unsaved && (phase === 'idle' || phase === 'saved') ? 'unsaved' : phase}>
      {phase === 'error' ? (
        <button
          type="button"
          onClick={onRetry}
          className="-my-3 flex min-h-11 items-center gap-1 rounded-md pr-3 font-medium text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t(reverted ? 'settings.notSavedReverted' : 'sync.error')} — {t('sync.retry')}
        </button>
      ) : phase === 'saving' ? (
        <span className="flex items-center gap-1 text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          {t('sync.saving')}
        </span>
      ) : unsaved ? (
        <span className="flex items-center gap-1 text-muted-foreground">
          <Circle className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
          {t('preferences.unsaved')}
        </span>
      ) : phase === 'saved' ? (
        <span className="flex items-center gap-1 text-muted-foreground">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {t('sync.saved')}
        </span>
      ) : null}
    </div>
  );
}
