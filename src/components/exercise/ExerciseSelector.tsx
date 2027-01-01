import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Info, SlidersHorizontal, X, ZoomIn } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { Exercise } from '@/types';
import { translateMuscle } from '@/lib/translations';
import { useTranslation } from '@/i18n/useTranslation';
import { ExerciseDetailDialog } from './ExerciseDetailDialog';
import { ExercisePreviewDialog } from './ExercisePreviewDialog';
import { CardioBadge } from './CardioBadge';
import { ExerciseSortSelect } from './ExerciseSortSelect';
import { ExerciseFilterPanel } from './ExerciseFilterPanel';
import { ExerciseSegments } from './ExerciseSegments';
import { FavouriteButton } from './FavouriteButton';
import { VirtualExerciseList } from './VirtualExerciseList';
import { cn } from '@/lib/utils';
import { useExerciseSort } from '@/lib/exerciseSort';
import {
  activeFilterChips,
  countActiveFilters,
  EMPTY_FILTERS,
  withoutFilterValue,
  type ExerciseFilters,
} from '@/lib/exerciseFilters';
import { isSearchSubmit } from '@/lib/keyboardViewport';
import { useExerciseList, type ExerciseSegment } from '@/hooks/useExerciseList';
import { useCollapseOnScroll } from '@/hooks/useCollapseOnScroll';

/** Height of the compact chip row (44px chips + 4px padding + the 8px gap above it) that replaces the open panel. */
const COMPACT_BAR_HEIGHT = 56;

interface ExerciseSelectorProps {
  onSelect: (exerciseId: string) => void;
  trigger?: React.ReactNode;
  variant?: 'button' | 'fab';
}

