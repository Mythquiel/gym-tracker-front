import { useState, type HTMLAttributes } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useTranslation } from '@/i18n/useTranslation';
import { cn } from '@/lib/utils';

export interface ReorderControls {
  /** 0-based position in the list and the list length. */
  index: number;
  total: number;
  /** Pointer handlers from useExerciseReorder: dragging starts only from the handle. */
  handleProps: HTMLAttributes<HTMLElement>;
  /** True once after a drag ended (or until the next press): the click that follows a drag is ignored. */
  consumeDragClick: () => boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

interface ReorderHandleProps {
  name: string;
  controls: ReorderControls;
  className?: string;
}

/**
 * The grip at the top-left of an exercise card: press and drag to move the card (see useExerciseReorder), or tap it
 * for a menu with "Move up" / "Move down". The menu is the way to reorder with VoiceOver, a keyboard or when dragging is
 * awkward; it is a real button with a full label (name and position), >= 44 px.
 * Only this element has `touch-action: none`, so scrolling the list by touching the rest of the card keeps working.
 */
export function ReorderHandle({ name, controls, className }: ReorderHandleProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { index, total, handleProps, consumeDragClick, onMoveUp, onMoveDown } = controls;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          {...handleProps}
          // A tap (no drag) opens the menu. Radix would open it on press, which would fight with dragging.
          onClick={() => { if (consumeDragClick() || open) return; setOpen(true); }}
          aria-label={t('reorder.handle', { name, position: index + 1, total })}
          data-reorder-handle=""
          className={cn(
            'absolute left-0 top-0 z-10 flex h-16 w-11 touch-none select-none items-center justify-center rounded-tl-2xl text-muted-foreground',
            'cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            '[-webkit-touch-callout:none]',
            className,
          )}
        >
          <GripVertical className="h-5 w-5" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="bottom" className="min-w-44">
        <DropdownMenuItem disabled={index === 0} onSelect={onMoveUp} className="min-h-11 gap-2 text-base">
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
          {t('reorder.moveUp')}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === total - 1} onSelect={onMoveDown} className="min-h-11 gap-2 text-base">
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
          {t('reorder.moveDown')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
