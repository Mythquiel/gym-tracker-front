import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check, X } from 'lucide-react';
import { Set } from '@/types';
import { cn } from '@/lib/utils';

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
  return (
    <div className={cn(
      "flex items-center gap-3 p-3 rounded-lg border-2 transition-all",
      set.completed
        ? "bg-primary/10 border-primary shadow-sm"
        : "bg-card hover:border-primary/30"
    )}>
      <span className="text-base font-bold w-10 text-center">{index + 1}</span>

      {showWeight && (
        <div className="flex-1 space-y-1">
          <label className="text-xs text-muted-foreground font-medium">Ciężar (kg)</label>
          <Input
            type="number"
            step="0.5"
            placeholder="0"
            value={set.weight || ''}
            onChange={(e) => onUpdate({ weight: parseFloat(e.target.value) || undefined })}
            className="text-center text-lg font-bold h-12 border-2"
          />
        </div>
      )}

      {showReps && (
        <div className="flex-1 space-y-1">
          <label className="text-xs text-muted-foreground font-medium">Powtórzenia</label>
          <Input
            type="number"
            placeholder="0"
            value={set.reps || ''}
            onChange={(e) => onUpdate({ reps: parseInt(e.target.value) || undefined })}
            className="text-center text-lg font-bold h-12 border-2"
          />
        </div>
      )}

      {showDuration && (
        <div className="flex-1 space-y-1">
          <label className="text-xs text-muted-foreground font-medium">Sekundy</label>
          <Input
            type="number"
            placeholder="0"
            value={set.duration || ''}
            onChange={(e) => onUpdate({ duration: parseInt(e.target.value) || undefined })}
            className="text-center text-lg font-bold h-12 border-2"
          />
        </div>
      )}

      <div className="flex gap-2">
        <Button
          size="lg"
          variant={set.completed ? "default" : "outline"}
          onClick={() => onUpdate({ completed: !set.completed })}
          className="h-12 w-12"
        >
          <Check className="h-5 w-5" />
        </Button>

        <Button
          size="lg"
          variant="ghost"
          onClick={onDelete}
          className="h-12 w-12"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
