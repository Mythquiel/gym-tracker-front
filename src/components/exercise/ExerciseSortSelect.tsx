import { ArrowUpDown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EXERCISE_SORTS, type ExerciseSort } from '@/lib/exerciseSort';
import { useTranslation } from '@/i18n/useTranslation';
import type { TranslationKey } from '@/i18n/translations';

export function ExerciseSortSelect({
  value,
  onChange,
  className,
}: {
  value: ExerciseSort;
  onChange: (sort: ExerciseSort) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Select value={value} onValueChange={(v) => onChange(v as ExerciseSort)}>
      <SelectTrigger className={className} aria-label={t('exerciseSort.label')}>
        <ArrowUpDown className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {EXERCISE_SORTS.map((sort) => (
          <SelectItem key={sort} value={sort}>
            {t(`exerciseSort.${sort}` as TranslationKey)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
