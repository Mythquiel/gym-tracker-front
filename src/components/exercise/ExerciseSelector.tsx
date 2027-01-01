import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Info, SlidersHorizontal, X } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { Exercise } from '@/types';
import { translateMuscle } from '@/lib/translations';
import { useTranslation } from '@/i18n/useTranslation';
import { ExerciseDetailDialog } from './ExerciseDetailDialog';
import { CardioBadge } from './CardioBadge';
import { ExerciseSortSelect } from './ExerciseSortSelect';
import { ExerciseFilterPanel } from './ExerciseFilterPanel';
import { ExerciseSegments } from './ExerciseSegments';
import { FavouriteButton } from './FavouriteButton';
import { VirtualExerciseList } from './VirtualExerciseList';
import { useExerciseSort } from '@/lib/exerciseSort';
import { countActiveFilters, EMPTY_FILTERS, type ExerciseFilters } from '@/lib/exerciseFilters';
import { isSearchSubmit } from '@/lib/keyboardViewport';
import { useExerciseList, type ExerciseSegment } from '@/hooks/useExerciseList';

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
  // The element that scrolls the list; set as a callback ref because the dialog content mounts only while open.
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const pointerType = useRef('');

  const { items, segment: activeSegment, favouriteCount, recentCount } = useExerciseList({
    search,
    filters,
    sort,
    segment,
    onSegmentFallback: setSegment,
  });
  const activeFilterCount = countActiveFilters(filters);

  // A different query starts from the first result.
  useEffect(() => {
    if (scrollElement) scrollElement.scrollTop = 0;
  }, [scrollElement, search, filters, segment, sort]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      // Every opening starts from the whole list, not from the previous search.
      setSearch('');
      setFilters(EMPTY_FILTERS);
      setSegment('all');
      setPanelOpen(false);
    }
  };

  const handleSelect = (exercise: Exercise) => {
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
                aria-expanded={panelOpen}
                aria-controls="picker-filters"
                aria-label={activeFilterCount > 0 ? t('library.filtersAria', { count: activeFilterCount }) : t('library.filters')}
                onClick={() => setPanelOpen((v) => !v)}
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

            {panelOpen && (
              <div
                id="picker-filters"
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
                      <button
                        type="button"
                        onClick={() => handleSelect(exercise)}
                        className="min-w-0 flex-1 touch-manipulation rounded-lg border p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex gap-3">
                          {exercise.imageUrl && (
                            <img
                              src={exercise.imageUrl}
                              alt=""
                              width={48}
                              height={48}
                              className="h-12 w-12 flex-shrink-0 rounded bg-muted object-cover"
                              loading="lazy"
                              decoding="async"
                            />
                          )}
                          <div className="min-w-0 flex-1">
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
                          </div>
                        </div>
                      </button>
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

      <ExerciseDetailDialog
        exercise={detailExercise}
        open={detailExercise !== null}
        onOpenChange={(open) => { if (!open) setDetailExercise(null); }}
      />
    </>
  );
}
