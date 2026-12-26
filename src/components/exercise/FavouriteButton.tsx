import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n/useTranslation';
import { useFavouriteExercises } from '@/hooks/useFavouriteExercises';

/** Star toggle for an exercise. A separate button next to the card link, never nested inside it. */
export function FavouriteButton({ exerciseId, name, className }: { exerciseId: string; name: string; className?: string }) {
  const { t } = useTranslation();
  const { isFavourite, toggleFavourite } = useFavouriteExercises();
  const active = isFavourite(exerciseId);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={t(active ? 'library.removeFavourite' : 'library.addFavourite', { name })}
      onClick={() => toggleFavourite(exerciseId)}
      className={cn(
        'flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active && 'text-amber-500',
        className
      )}
    >
      <Star className={cn('h-5 w-5', active && 'fill-current')} aria-hidden="true" />
    </button>
  );
}
