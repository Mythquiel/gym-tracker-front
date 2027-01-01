import { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '@/i18n/useTranslation';
import { cn } from '@/lib/utils';
import type { ActiveFilterChip } from '@/lib/exerciseFilters';

interface ActiveFilterChipsProps {
  chips: ActiveFilterChip[];
  label: string;
  onRemove: (chip: ActiveFilterChip) => void;
  /** The last chip was removed (its button is gone): put focus somewhere sensible, e.g. on the Filters button. */
  onEmptied: () => void;
  className?: string;
}

/**
 * Active filter values as removable chips (44px targets). Removing one keeps keyboard/screen reader focus in
 * the row: it moves to the chip that took its place, or to `onEmptied` when none is left.
 */
export function ActiveFilterChips({ chips, label, onRemove, onEmptied, className }: ActiveFilterChipsProps) {
  const { t } = useTranslation();
  const rowRef = useRef<HTMLDivElement>(null);
  const focusIndex = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (focusIndex.current === null) return;
    const index = focusIndex.current;
    focusIndex.current = null;
    rowRef.current?.querySelectorAll('button')[index]?.focus({ preventScroll: true });
  }, [chips]);

  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={label}
      className={cn(
        '-mx-1 flex gap-2 overflow-x-auto overscroll-x-contain px-1 py-0.5 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150 [&::-webkit-scrollbar]:hidden',
        className
      )}
    >
      {chips.map((chip, index) => {
        const text = chip.labelKey ? t(chip.labelKey) : chip.label ?? chip.value;
        return (
          <button
            key={`${chip.group}:${chip.value}`}
            type="button"
            aria-label={t('exerciseSelector.removeFilter', { name: text })}
            onClick={() => {
              if (chips.length > 1) focusIndex.current = Math.min(index, chips.length - 2);
              onRemove(chip);
              if (chips.length === 1) onEmptied();
            }}
            className="inline-flex min-h-11 shrink-0 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-transparent bg-primary pl-3.5 pr-2.5 text-sm font-medium text-primary-foreground shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {text}
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
