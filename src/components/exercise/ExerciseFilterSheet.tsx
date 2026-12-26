import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useTranslation } from '@/i18n/useTranslation';
import { countActiveFilters, EMPTY_FILTERS, type ExerciseFilters } from '@/lib/exerciseFilters';
import type { ExerciseSort } from '@/lib/exerciseSort';
import { ExerciseFilterPanel } from './ExerciseFilterPanel';
import { ExerciseSortSelect } from './ExerciseSortSelect';

interface ExerciseFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: ExerciseFilters;
  onFiltersChange: (filters: ExerciseFilters) => void;
  sort: ExerciseSort;
  onSortChange: (sort: ExerciseSort) => void;
  resultCount: number;
}

/** Bottom sheet with sorting and every filter; the list behind it updates live. */
export function ExerciseFilterSheet({
  open,
  onOpenChange,
  filters,
  onFiltersChange,
  sort,
  onSortChange,
  resultCount,
}: ExerciseFilterSheetProps) {
  const { t } = useTranslation();
  const active = countActiveFilters(filters);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[85dvh] w-full max-w-2xl flex-col gap-0 rounded-t-2xl p-0 [padding-bottom:var(--safe-bottom)]"
      >
        <div className="shrink-0 px-4 pb-3 pt-4 pr-16 sm:px-6">
          <SheetTitle>{t('library.filtersTitle')}</SheetTitle>
          <SheetDescription className="sr-only">{t('library.filtersDescription')}</SheetDescription>
        </div>
        <div className="min-h-0 flex-1 touch-pan-y space-y-5 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6 [-webkit-overflow-scrolling:touch]">
          <div>
            <p className="mb-2 text-sm font-medium text-muted-foreground">{t('library.sort')}</p>
            <ExerciseSortSelect value={sort} onChange={onSortChange} className="h-11 w-full" />
          </div>
          <ExerciseFilterPanel filters={filters} onChange={onFiltersChange} />
        </div>
        <div className="flex shrink-0 gap-2 border-t bg-background px-4 py-3 sm:px-6">
          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0 px-4"
            disabled={active === 0}
            onClick={() => onFiltersChange(EMPTY_FILTERS)}
          >
            {t('library.clearAll')}
          </Button>
          <Button type="button" className="h-11 min-w-0 flex-1" onClick={() => onOpenChange(false)}>
            {t('library.showResults', { count: resultCount })}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
