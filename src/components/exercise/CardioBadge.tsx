import { HeartPulse } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n/useTranslation';
import type { Exercise } from '@/types';

/** Marks cardio exercises as cardio, not only by the muscles they happen to use. Renders nothing for others. */
export function CardioBadge({ exercise, className }: { exercise: Pick<Exercise, 'category'>; className?: string }) {
  const { t } = useTranslation();
  if (exercise.category !== 'cardio') return null;
  return (
    <Badge className={cn('gap-1', className)}>
      <HeartPulse className="h-3 w-3" aria-hidden="true" />
      {t('category.cardio')}
    </Badge>
  );
}
