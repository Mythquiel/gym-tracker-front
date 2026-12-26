import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { Set } from '@/types';
import { useTranslation } from '@/i18n/useTranslation';
import { flushPendingSets } from '@/store/useGymStore';

interface SetInputProps {
  set: Set;
  index: number;
  showWeight?: boolean;
  showReps?: boolean;
  showDuration?: boolean;
  showDistance?: boolean;
  /** Hide the set number, e.g. for a single cardio entry. */
  hideIndex?: boolean;
  onUpdate: (updates: Partial<Set>) => void;
  onDelete: () => void;
}

function splitDuration(total: number | undefined): { h: string; m: string; s: string } {
  if (!total || total <= 0) return { h: '', m: '', s: '' };
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  return { h: h ? String(h) : '', m: m ? String(m) : '', s: s ? String(s) : '' };
}

/** Total seconds from the three fields; undefined while all of them are empty. */
function joinDuration(h: string, m: string, s: string): number | undefined {
  const parts = [h, m, s].map((v) => parseInt(v, 10));
  if (parts.every(isNaN)) return undefined;
  const [hh, mm, ss] = parts.map((v) => (isNaN(v) || v < 0 ? 0 : v));
  return hh * 3600 + mm * 60 + ss;
}

/** Distance is typed in km and stored in metres. */
function kmToMeters(text: string): number | undefined {
  const km = parseFloat(text.replace(',', '.'));
  return isNaN(km) || km < 0 ? undefined : Math.round(km * 1000);
}

function metersToKm(meters: number | undefined): string {
  return meters === undefined ? '' : String(Math.round(meters / 10) / 100);
}

function sameNumber(text: string, value: number | undefined): boolean {
  if (value === undefined) return text.trim() === '' || isNaN(parseFloat(text));
  return parseFloat(text) === value;
}

export function SetInput({
  set,
  index,
  showWeight = true,
  showReps = true,
  showDuration = false,
  showDistance = false,
  hideIndex = false,
  onUpdate,
  onDelete,
}: SetInputProps) {
  const { t } = useTranslation();

  const [localWeight, setLocalWeight] = useState(set.weight?.toString() ?? '');
  const [localReps, setLocalReps] = useState(set.reps?.toString() ?? '');
  const [localDistance, setLocalDistance] = useState(metersToKm(set.distance));
  const [dur, setDur] = useState(() => splitDuration(set.duration));

  // Follow the store only when it holds a different number than what is typed ("5." must stay "5.").
  useEffect(() => {
    setLocalWeight((prev) => (sameNumber(prev, set.weight) ? prev : set.weight?.toString() ?? ''));
  }, [set.weight]);

  useEffect(() => {
    setLocalReps((prev) => (sameNumber(prev, set.reps) ? prev : set.reps?.toString() ?? ''));
  }, [set.reps]);

  // Hours, minutes and seconds are typed separately; only re-split when the store holds a different total.
  useEffect(() => {
    setDur((prev) => (joinDuration(prev.h, prev.m, prev.s) === set.duration ? prev : splitDuration(set.duration)));
  }, [set.duration]);

  useEffect(() => {
    setLocalDistance((prev) => (kmToMeters(prev) === set.distance ? prev : metersToKm(set.distance)));
  }, [set.distance]);

  // Every keystroke goes to the store at once, so adding a set (or finishing) always sees the latest value
  // even on iOS, where tapping a button does not blur the focused field.
  const handleWeightChange = (value: string) => {
    setLocalWeight(value);
    const parsed = parseFloat(value);
    onUpdate({ weight: isNaN(parsed) ? undefined : parsed });
  };

  const handleRepsChange = (value: string) => {
    setLocalReps(value);
    const parsed = parseInt(value);
    onUpdate({ reps: isNaN(parsed) ? undefined : parsed });
  };

  const handleDurationChange = (part: 'h' | 'm' | 's', value: string) => {
    const next = { ...dur, [part]: value.replace(/\D/g, '') };
    setDur(next);
    onUpdate({ duration: joinDuration(next.h, next.m, next.s) });
  };

  const handleDistanceChange = (value: string) => {
    if (!/^[0-9]*[.,]?[0-9]*$/.test(value)) return;
    setLocalDistance(value);
    onUpdate({ distance: kmToMeters(value) });
  };

  // A failure shows up in the sync status (and blocks finishing the workout), so no toast per blur.
  const commit = () => { flushPendingSets().catch(() => {}); };

  // On leaving a field, show the time normalised (90 s becomes 1 min 30 s).
  const commitDuration = () => {
    setDur(splitDuration(joinDuration(dur.h, dur.m, dur.s)));
    commit();
  };

  return (
    <div className="flex items-center gap-2 p-2 sm:gap-3 sm:p-3 rounded-lg border bg-card">
      {!hideIndex && (
        <span className="text-base font-bold w-5 shrink-0 sm:w-8 text-center text-muted-foreground">{index + 1}</span>
      )}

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
            onChange={(e) => handleWeightChange(e.target.value)}
            onBlur={commit}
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
            onChange={(e) => handleRepsChange(e.target.value)}
            onBlur={commit}
            className="px-1 text-center text-lg font-bold h-12"
          />
        </div>
      )}

      {(showDuration || showDistance) && (
        <div className="min-w-0 flex-1 space-y-2">
        {showDuration && (
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground font-medium">{t('setInput.duration')}</label>
            <div className="flex gap-1.5">
              {([
                ['h', 'setInput.hoursShort'],
                ['m', 'setInput.minutesShort'],
                ['s', 'setInput.secondsShort'],
              ] as const).map(([part, labelKey]) => (
                <div key={part} className="min-w-0 flex-1">
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    aria-label={t(labelKey)}
                    placeholder="0"
                    value={dur[part]}
                    onChange={(e) => handleDurationChange(part, e.target.value)}
                    onBlur={commitDuration}
                    className="px-1 text-center text-lg font-bold h-12"
                  />
                  <span className="mt-0.5 block text-center text-[10px] text-muted-foreground">{t(labelKey)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
          {showDistance && (
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">{t('setInput.distanceKm')}</label>
              <Input
                type="text"
                inputMode="decimal"
                aria-label={t('setInput.distanceKm')}
                placeholder="0"
                value={localDistance}
                onChange={(e) => handleDistanceChange(e.target.value)}
                onBlur={commit}
                className="px-1 text-center text-lg font-bold h-12"
              />
            </div>
          )}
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
