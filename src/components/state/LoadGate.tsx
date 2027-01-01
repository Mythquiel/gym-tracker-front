import { useState, type ReactNode } from 'react';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { combineViews, viewOf, type Resource } from '@/lib/loadState';
import type { TranslationKey } from '@/i18n/translations';
import { ErrorState } from './ErrorState';
import { SoftLoadWarning } from './SoftLoadWarning';
import { PageSkeleton } from './PageSkeleton';

const ERROR_TITLE: Record<Resource, TranslationKey> = {
  workouts: 'state.error.workouts',
  exercises: 'state.error.exercises',
  profile: 'state.error.profile',
};

interface LoadGateProps {
  /** Everything the page needs before it can say anything true about the data (including "nothing here"). */
  resources: Resource[];
  /**
   * Data the page can live without but that changes what it shows (units, calorie figures, the exercise list, history).
   * A failed load does not block the page: a small warning with a retry appears above it.
   */
  soft?: Resource[];
  /** Page heading, shown while loading or after a failure so the page never has no h1. */
  title?: TranslationKey;
  children: ReactNode;
}

/**
 * Shows a skeleton while the resources load for the first time, an error state with "Try again" when they failed,
 * and the page once they are there. So a page only ever renders its "empty" message for a response that really was empty.
 */
export function LoadGate({ resources, soft = [], title, children }: LoadGateProps) {
  const loadState = useGymStore((s) => s.loadState);
  const retryLoad = useGymStore((s) => s.retryLoad);
  const { t } = useTranslation();
  const [retrying, setRetrying] = useState(false);

  const view = combineViews(resources.map((r) => viewOf(loadState[r])));
  const heading = title ? t(title) : undefined;

  if (view === 'error' || (retrying && view === 'loading')) {
    const failed = resources.filter((r) => loadState[r].status === 'error' && !loadState[r].loadedOnce);
    const first = failed[0] ?? resources[0];
    const retry = async () => {
      setRetrying(true);
      try {
        await Promise.all((failed.length ? failed : resources).map((r) => retryLoad(r)));
      } finally {
        setRetrying(false);
      }
    };
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        {heading && <h1 className="text-2xl font-bold sm:text-3xl">{heading}</h1>}
        <ErrorState title={t(ERROR_TITLE[first])} kind={loadState[first].errorKind} onRetry={retry} retrying={retrying} />
      </div>
    );
  }

  if (view === 'loading') return <PageSkeleton title={heading} />;
  return (
    <>
      {soft.length > 0 && <SoftLoadWarning resources={soft} className="mx-auto mb-4 max-w-4xl" />}
      {children}
    </>
  );
}
