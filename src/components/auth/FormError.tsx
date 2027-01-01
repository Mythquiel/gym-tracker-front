import { TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

/** An error for a whole form. Icon + text (colour is not the only signal); announced when it appears. */
export function FormError({ id, children, className }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <div
      id={id}
      role="alert"
      aria-live="assertive"
      className={cn('flex items-start gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive', className)}
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </div>
  );
}
