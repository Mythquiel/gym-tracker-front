import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  message: string;
  /** A button or link that leads out of the empty state. */
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

/** A successful response with nothing in it. Loading failures use ErrorState instead. */
export function EmptyState({ icon: Icon, message, action, compact = false, className }: EmptyStateProps) {
  return (
    <div
      data-testid="empty-state"
      className={cn(
        'flex flex-col items-center text-center',
        compact ? 'gap-2 py-4' : 'gap-4 rounded-2xl bg-card px-4 py-12',
        className,
      )}
    >
      <Icon className={cn('text-muted-foreground', compact ? 'h-6 w-6' : 'h-14 w-14')} aria-hidden="true" />
      <p className="text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}
