import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { Set } from '@/types';
import { useTranslation } from '@/i18n/useTranslation';

interface SetInputProps {
  set: Set;
  index: number;
  showWeight?: boolean;
  showReps?: boolean;
  showDuration?: boolean;
  onUpdate: (updates: Partial<Set>) => void;
  onDelete: () => void;
}

export function SetInput({
  set,
  index,
  showWeight = true,
  showReps = true,
  showDuration = false,
  onUpdate,
  onDelete,
}: SetInputProps) {
  const { t } = useTranslation();

  const [localWeight, setLocalWeight] = useState(set.weight?.toString() ?? '');
  const [localReps, setLocalReps] = useState(set.reps?.toString() ?? '');
  const [localDuration, setLocalDuration] = useState(set.duration?.toString() ?? '');

  useEffect(() => {
    setLocalWeight(set.weight?.toString() ?? '');
  }, [set.weight]);

  useEffect(() => {
    setLocalReps(set.reps?.toString() ?? '');
  }, [set.reps]);

  useEffect(() => {
    setLocalDuration(set.duration?.toString() ?? '');
  }, [set.duration]);

  const handleWeightBlur = () => {
    const parsed = parseFloat(localWeight);
    onUpdate({ weight: isNaN(parsed) ? undefined : parsed });
  };

  const handleRepsBlur = () => {
    const parsed = parseInt(localReps);
    onUpdate({ reps: isNaN(parsed) ? undefined : parsed });
  };

  const handleDurationBlur = () => {
    const parsed = parseInt(localDuration);
    onUpdate({ duration: isNaN(parsed) ? undefined : parsed });
  };

  return (
    <div className="flex items-center gap-2 p-2 sm:gap-3 sm:p-3 rounded-lg border bg-card">
      <span className="text-base font-bold w-5 shrink-0 sm:w-8 text-center text-muted-foreground">{index + 1}</span>

      {showWeight && (
        <div className="min-w-0 flex-1 space-y-1">
          <label className="text-xs text-muted-foreground font-medium">{t('setInput.weight')}</label>
          <Input
            type="number"
            inputMode="decimal"
            aria-label={t('setInput.weight')}
            step="0.5"
            placeholder="0"
            value={localWeight}
            onChange={(e) => setLocalWeight(e.target.value)}
            onBlur={handleWeightBlur}
            className="px-1 text-center text-lg font-bold h-12"
          />
        </div>
      )}

      {showReps && (
        <div className="min-w-0 flex-1 space-y-1">
          <label className="text-xs text-muted-foreground font-medium">{t('setInput.reps')}</label>
          <Input
            type="number"
            inputMode="numeric"
            aria-label={t('setInput.reps')}
            placeholder="0"
            value={localReps}
            onChange={(e) => setLocalReps(e.target.value)}
            onBlur={handleRepsBlur}
            className="px-1 text-center text-lg font-bold h-12"
          />
        </div>
      )}

      {showDuration && (
        <div className="min-w-0 flex-1 space-y-1">
          <label className="text-xs text-muted-foreground font-medium">{t('setInput.seconds')}</label>
          <Input
            type="number"
            inputMode="numeric"
            aria-label={t('setInput.seconds')}
            placeholder="0"
            value={localDuration}
            onChange={(e) => setLocalDuration(e.target.value)}
            onBlur={handleDurationBlur}
            className="px-1 text-center text-lg font-bold h-12"
          />
        </div>
      )}

      <Button
        variant="ghost"
        size="icon"
        onClick={onDelete}
        aria-label={t('common.delete')}
        className="h-10 w-10 flex-shrink-0 text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
