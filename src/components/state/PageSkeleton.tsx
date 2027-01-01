import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/i18n/useTranslation';

/** Placeholder while a page's data loads: a status message for screen readers plus card-shaped blocks. */
export function PageSkeleton({ title, rows = 3 }: { title?: string; rows?: number }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-4xl space-y-4" role="status" aria-busy="true" data-testid="page-skeleton">
      {title ? <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1> : <Skeleton className="h-8 w-48" />}
      <span className="sr-only">{t('state.loading')}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-2xl" aria-hidden="true" />
      ))}
    </div>
  );
}
