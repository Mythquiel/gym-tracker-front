import { useState, useMemo, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGymStore } from '@/store/useGymStore';
import { Exercise } from '@/types';
import {
  translateMuscle,
  translateDifficulty,
  translateEquipment,
  EQUIPMENT_FILTER_GROUPS,
} from '@/lib/translations';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/i18n/useTranslation';
import { isHiddenByPreferences } from '@/lib/exerciseFilters';
import { CardioBadge } from '@/components/exercise/CardioBadge';
import { ExerciseSortSelect } from '@/components/exercise/ExerciseSortSelect';
import { sortExercises, usageStats, useExerciseSort } from '@/lib/exerciseSort';
import { TranslationKey } from '@/i18n/translations';

const BODY_PART_KEYS: { value: string; key: TranslationKey }[] = [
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

const DIFFICULTY_KEYS: { value: string; key: TranslationKey }[] = [
  { value: 'beginner', key: 'difficulty.beginner' },
  { value: 'intermediate', key: 'difficulty.intermediate' },
  { value: 'advanced', key: 'difficulty.advanced' },
];

// Equipment filter options (without 'all')
const EQUIPMENT_OPTIONS = EQUIPMENT_FILTER_GROUPS.filter(g => g.value !== 'all');

function toggleInSet(set: Set<string>, value: string): Set<string> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function matchesEquipmentFilter(exercise: Exercise, selectedEquipment: Set<string>): boolean {
  if (selectedEquipment.size === 0) return true;

  const exerciseEquipment = exercise.equipment || [];

  for (const filterValue of selectedEquipment) {
    const group = EQUIPMENT_FILTER_GROUPS.find(g => g.value === filterValue);
    if (!group) continue;

    if (filterValue === 'none') {
      if (exerciseEquipment.length === 0 || exerciseEquipment.every(e => e === 'none')) return true;
    } else {
      if (exerciseEquipment.some(eq => group.keys.includes(eq))) return true;
    }
  }
  return false;
}

export function ExerciseLibraryPage() {
  const navigate = useNavigate();
  const { exercises, workouts, addExercise, deleteExercise, settings } = useGymStore();
  const [sort, setSort] = useExerciseSort();
  const lang = settings.language;
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [selectedBodyParts, setSelectedBodyParts] = useState<Set<string>>(new Set());
  const [selectedDifficulties, setSelectedDifficulties] = useState<Set<string>>(new Set());
  const [selectedEquipment, setSelectedEquipment] = useState<Set<string>>(new Set());
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const [newExercise, setNewExercise] = useState({
    name: '',
    category: 'strength' as Exercise['category'],
    muscleGroups: [] as string[],
    description: '',
  });

  const muscleGroupOptions = [
    'Klatka piersiowa', 'Plecy', 'Ramiona', 'Nogi', 'Brzuch',
    'Biceps', 'Triceps', 'Barki', 'Pośladki', 'Łydki',
  ];

  const hasActiveFilters = selectedBodyParts.size > 0 || selectedDifficulties.size > 0 || selectedEquipment.size > 0;

  const clearFilters = useCallback(() => {
    setSelectedBodyParts(new Set());
    setSelectedDifficulties(new Set());
    setSelectedEquipment(new Set());
  }, []);

  const { hiddenBodyParts, hiddenEquipment } = settings;

  const stats = useMemo(() => usageStats(workouts), [workouts]);

  const filteredExercises = useMemo(() => {
    const matching = exercises.filter((exercise) => {
      if (isHiddenByPreferences(exercise, hiddenBodyParts, hiddenEquipment)) return false;

      const searchLower = search.toLowerCase();
      const matchesSearch = !search
        || exercise.name.toLowerCase().includes(searchLower)
        || (exercise.nameEn && exercise.nameEn.toLowerCase().includes(searchLower));
      const GLUTE_MUSCLES = ['gluteus_maximus', 'gluteus_medius', 'gluteus_minimus'];
      const matchesBodyPart = selectedBodyParts.size === 0
        || (exercise.bodyPart && selectedBodyParts.has(exercise.bodyPart))
        || (selectedBodyParts.has('cardio') && exercise.category === 'cardio')
        || (selectedBodyParts.has('glutes') && exercise.muscleGroups.some(m => GLUTE_MUSCLES.includes(m)));
      const matchesDifficulty = selectedDifficulties.size === 0 || (exercise.difficulty && selectedDifficulties.has(exercise.difficulty));
      const matchesEquip = matchesEquipmentFilter(exercise, selectedEquipment);
      return matchesSearch && matchesBodyPart && matchesDifficulty && matchesEquip;
    });
    return sortExercises(matching, sort, stats, lang);
  }, [exercises, search, selectedBodyParts, selectedDifficulties, selectedEquipment, hiddenBodyParts, hiddenEquipment, sort, stats, lang]);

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
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('exerciseLibrary.title')}</h1>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="h-12 w-full sm:w-auto">
              <Plus className="h-5 w-5 mr-2" />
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
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="strength">{t('category.strength')}</SelectItem>
                    <SelectItem value="cardio">{t('category.cardio')}</SelectItem>
                    <SelectItem value="flexibility">{t('category.stretching')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t('exerciseLibrary.muscleGroups')}</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {muscleGroupOptions.map((muscle) => (
                    <Badge
                      key={muscle}
                      variant={newExercise.muscleGroups.includes(muscle) ? 'default' : 'outline'}
                      className="min-h-11 sm:min-h-0 cursor-pointer"
                      onClick={() => toggleMuscleGroup(muscle)}
                    >
                      {muscle}
                    </Badge>
                  ))}
                </div>
              </div>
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

      <div className="flex flex-col gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            placeholder={t('exerciseLibrary.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-12 text-base"
          />
        </div>

        <ExerciseSortSelect value={sort} onChange={setSort} className="h-12 w-full sm:w-72" />

        {/* Filters — multi-select badges */}
        <div className="flex flex-col gap-2.5">
          <div className="flex gap-2 flex-wrap items-center">
            <span className="text-sm text-muted-foreground w-14 flex-shrink-0">{t('exerciseLibrary.bodyPart')}</span>
            {BODY_PART_KEYS.filter(bp => !hiddenBodyParts.includes(bp.value)).map((bp) => (
              <Badge
                key={bp.value}
                variant={selectedBodyParts.has(bp.value) ? 'default' : 'outline'}
                className="min-h-11 sm:min-h-0 cursor-pointer px-2.5 py-1 text-xs touch-manipulation"
                onClick={() => setSelectedBodyParts(prev => toggleInSet(prev, bp.value))}
              >
                {t(bp.key)}
              </Badge>
            ))}
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <span className="text-sm text-muted-foreground w-14 flex-shrink-0">{t('exerciseLibrary.equipment')}</span>
            {EQUIPMENT_OPTIONS.filter(eq => !hiddenEquipment.includes(eq.value)).map((eq) => (
              <Badge
                key={eq.value}
                variant={selectedEquipment.has(eq.value) ? 'default' : 'outline'}
                className="min-h-11 sm:min-h-0 cursor-pointer px-2.5 py-1 text-xs touch-manipulation"
                onClick={() => setSelectedEquipment(prev => toggleInSet(prev, eq.value))}
              >
                {eq.label}
              </Badge>
            ))}
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <span className="text-sm text-muted-foreground w-14 flex-shrink-0">{t('exerciseLibrary.level')}</span>
            {DIFFICULTY_KEYS.map((d) => (
              <Badge
                key={d.value}
                variant={selectedDifficulties.has(d.value) ? 'default' : 'outline'}
                className="min-h-11 sm:min-h-0 cursor-pointer px-2.5 py-1 text-xs touch-manipulation"
                onClick={() => setSelectedDifficulties(prev => toggleInSet(prev, d.value))}
              >
                {t(d.key)}
              </Badge>
            ))}
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={clearFilters}
              >
                <X className="h-3 w-3 mr-1" />
                {t('exerciseLibrary.clearFilters')}
              </Button>
            )}
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {filteredExercises.length} {t('exerciseLibrary.exerciseCount')}
      </p>

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {filteredExercises.map((exercise) => (
          <Card
            key={exercise.id}
            className="overflow-hidden min-h-11 sm:min-h-0 cursor-pointer transition-shadow hover:shadow-lg"
            onClick={() => navigate(`/exercises/${exercise.id}`)}
          >
            <div className="flex p-3 gap-3">
              {exercise.imageUrl ? (
                <img
                  src={exercise.imageUrl}
                  alt={exercise.name}
                  className="w-16 h-16 rounded-lg object-cover flex-shrink-0 bg-muted"
                  loading="lazy"
                />
              ) : (
                <div className="w-16 h-16 rounded-lg bg-muted flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm leading-tight line-clamp-2">{lang === 'en' && exercise.nameEn ? exercise.nameEn : exercise.name}</h3>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  <CardioBadge exercise={exercise} className="text-[10px] px-1.5 py-0" />
                  {exercise.muscleGroups.slice(0, 2).map((muscle) => (
                    <Badge key={muscle} variant="secondary" className="text-[10px] px-1.5 py-0">
                      {translateMuscle(muscle)}
                    </Badge>
                  ))}
                  {exercise.muscleGroups.length > 2 && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      +{exercise.muscleGroups.length - 2}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-1 mt-1 text-[10px] text-muted-foreground">
                  {exercise.equipment && exercise.equipment.length > 0 && exercise.equipment[0] !== 'none' && (
                    <span>{translateEquipment(exercise.equipment[0])}</span>
                  )}
                  {exercise.difficulty && (
                    <span>
                      {exercise.equipment && exercise.equipment.length > 0 && exercise.equipment[0] !== 'none' ? ' · ' : ''}
                      {translateDifficulty(exercise.difficulty)}
                    </span>
                  )}
                </div>
              </div>
              {exercise.isCustom && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 flex-shrink-0"
                  onClick={(e) => { e.stopPropagation(); deleteExercise(exercise.id); }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {filteredExercises.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">{t('exerciseLibrary.noResults')}</p>
        </div>
      )}
    </div>
  );
}
