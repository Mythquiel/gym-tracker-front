import { Check, Loader2, RotateCw } from 'lucide-react';
import { retryFailedSets, useSyncStatus } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';

/**
 * One-line save status: "Saved" / "Saving…" / "Save error — Retry".
 * Fixed height, so it never shifts the layout; the retry state is a button with a 44 px tap target
 * that extends above and below the line (negative margin) instead of making the line taller.
 */
export function SyncIndicator() {
  const { pending, inFlight, failed } = useSyncStatus();
  const { t } = useTranslation();

  return (
    <div className="flex h-5 items-center text-xs" role="status" aria-live="polite">
      {failed > 0 ? (
        <button
          type="button"
          onClick={() => { retryFailedSets().catch(() => {}); }}
          className="-my-3 flex min-h-11 items-center gap-1 rounded-md pr-3 font-medium text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t('sync.error')} — {t('sync.retry')}
        </button>
      ) : pending + inFlight > 0 ? (
        <span className="flex items-center gap-1 text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          {t('sync.saving')}
        </span>
      ) : (
        <span className="flex items-center gap-1 text-muted-foreground">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {t('sync.saved')}
        </span>
      )}
    </div>
  );
}
