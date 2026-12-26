import type { ProgressRange } from '@/lib/calculations';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n/useTranslation';
import type { TranslationKey } from '@/i18n/translations';

export const PROGRESS_RANGES: ProgressRange[] = ['1M', '3M', '6M', '1Y', 'ALL'];

const LABELS: Record<ProgressRange, TranslationKey> = {
  '1M': 'progress.range1M',
  '3M': 'progress.range3M',
  '6M': 'progress.range6M',
  '1Y': 'progress.range1Y',
  ALL: 'progress.rangeAll',
};

const STORAGE_KEY = 'gymmetry-progress-range';

export function loadSavedRange(): ProgressRange {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as ProgressRange | null;
    if (saved && PROGRESS_RANGES.includes(saved)) return saved;
  } catch {
    // storage unavailable: fall through to the default
  }
  return '3M';
}

export function saveRange(range: ProgressRange): void {
  try {
    localStorage.setItem(STORAGE_KEY, range);
  } catch {
    // ignore
  }
}

interface RangeChipsProps {
  value: ProgressRange;
  onChange: (range: ProgressRange) => void;
}

export function RangeChips({ value, onChange }: RangeChipsProps) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t('progress.rangeLabel')} className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.9fr)] gap-1.5">
      {PROGRESS_RANGES.map((range) => {
        const selected = range === value;
        return (
          <button
            key={range}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(range)}
            className={cn(
              'h-11 min-w-0 touch-manipulation rounded-md border px-0.5 text-[13px] font-medium min-[380px]:text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              selected
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-input bg-transparent text-foreground hover:bg-accent'
            )}
          >
            {t(LABELS[range])}
          </button>
        );
      })}
    </div>
  );
}
