import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, Info } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { Exercise } from '@/types';
import { translateMuscle, translateEquipment, EQUIPMENT_FILTER_GROUPS } from '@/lib/translations';
import { useTranslation } from '@/i18n/useTranslation';
import { TranslationKey } from '@/i18n/translations';
import { ExerciseDetailDialog } from './ExerciseDetailDialog';
import { CardioBadge } from './CardioBadge';
import { ExerciseSortSelect } from './ExerciseSortSelect';
import { sortExercises, usageStats, useExerciseSort } from '@/lib/exerciseSort';
import { isHiddenByPreferences } from '@/lib/exerciseFilters';

interface ExerciseSelectorProps {
  onSelect: (exerciseId: string) => void;
  trigger?: React.ReactNode;
  variant?: 'button' | 'fab';
}

const BODY_PART_KEYS: { value: string; key: TranslationKey }[] = [
  { value: 'all', key: 'bodyPart.all' },
  { value: 'chest', key: 'bodyPart.chest' },
  { value: 'back', key: 'bodyPart.back' },
  { value: 'shoulders', key: 'bodyPart.shoulders' },
  { value: 'upper_arms', key: 'bodyPart.arms' },
  { value: 'forearms', key: 'bodyPart.forearms' },
  { value: 'upper_legs', key: 'bodyPart.legs' },
  { value: 'glutes', key: 'bodyPart.glutes' },
  { value: 'lower_legs', key: 'bodyPart.calves' },
  { value: 'core', key: 'bodyPart.abs' },
  { value: 'full_body', key: 'bodyPart.fullBody' },
  { value: 'cardio', key: 'bodyPart.cardio' },
];

export function ExerciseSelector({ onSelect, trigger, variant = 'button' }: ExerciseSelectorProps) {
  const { exercises, workouts, settings } = useGymStore();
  const [sort, setSort] = useExerciseSort();
  const lang = settings.language;
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBodyPart, setSelectedBodyPart] = useState<string>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('all');
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);

  const categories: { value: string; key: TranslationKey }[] = [
    { value: 'all', key: 'bodyPart.all' },
    { value: 'strength', key: 'category.strength' },
    { value: 'cardio', key: 'category.cardio' },
    { value: 'flexibility', key: 'category.stretching' },
  ];

  const { hiddenBodyParts, hiddenEquipment } = settings;

  const visibleBodyParts = BODY_PART_KEYS.filter(bp => bp.value === 'all' || !hiddenBodyParts.includes(bp.value));
  const visibleEquipment = EQUIPMENT_FILTER_GROUPS.filter(eq => eq.value === 'all' || !hiddenEquipment.includes(eq.value));

  const filteredUnsorted = exercises.filter((exercise) => {
    if (isHiddenByPreferences(exercise, hiddenBodyParts, hiddenEquipment)) return false;

    const searchLower = search.toLowerCase();
    const matchesName = exercise.name.toLowerCase().includes(searchLower);
    const matchesNameEn = exercise.nameEn?.toLowerCase().includes(searchLower) ?? false;
    const matchesMuscleGroups = exercise.muscleGroups.some(muscle =>
      translateMuscle(muscle).toLowerCase().includes(searchLower)
    );
    const matchesSearch = search === '' || matchesName || matchesNameEn || matchesMuscleGroups;
    const matchesCategory = selectedCategory === 'all' || exercise.category === selectedCategory;
    const GLUTE_MUSCLES = ['gluteus_maximus', 'gluteus_medius', 'gluteus_minimus'];
    const matchesBodyPart = selectedBodyPart === 'all'
      || exercise.bodyPart === selectedBodyPart
      || (selectedBodyPart === 'cardio' && exercise.category === 'cardio')
      || (selectedBodyPart === 'glutes' && exercise.muscleGroups.some(m => GLUTE_MUSCLES.includes(m)));
    const matchesEquip = selectedEquipment === 'all' || (() => {
      const group = EQUIPMENT_FILTER_GROUPS.find(g => g.value === selectedEquipment);
      if (!group) return true;
      const eq = exercise.equipment || [];
      if (selectedEquipment === 'none') return eq.length === 0 || eq.every(e => e === 'none');
      return eq.some(e => group.keys.includes(e));
    })();
    return matchesSearch && matchesCategory && matchesBodyPart && matchesEquip;
  });

  const stats = useMemo(() => usageStats(workouts), [workouts]);
  const filteredExercises = useMemo(
    () => sortExercises(filteredUnsorted, sort, stats, lang),
    [filteredUnsorted, sort, stats, lang]
  );

  const handleSelect = (exercise: Exercise) => {
    onSelect(exercise.id);
    setOpen(false);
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
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          {trigger || defaultTrigger}
        </DialogTrigger>
        <DialogContent className="flex max-w-2xl flex-col gap-3 overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>{t('exerciseSelector.title')}</DialogTitle>
          </DialogHeader>

          {/* One bounded scroll area (flex + min-h-0): on iOS this scrolls the list instead of the page behind it. */}
          <div className="-mx-1 min-h-0 flex-1 touch-pan-y space-y-4 overflow-y-auto overscroll-contain px-1 [-webkit-overflow-scrolling:touch]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('exerciseSelector.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-11"
              />
            </div>

            <ExerciseSortSelect value={sort} onChange={setSort} className="h-11" />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 [&>div]:min-w-0 [&>div:last-child]:col-span-2 sm:[&>div:last-child]:col-span-1">
              <div>
                <p className="text-sm font-medium mb-2 text-muted-foreground">{t('exerciseSelector.bodyPart')}</p>
                <Select value={selectedBodyPart} onValueChange={setSelectedBodyPart}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {visibleBodyParts.map((bp) => (
                      <SelectItem key={bp.value} value={bp.value}>{t(bp.key)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-sm font-medium mb-2 text-muted-foreground">{t('exerciseSelector.equipment')}</p>
                <Select value={selectedEquipment} onValueChange={setSelectedEquipment}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {visibleEquipment.map((eq) => (
                      <SelectItem key={eq.value} value={eq.value}>{eq.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-sm font-medium mb-2 text-muted-foreground">{t('exerciseSelector.type')}</p>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.value} value={category.value}>{t(category.key)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <div className="space-y-2">
                {filteredExercises.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">{t('exerciseSelector.noResults')}</p>
                ) : (
                  filteredExercises.map((exercise) => (
                    <div
                      key={exercise.id}
                      className="flex items-center gap-2"
                    >
                      <button
                        onClick={() => handleSelect(exercise)}
                        className="min-w-0 flex-1 text-left p-3 rounded-lg border hover:bg-accent transition-colors"
                      >
                        <div className="flex gap-3">
                          {exercise.imageUrl && (
                            <img
                              src={exercise.imageUrl}
                              alt={exercise.name}
                              className="w-12 h-12 rounded object-cover flex-shrink-0 bg-muted"
                              loading="lazy"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm">{lang === 'en' && exercise.nameEn ? exercise.nameEn : exercise.name}</div>
                            <div className="flex flex-wrap gap-1 mt-1">
                              <CardioBadge exercise={exercise} className="text-[10px] px-1.5 py-0" />
                              {exercise.muscleGroups.slice(0, 3).map((muscle) => (
                                <Badge key={muscle} variant="secondary" className="text-[10px] px-1.5 py-0">
                                  {translateMuscle(muscle)}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 flex-shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailExercise(exercise);
                        }}
                        title={t('exerciseDetail.description')}
                      >
                        <Info className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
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
