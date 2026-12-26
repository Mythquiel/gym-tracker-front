import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
}

/**
 * Gymmetry mark: a rounded tile with a "G" whose crossbar sits on the horizontal centre line, flanked by two
 * mirrored notches (the "symmetry"). Inline SVG, colours follow the theme tokens.
 */
export function Logo({ className }: LogoProps) {
  return (
    <svg viewBox="0 0 32 32" role="img" aria-hidden="true" focusable="false" className={cn('h-8 w-8 shrink-0', className)}>
      <rect width="32" height="32" rx="9" fill="hsl(var(--primary))" />
      <path
        d="M22.5 10.6A8.2 8.2 0 1 0 24.2 16H16.8"
        fill="none"
        stroke="hsl(var(--primary-foreground))"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M4.2 13.2v5.6M27.8 13.2v5.6" stroke="hsl(var(--primary-foreground))" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
