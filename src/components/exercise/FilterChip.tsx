import * as React from 'react';
import { cn } from '@/lib/utils';

interface FilterChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> {
  pressed: boolean;
}

/** A toggle chip: a real button that announces its state (`aria-pressed`) and has a visible focus ring. */
export const FilterChip = React.forwardRef<HTMLButtonElement, FilterChipProps>(
  ({ pressed, className, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={pressed}
      className={cn(
        'inline-flex min-h-10 shrink-0 touch-manipulation items-center justify-center whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        pressed
          ? 'border-transparent bg-primary text-primary-foreground shadow'
          : 'border-input bg-background text-foreground hover:bg-accent',
        className
      )}
      {...props}
    />
  )
);
FilterChip.displayName = 'FilterChip';
