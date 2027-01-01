import { useState } from 'react';
import { Loader2, RotateCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { viewOf, type Resource } from '@/lib/loadState';
import type { TranslationKey } from '@/i18n/translations';

const WARNING: Record<Resource, TranslationKey> = {
  profile: 'state.warn.profile',
  exercises: 'state.warn.exercises',
  workouts: 'state.warn.workouts',
};

/**
 * A page can work without some data (units and calorie settings, the exercise list, history) but then shows defaults or
 * less than it should. This small banner says so and offers a retry, instead of blocking the whole page.
 * Only shown when such a resource failed and was never loaded; nothing while it is still loading.
 */
export function SoftLoadWarning({ resources, className }: { resources: Resource[]; className?: string }) {
  const loadState = useGymStore((s) => s.loadState);
  const retryLoad = useGymStore((s) => s.retryLoad);
  const { t } = useTranslation();
  const [retrying, setRetrying] = useState(false);

  const failed = resources.filter((r) => viewOf(loadState[r]) === 'error');
  if (failed.length === 0 && !retrying) return null;

  const retry = async () => {
    setRetrying(true);
    try {
      await Promise.all(failed.map((r) => retryLoad(r)));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div role="alert" data-testid="soft-warning" className={`flex flex-col gap-2 rounded-2xl bg-card p-3 text-sm sm:flex-row sm:items-center ${className ?? ''}`}>
      <p className="flex min-w-0 flex-1 items-start gap-2">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
        <span>{t(WARNING[failed[0] ?? resources[0]])}</span>
      </p>
      <Button type="button" variant="outline" className="h-11 shrink-0" disabled={retrying} onClick={retry}>
        {retrying ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RotateCw aria-hidden="true" />}
        {retrying ? t('state.loading') : t('state.retry')}
      </Button>
    </div>
  );
}
