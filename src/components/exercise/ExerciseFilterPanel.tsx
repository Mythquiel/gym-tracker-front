import { useTranslation } from '@/i18n/useTranslation';
import { useGymStore } from '@/store/useGymStore';
import {
  BODY_PART_OPTIONS,
  CATEGORY_OPTIONS,
  DIFFICULTY_OPTIONS,
  EQUIPMENT_OPTIONS,
  toggleInSet,
  type ExerciseFilters,
} from '@/lib/exerciseFilters';
import { FilterChip } from './FilterChip';

interface ExerciseFilterPanelProps {
  filters: ExerciseFilters;
  onChange: (filters: ExerciseFilters) => void;
  /** The picker also filters by type (strength / cardio / stretching). */
  showCategory?: boolean;
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-2 text-sm font-medium text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/** Body part, equipment, difficulty (and optionally type) as toggle chips. Respects the user's hidden body parts/equipment. */
export function ExerciseFilterPanel({ filters, onChange, showCategory = false }: ExerciseFilterPanelProps) {
  const { t } = useTranslation();
  const { hiddenBodyParts, hiddenEquipment } = useGymStore((s) => s.settings);

  return (
    <div className="space-y-5">
      <Group label={t('library.bodyPart')}>
        {BODY_PART_OPTIONS.filter((o) => !hiddenBodyParts.includes(o.value)).map((o) => (
          <FilterChip
            key={o.value}
            pressed={filters.bodyParts.has(o.value)}
            onClick={() => onChange({ ...filters, bodyParts: toggleInSet(filters.bodyParts, o.value) })}
          >
            {t(o.key)}
          </FilterChip>
        ))}
      </Group>
      <Group label={t('library.equipment')}>
        {EQUIPMENT_OPTIONS.filter((o) => !hiddenEquipment.includes(o.value)).map((o) => (
          <FilterChip
            key={o.value}
            pressed={filters.equipment.has(o.value)}
            onClick={() => onChange({ ...filters, equipment: toggleInSet(filters.equipment, o.value) })}
          >
            {o.label}
          </FilterChip>
        ))}
      </Group>
      <Group label={t('library.level')}>
        {DIFFICULTY_OPTIONS.map((o) => (
          <FilterChip
            key={o.value}
            pressed={filters.difficulties.has(o.value)}
            onClick={() => onChange({ ...filters, difficulties: toggleInSet(filters.difficulties, o.value) })}
          >
            {t(o.key)}
          </FilterChip>
        ))}
      </Group>
      {showCategory && (
        <Group label={t('library.type')}>
          {CATEGORY_OPTIONS.map((o) => (
            <FilterChip
              key={o.value}
              pressed={filters.categories.has(o.value)}
              onClick={() => onChange({ ...filters, categories: toggleInSet(filters.categories, o.value) })}
            >
              {t(o.key)}
            </FilterChip>
          ))}
        </Group>
      )}
    </div>
  );
}
