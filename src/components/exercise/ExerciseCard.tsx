import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { translateDifficulty, translateEquipment, translateMuscle } from '@/lib/translations';
import { useTranslation } from '@/i18n/useTranslation';
import type { Exercise } from '@/types';
import { CardioBadge } from './CardioBadge';
import { FavouriteButton } from './FavouriteButton';

interface ExerciseCardProps {
  exercise: Exercise;
  lang: 'pl' | 'en';
  onDelete?: (exercise: Exercise) => void;
}

/**
 * One exercise in the library. The card is a link to the detail page; the star and the delete button
 * are siblings of the link (nesting buttons in a link is invalid and breaks keyboard and screen readers).
 */
export const ExerciseCard = memo(function ExerciseCard({ exercise, lang, onDelete }: ExerciseCardProps) {
  const { t } = useTranslation();
  const name = lang === 'en' && exercise.nameEn ? exercise.nameEn : exercise.name;
  const firstEquipment = exercise.equipment?.[0];
  const showEquipment = !!firstEquipment && firstEquipment !== 'none';

  return (
    <div className="flex h-full items-stretch overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-shadow hover:shadow-lg">
      <Link
        to={`/exercises/${exercise.id}`}
        className="flex min-w-0 flex-1 touch-manipulation gap-3 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {exercise.imageUrl ? (
          <img
            src={exercise.imageUrl}
            alt=""
            width={64}
            height={64}
            className="h-16 w-16 flex-shrink-0 rounded-lg bg-muted object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="h-16 w-16 flex-shrink-0 rounded-lg bg-muted" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-medium leading-tight">{name}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <CardioBadge exercise={exercise} className="px-1.5 py-0 text-[10px]" />
            {/* One muscle plus a count keeps every card the same compact height; all muscles are on the detail page. */}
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
          {(showEquipment || exercise.difficulty) && (
            <p className="mt-1 text-[10px] text-muted-foreground">
              {showEquipment && translateEquipment(firstEquipment)}
              {showEquipment && exercise.difficulty && ' · '}
              {exercise.difficulty && translateDifficulty(exercise.difficulty)}
            </p>
          )}
        </div>
      </Link>
      <div className="flex shrink-0 flex-col items-center justify-between gap-2 py-1 pr-1">
        <FavouriteButton exerciseId={exercise.id} name={name} />
        {exercise.isCustom && onDelete && (
          <button
            type="button"
            aria-label={t('library.deleteExercise', { name })}
            onClick={() => onDelete(exercise)}
            className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
});