export function ExerciseSelector({ onSelect, trigger, variant = 'button' }: ExerciseSelectorProps) {
  const lang = useGymStore((s) => s.settings.language);
  const [sort, setSort] = useExerciseSort();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);
  const [segment, setSegment] = useState<ExerciseSegment>('all');
  const [panelOpen, setPanelOpen] = useState(false);
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  // GYM-24: the enlarged illustration; the image button that opened it gets the focus back when it closes.
  const [previewExercise, setPreviewExercise] = useState<Exercise | null>(null);
  const previewOpener = useRef<HTMLElement | null>(null);
  // One add per opening of the picker, however many taps land before the dialog is gone.
  const added = useRef(false);
  // The element that scrolls the list; set as a callback ref because the dialog content mounts only while open.
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pointerType = useRef('');

  const { items, segment: activeSegment, favouriteCount, recentCount } = useExerciseList({
    search,
    filters,
    sort,
    segment,
    onSegmentFallback: setSegment,
  });
  const activeFilterCount = countActiveFilters(filters);

  // GYM-23: scrolling the list down minimizes the open panel to the compact bar (filters and phrase stay); it comes back
  // at the top of the list or when the Filters button is tapped. The panel is the thing that takes the space, so
  // that is what the collapse gives back to the list.
  const { collapsed: panelCollapsed, expand: expandPanel } = useCollapseOnScroll(scrollElement, {
    enabled: panelOpen,
    getFreed: () => Math.max(0, (panelRef.current?.offsetHeight ?? 0) - (activeFilterCount > 0 ? COMPACT_BAR_HEIGHT : 0)),
  });
  const panelVisible = panelOpen && !panelCollapsed;
  const chips = activeFilterChips(filters);

  // A different query starts from the first result.
  useEffect(() => {
    if (scrollElement) scrollElement.scrollTop = 0;
  }, [scrollElement, search, filters, segment, sort]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) added.current = false;
    if (!next) {
      setPreviewExercise(null);
      // Every opening starts from the whole list, not from the previous search.
      setSearch('');
      setFilters(EMPTY_FILTERS);
      setSegment('all');
      setPanelOpen(false);
    }
  };

  const handleSelect = (exercise: Exercise) => {
    if (added.current) return;
    added.current = true;
    onSelect(exercise.id);
    handleOpenChange(false);
  };

  const defaultTrigger = variant === 'fab' ? (
    <Button size="icon" aria-label={t('exerciseSelector.addExercise')} className="h-14 w-14 sm:h-16 sm:w-16 rounded-full shadow-xl [&_svg]:size-6">
      <Plus className="h-8 w-8" />
    </Button>
  ) : (
    <Button variant="outline" className="w-full h-12">
      <Plus className="h-5 w-5 mr-2" />
      {t('exerciseSelector.addExercise')}
    </Button>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          {trigger || defaultTrigger}
        </DialogTrigger>
        {/* A fixed height keeps the dialog from jumping while the result count changes as you type. */}
        {/* Its max height follows the visible area (see useKeyboardViewport), so with the keyboard open the whole list is above it.
            Focusing the field must not scroll this overflow-hidden box: the list is the only scroller. */}
        <DialogContent
          className="flex h-[48rem] max-w-2xl flex-col gap-3 overflow-hidden"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollTop !== 0 || el.scrollLeft !== 0) el.scrollTo(0, 0);
          }}
        >
          <DialogHeader className="shrink-0">
            <DialogTitle>{t('exerciseSelector.title')}</DialogTitle>
          </DialogHeader>

          <div className="shrink-0 space-y-2">
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  ref={searchRef}
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  aria-label={t('exerciseSelector.searchPlaceholder')}
                  placeholder={t('exerciseSelector.searchPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  // The search key closes the keyboard; the phrase and the results stay.
                  onKeyDown={(e) => {
                    if (!isSearchSubmit(e)) return; // not while an IME composition is being confirmed
                    e.preventDefault();
                    e.currentTarget.blur();
                  }}
                  className="h-11 pl-9 pr-10"
                />
                {search && (
                  <button
                    type="button"
                    aria-label={t('library.clearSearch')}
                    onClick={() => setSearch('')}
                    className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-11 shrink-0 gap-2 px-3"
                aria-expanded={panelVisible}
                aria-controls="picker-filters"
                aria-label={activeFilterCount > 0 ? t('library.filtersAria', { count: activeFilterCount }) : t('library.filters')}
                onClick={() => {
                  if (panelVisible) {
                    setPanelOpen(false);
                  } else {
                    // Closed, or minimized by scrolling: show the whole panel, and keep it until the list is scrolled on.
                    setPanelOpen(true);
                    expandPanel();
                  }
                }}
              >
                <SlidersHorizontal aria-hidden="true" />
                <span className="hidden sm:inline">{t('library.filters')}</span>
                {activeFilterCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground"
                  >
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </div>

            {panelVisible && (
              <div
                id="picker-filters"
                ref={panelRef}
                className="max-h-[calc(var(--vv-height,100dvh)*0.4)] touch-pan-y space-y-4 overflow-y-auto overscroll-contain rounded-lg border bg-muted/30 p-3 [-webkit-overflow-scrolling:touch]"
              >
                <ExerciseSortSelect value={sort} onChange={setSort} className="h-11 w-full" />
                <ExerciseFilterPanel filters={filters} onChange={setFilters} showCategory />
                {activeFilterCount > 0 && (
                  <Button type="button" variant="ghost" size="sm" className="h-9" onClick={() => setFilters(EMPTY_FILTERS)}>
                    <X className="h-3 w-3" aria-hidden="true" />
                    {t('library.clearAll')}
                  </Button>
                )}
              </div>
            )}

            {!panelVisible && chips.length > 0 && (
              <div
                role="group"
                aria-label={t('exerciseSelector.activeFilters')}
                className="-mx-1 flex gap-2 overflow-x-auto overscroll-x-contain px-1 py-0.5 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150 [&::-webkit-scrollbar]:hidden"
              >
                {chips.map((chip) => {
                  const label = chip.labelKey ? t(chip.labelKey) : chip.label ?? chip.value;
                  return (
                    <button
                      key={`${chip.group}:${chip.value}`}
                      type="button"
                      aria-label={t('exerciseSelector.removeFilter', { name: label })}
                      onClick={() => setFilters((f) => withoutFilterValue(f, chip.group, chip.value))}
                      className="inline-flex min-h-11 shrink-0 touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-transparent bg-primary pl-3.5 pr-2.5 text-sm font-medium text-primary-foreground shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {label}
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            )}

            <ExerciseSegments
              value={activeSegment}
              onChange={setSegment}
              favouriteCount={favouriteCount}
              recentCount={recentCount}
            />
          </div>

          {/* The one bounded scroll area (flex + min-h-0): on iOS this scrolls the list instead of the page behind it. */}
          <div
            ref={setScrollElement}
            // A tap on a result must not take focus from the field first: that would close the keyboard and shift the list
            // under the finger. Touch only: with a mouse this would block scrollbar dragging, text selection and focusing
            // the favourite button. The touch's pointerdown comes before the emulated mousedown that moves focus.
            onPointerDown={(e) => { pointerType.current = e.pointerType; }}
            onMouseDown={(e) => {
              if (pointerType.current === 'touch' && document.activeElement === searchRef.current) e.preventDefault();
            }}
            className="-mx-1 min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-1 [-webkit-overflow-scrolling:touch]"
          >
            {items.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">{t('exerciseSelector.noResults')}</p>
            ) : (
              <VirtualExerciseList
                items={items}
                scrollElement={scrollElement}
                estimateSize={76}
                label={t('library.exerciseList')}
                renderItem={(exercise) => {
                  const name = lang === 'en' && exercise.nameEn ? exercise.nameEn : exercise.name;
                  return (
                    <div className="flex items-stretch gap-1">
                      {/* The picture is its own button (a sibling, never nested in the add button): it previews, everything
                          else in the card adds. The add button reserves room for it on the left. */}
                      <div className="relative min-w-0 flex-1">
                        {exercise.imageUrl && (
                          <button
                            type="button"
                            aria-label={t('exerciseSelector.enlargeImage', { name })}
                            onClick={(e) => {
                              e.stopPropagation();
                              previewOpener.current = e.currentTarget;
                              setPreviewExercise(exercise);
                            }}
                            className="absolute left-3 top-1/2 z-10 h-12 w-12 -translate-y-1/2 touch-manipulation overflow-hidden rounded bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <img
                              src={exercise.imageUrl}
                              alt=""
                              width={48}
                              height={48}
                              className="h-12 w-12 object-cover"
                              loading="lazy"
                              decoding="async"
                            />
                            <ZoomIn
                              aria-hidden="true"
                              className="absolute bottom-0 right-0 h-4 w-4 rounded-tl bg-background/80 p-0.5 text-foreground"
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelect(exercise)}
                          className={cn(
                            'block h-full w-full min-w-0 touch-manipulation rounded-lg border p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            exercise.imageUrl && 'min-h-[4.5rem] pl-[4.5rem]'
                          )}
                        >
                          <div className="text-sm font-medium">{name}</div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <CardioBadge exercise={exercise} className="px-1.5 py-0 text-[10px]" />
                            {exercise.muscleGroups.slice(0, 1).map((muscle) => (
                              <Badge key={muscle} variant="secondary" className="px-1.5 py-0 text-[10px]">
                                {translateMuscle(muscle)}
                              </Badge>
                            ))}
                            {exercise.muscleGroups.length > 1 && (
                              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                +{exercise.muscleGroups.length - 1}
                              </Badge>
                            )}
                          </div>
                        </button>
                      </div>
                      <div className="flex shrink-0 flex-col justify-center">
                        <FavouriteButton exerciseId={exercise.id} name={name} />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-11 w-11 flex-shrink-0 focus-visible:ring-2"
                          onClick={() => setDetailExercise(exercise)}
                          aria-label={`${t('exerciseDetail.description')}: ${name}`}
                          title={t('exerciseDetail.description')}
                        >
                          <Info className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                }}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ExercisePreviewDialog
        exercise={previewExercise}
        name={previewExercise ? (lang === 'en' && previewExercise.nameEn ? previewExercise.nameEn : previewExercise.name) : ''}
        onClose={() => setPreviewExercise(null)}
        onAdd={(exercise) => handleSelect(exercise)}
        onCloseAutoFocus={(e) => {
          // Back to the picture that was tapped, not to the search field: that would bring the keyboard back.
          e.preventDefault();
          const opener = previewOpener.current;
          if (opener?.isConnected) opener.focus({ preventScroll: true });
        }}
      />

      <ExerciseDetailDialog
        exercise={detailExercise}
        open={detailExercise !== null}
        onOpenChange={(open) => { if (!open) setDetailExercise(null); }}
      />
    </>
  );
}
