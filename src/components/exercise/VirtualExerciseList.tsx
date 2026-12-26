import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Exercise } from '@/types';

interface VirtualExerciseListProps {
  items: Exercise[];
  /** The element that scrolls (the app's <main> for the library, the picker's list area). */
  scrollElement: HTMLElement | null;
  /** Cards per row; the list is virtualized by rows. */
  columns?: number;
  /** Rough row height in px (including the gap); real heights are measured. */
  estimateSize?: number;
  renderItem: (exercise: Exercise) => ReactNode;
  label: string;
}

/**
 * Renders only the rows near the viewport. The list does not have to start at the top of the scroll
 * element (the library has a header above it), so its offset inside the scroller is measured.
 */
export function VirtualExerciseList({
  items,
  scrollElement,
  columns = 1,
  estimateSize = 88,
  renderItem,
  label,
}: VirtualExerciseListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);

  // Content above the list changes (count line, sections): follow it after every render.
  useLayoutEffect(() => {
    if (!scrollElement || !listRef.current) return;
    const margin = Math.round(
      listRef.current.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top + scrollElement.scrollTop
    );
    setScrollMargin((prev) => (prev === margin ? prev : margin));
  });

  const rowCount = Math.ceil(items.length / columns);
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollElement,
    estimateSize: () => estimateSize,
    overscan: 6,
    scrollMargin,
    // Row heights are cached per key: a new filter or column count must not reuse another row's height.
    getItemKey: (index) => `${columns}:${items[index * columns]?.id ?? index}`,
  });

  return (
    <div
      ref={listRef}
      role="list"
      aria-label={label}
      aria-rowcount={rowCount}
      style={{ height: virtualizer.getTotalSize(), position: 'relative' }}
    >
      {virtualizer.getVirtualItems().map((row) => (
        <div
          key={row.key}
          data-index={row.index}
          role="presentation"
          ref={virtualizer.measureElement}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            transform: `translateY(${row.start - scrollMargin}px)`,
          }}
        >
          <div className="grid gap-3 pb-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {items.slice(row.index * columns, row.index * columns + columns).map((exercise, i) => (
              <div
                key={exercise.id}
                role="listitem"
                aria-posinset={row.index * columns + i + 1}
                aria-setsize={items.length}
                className="min-w-0"
              >
                {renderItem(exercise)}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
