import { CloudOff, Loader2, RotateCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOnline } from '@/hooks/useOnline';
import { useTranslation } from '@/i18n/useTranslation';
import { errorTextKind, type LoadErrorKind } from '@/lib/loadState';
import { cn } from '@/lib/utils';

interface ErrorStateProps {
  /** What could not be loaded, e.g. "Could not load workouts". */
  title: string;
  kind?: LoadErrorKind | null;
  onRetry?: () => void;
  /** A retry is running: the button is disabled and shows a spinner (the text stays the same, so nothing jumps). */
  retrying?: boolean;
  /** Smaller, for a section inside a page. */
  compact?: boolean;
  className?: string;
}

/**
 * "Loading failed" - never to be confused with an empty list. Icon + words (colour is not the only signal),
 * an offline-specific wording when there is no connection, and a "Try again" button with a 44 px target.
 */
export function ErrorState({ title, kind = null, onRetry, retrying = false, compact = false, className }: ErrorStateProps) {
  const { t } = useTranslation();
  const online = useOnline();
  const text = errorTextKind(kind, online);
  const Icon = text === 'offline' ? CloudOff : TriangleAlert;
  const message =
    text === 'offline' ? t('state.error.offline')
    : text === 'server' ? t('state.error.server')
    : t('state.error.generic');

  return (
    <div
      role="alert"
      aria-busy={retrying}
      data-testid="error-state"
      className={cn(
        'flex flex-col items-center text-center',
        compact ? 'gap-2 px-2 py-4' : 'gap-3 rounded-2xl bg-card px-4 py-10',
        className,
      )}
    >
      <Icon className={cn('text-destructive', compact ? 'h-6 w-6' : 'h-10 w-10')} aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold">{text === 'offline' ? t('state.error.offlineTitle') : title}</p>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" className="h-11 min-w-44" disabled={retrying} onClick={onRetry}>
          {retrying ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RotateCw aria-hidden="true" />}
          {retrying ? t('state.loading') : t('state.retry')}
        </Button>
      )}
    </div>
  );
}
