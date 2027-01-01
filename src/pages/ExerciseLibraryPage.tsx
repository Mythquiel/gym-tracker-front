import { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { Exercise } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { removeFavourite } from '@/hooks/useFavouriteExercises';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/i18n/useTranslation';
import { useToast } from '@/hooks/use-toast';
import type { TranslationKey } from '@/i18n/translations';
import { useExerciseSort } from '@/lib/exerciseSort';
import {
  BODY_PART_OPTIONS,
  activeFilterChips,
  countActiveFilters,
  EMPTY_FILTERS,
  QUICK_BODY_PARTS,
  toggleInSet,
  withoutFilterValue,
  type ExerciseFilters,
} from '@/lib/exerciseFilters';
import { useExerciseList, type ExerciseSegment } from '@/hooks/useExerciseList';
import { useScrollParent } from '@/hooks/useScrollParent';
import { useHeldKeyboardInset } from '@/hooks/useHeldKeyboardInset';
import { useCollapseOnScroll } from '@/hooks/useCollapseOnScroll';
import { cn } from '@/lib/utils';
import { isSearchSubmit } from '@/lib/keyboardViewport';
import { ActiveFilterChips } from '@/components/exercise/ActiveFilterChips';
import { ExerciseCard } from '@/components/exercise/ExerciseCard';
import { ExerciseFilterSheet } from '@/components/exercise/ExerciseFilterSheet';
import { ExerciseSegments } from '@/components/exercise/ExerciseSegments';
import { FilterChip } from '@/components/exercise/FilterChip';
import { VirtualExerciseList } from '@/components/exercise/VirtualExerciseList';

/** Cards per row: 1 on phones, 2 from `sm`, 3 from `lg` (same breakpoints as the old grid). */
function useColumns(): number {
  const [columns, setColumns] = useState(() => columnsFor(window.innerWidth));
  useEffect(() => {
    const update = () => setColumns(columnsFor(window.innerWidth));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return columns;
}

function columnsFor(width: number): number {
  return width >= 1024 ? 3 : width >= 640 ? 2 : 1;
}

/** "1 ćwiczenie", "2 ćwiczenia", "5 ćwiczeń" (Polish plural rules); English only has one/other. */
function countKey(count: number, lang: 'pl' | 'en'): TranslationKey {
  if (count === 1) return 'library.countOne';
  if (lang === 'pl') {
    const last = count % 10;
    const lastTwo = count % 100;
    if (last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return 'library.countFew';
  }
  return 'library.countMany';
}

const MUSCLE_GROUP_OPTIONS = [
  'Klatka piersiowa', 'Plecy', 'Ramiona', 'Nogi', 'Brzuch',
  'Biceps', 'Triceps', 'Barki', 'Pośladki', 'Łydki',
];

export function ExerciseLibraryPage() {
  const { addExercise, deleteExercise, settings } = useGymStore();
  const { toast } = useToast();
  const [sort, setSort] = useExerciseSort();
  const lang = settings.language;
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);
  const [segment, setSegment] = useState<ExerciseSegment>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Exercise | null>(null);
  const [deleting, setDeleting] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const listAnchorRef = useRef<HTMLDivElement>(null);
  const scrollElement = useScrollParent(pageRef);
  const listSectionRef = useRef<HTMLDivElement>(null);
  useHeldKeyboardInset(scrollElement, listSectionRef);
  const selectedBodyParts = activeFilterChips(filters).filter((c) => c.group === 'bodyParts');
  const quickRowRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  // GYM-23: scrolling down hides the quick body part row (the search field stays sticky); scrolling back up by a bit
  // or reaching the top shows it again. The row's height plus the 0.5rem gap is what the collapse gives back.
  const { collapsed: quickRowCollapsed } = useCollapseOnScroll(scrollElement, {
    config: { expandTravel: 48 },
    contentAbove: true,
    // With a body part selected the collapsed bar keeps a row with that selection, so the height given back is ~0.
    getFreed: () => (selectedBodyParts.length > 0 ? 0 : (quickRowRef.current?.offsetHeight ?? 0) + 8),
  });
  // A focused chip in the hidden row would lose focus into nowhere: park it on the sticky bar (not the search field,
  // which would open the keyboard).
  // Likewise when a chip of the compact row was tapped and the new filter scrolled the list up: the row is gone again.
  const compactChipTapped = useRef(false);
  useLayoutEffect(() => {
    const lost = document.activeElement === document.body || document.activeElement === null;
    if (quickRowCollapsed && quickRowRef.current?.contains(document.activeElement)) {
      barRef.current?.focus({ preventScroll: true });
    } else if (!quickRowCollapsed && compactChipTapped.current && lost) {
      barRef.current?.focus({ preventScroll: true });
    }
    compactChipTapped.current = false;
  }, [quickRowCollapsed]);
  const columns = useColumns();

  const [newExercise, setNewExercise] = useState({
    name: '',
    category: 'strength' as Exercise['category'],
    muscleGroups: [] as string[],
    description: '',
  });

  const { items, segment: activeSegment, favouriteCount, recentCount } = useExerciseList({
    search,
    filters,
    sort,
    segment,
    onSegmentFallback: setSegment,
  });

  const activeFilterCount = countActiveFilters(filters);
  const { hiddenBodyParts } = settings;
  const quickBodyParts = BODY_PART_OPTIONS.filter(
    (o) => QUICK_BODY_PARTS.includes(o.value) && !hiddenBodyParts.includes(o.value)
  );

  // A new query/filter/sort starts at the first result instead of wherever the old list was scrolled to.
  const queryKey = `${search}|${[...filters.bodyParts]}|${[...filters.equipment]}|${[...filters.difficulties]}|${sort}|${activeSegment}`;
  const firstRender = useRef(true);
  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!scrollElement || !listAnchorRef.current) return;
    const top =
      listAnchorRef.current.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top + scrollElement.scrollTop;
    const target = Math.max(0, top - 120);
    if (scrollElement.scrollTop > target) scrollElement.scrollTop = target;
  }, [queryKey, scrollElement]);

  const clearFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);

  const requestDelete = useCallback((exercise: Exercise) => setPendingDelete(exercise), []);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteExercise(pendingDelete.id);
      removeFavourite(pendingDelete.id);
      setPendingDelete(null);
    } catch {
      toast({ title: t('activeWorkout.actionFailed'), variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  const handleAddExercise = async () => {
    if (newExercise.name && newExercise.muscleGroups.length > 0) {
      await addExercise(newExercise);
      setNewExercise({ name: '', category: 'strength', muscleGroups: [], description: '' });
      setIsDialogOpen(false);
    }
  };

  const toggleMuscleGroup = (muscle: string) => {
    setNewExercise((prev) => ({
      ...prev,
      muscleGroups: prev.muscleGroups.includes(muscle)
        ? prev.muscleGroups.filter((m) => m !== muscle)
        : [...prev.muscleGroups, muscle],
    }));
  };

  return (
    <div ref={pageRef} className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold sm:text-3xl">{t('exerciseLibrary.title')}</h1>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="h-10">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('exerciseLibrary.addExercise')}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('exerciseLibrary.newExercise')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">{t('exerciseLibrary.name')}</Label>
                <Input
                  id="name"
                  value={newExercise.name}
                  onChange={(e) => setNewExercise((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="category">{t('exerciseLibrary.category')}</Label>
                <Select
                  value={newExercise.category}
                  onValueChange={(value: Exercise['category']) =>
                    setNewExercise((prev) => ({ ...prev, category: value }))
                  }
                >
                  <SelectTrigger id="category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="strength">{t('category.strength')}</SelectItem>
                    <SelectItem value="cardio">{t('category.cardio')}</SelectItem>
                    <SelectItem value="flexibility">{t('category.stretching')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium leading-none">{t('exerciseLibrary.muscleGroups')}</legend>
                <div className="flex flex-wrap gap-2">
                  {MUSCLE_GROUP_OPTIONS.map((muscle) => (
                    <FilterChip
                      key={muscle}
                      pressed={newExercise.muscleGroups.includes(muscle)}
                      onClick={() => toggleMuscleGroup(muscle)}
                    >
                      {muscle}
                    </FilterChip>
                  ))}
                </div>
              </fieldset>
              <div>
                <Label htmlFor="description">{t('exerciseLibrary.descriptionOptional')}</Label>
                <Textarea
                  id="description"
                  value={newExercise.description}
                  onChange={(e) => setNewExercise((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder={t('exerciseLibrary.descriptionPlaceholder')}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>{t('common.cancel')}</Button>
              <Button onClick={handleAddExercise}>{t('common.add')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Sticky: the search and the quick body part chips stay in reach while scrolling the list.
          <main> has 1/1.5/2rem of padding and sticky offsets are measured inside it, so the bar pulls itself up by the
          same amount (negative top) and pads its content back down; otherwise the list shows through above it. */}
      <div ref={barRef} tabIndex={-1} className="sticky -top-4 z-20 outline-none -mx-4 space-y-2 border-b bg-background/95 px-4 pb-2 pt-4 backdrop-blur sm:-top-6 sm:-mx-6 sm:px-6 sm:pt-6 lg:-top-8 lg:-mx-8 lg:px-8 lg:pt-8">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              aria-label={t('exerciseLibrary.searchPlaceholder')}
              placeholder={t('exerciseLibrary.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              // The search key closes the keyboard; the phrase and the results stay.
              onKeyDown={(e) => {
                if (!isSearchSubmit(e)) return; // not while an IME composition is being confirmed
                e.preventDefault();
                e.currentTarget.blur();
              }}
              className="h-11 pl-10 pr-10 text-base"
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
            ref={filtersButtonRef}
            type="button"
            variant="outline"
            className="h-11 shrink-0 gap-2 px-3"
            aria-haspopup="dialog"
            aria-label={activeFilterCount > 0 ? t('library.filtersAria', { count: activeFilterCount }) : t('library.filters')}
            onClick={() => setFiltersOpen(true)}
          >
            <SlidersHorizontal aria-hidden="true" />
            <span>{t('library.filters')}</span>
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

        <div
          ref={quickRowRef}
          role="group"
          aria-label={t('library.quickBodyParts')}
          className={cn(
            '-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden',
            quickRowCollapsed ? 'hidden' : 'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150'
          )}
        >
          {quickBodyParts.map((o) => (
            <FilterChip
              key={o.value}
              pressed={filters.bodyParts.has(o.value)}
              onClick={() => setFilters((f) => ({ ...f, bodyParts: toggleInSet(f.bodyParts, o.value) }))}
            >
              {t(o.key)}
            </FilterChip>
          ))}
        </div>
        {quickRowCollapsed && selectedBodyParts.length > 0 && (
          <ActiveFilterChips
            chips={selectedBodyParts}
            label={t('exerciseSelector.activeFilters')}
            onRemove={(chip) => {
              compactChipTapped.current = true;
              setFilters((f) => withoutFilterValue(f, chip.group, chip.value));
            }}
            onEmptied={() => filtersButtonRef.current?.focus({ preventScroll: true })}
          />
        )}
      </div>

      {/* With a keyboard open the page is not shorter (iOS): bottom padding, kept until the scroll position no longer
          needs it, lets the last results scroll above the keyboard without the list jumping when it closes. */}
      <div ref={listSectionRef} className="mt-3 space-y-3">
        <ExerciseSegments
          value={activeSegment}
          onChange={setSegment}
          favouriteCount={favouriteCount}
          recentCount={recentCount}
        />
        <div ref={listAnchorRef} className="flex min-h-9 items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t(countKey(items.length, lang), { count: items.length })}
          </p>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" className="h-9 text-xs text-muted-foreground" onClick={clearFilters}>
              <X className="h-3 w-3" aria-hidden="true" />
              {t('exerciseLibrary.clearFilters')}
            </Button>
          )}
        </div>

        <VirtualExerciseList
          items={items}
          scrollElement={scrollElement}
          columns={columns}
          estimateSize={92}
          label={t('library.exerciseList')}
          renderItem={(exercise) => <ExerciseCard exercise={exercise} lang={lang} onDelete={requestDelete} />}
        />

        {items.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-muted-foreground">{t('exerciseLibrary.noResults')}</p>
          </div>
        )}
      </div>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => { if (!open && !deleting) setPendingDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('library.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('library.deleteDescription', {
                name: pendingDelete ? (lang === 'en' && pendingDelete.nameEn ? pendingDelete.nameEn : pendingDelete.name) : '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ExerciseFilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        onFiltersChange={setFilters}
        sort={sort}
        onSortChange={setSort}
        resultCount={items.length}
      />
    </div>
  );
}
