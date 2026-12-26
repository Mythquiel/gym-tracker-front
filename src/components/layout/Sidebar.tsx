import { NavLink } from 'react-router-dom';
import { Home, Dumbbell, TrendingUp, Library, Settings, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n/useTranslation';
import { TranslationKey } from '@/i18n/translations';
import { useAuth } from '@/auth/AuthContext';
import { Logo } from '@/components/brand/Logo';

const navigation: { nameKey: TranslationKey; href: string; icon: typeof Home }[] = [
  { nameKey: 'nav.dashboard', href: '/dashboard', icon: Home },
  { nameKey: 'nav.workouts', href: '/workouts', icon: Dumbbell },
  { nameKey: 'nav.progress', href: '/progress', icon: TrendingUp },
  { nameKey: 'nav.exercises', href: '/exercises', icon: Library },
  { nameKey: 'nav.settings', href: '/settings', icon: Settings },
];
// Desktop sidebar only. On mobile the admin panel is reached from the Settings page.
const adminNavigation = { nameKey: 'nav.admin' as const, href: '/admin', icon: ShieldCheck };

/** Desktop navigation (lg and up). */
export function Sidebar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const items = user?.isAdmin ? [...navigation, adminNavigation] : navigation;

  return (
    <aside className="app-sidebar hidden w-64 shrink-0 flex-col bg-card lg:flex">
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 px-6 pb-4 pt-6">
          <div className="flex items-center gap-3">
            <Logo className="h-9 w-9" />
            <div className="min-w-0">
              <span className="block font-heading text-xl font-bold leading-tight tracking-tight">Gymmetry</span>
              <p className="whitespace-nowrap text-[10px] tracking-widest text-muted-foreground">LOG · TRACK · PROGRESS</p>
            </div>
          </div>
        </div>
        <nav aria-label={t('nav.main')} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map(({ nameKey, href, icon: Icon }) => (
            <NavLink key={href} to={href}
              className={({ isActive }) => cn(
                'flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}>
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {t(nameKey)}
            </NavLink>
          ))}
        </nav>
        <div className="shrink-0 p-4 text-center text-xs text-muted-foreground">Gymmetry v1.0</div>
      </div>
    </aside>
  );
}

/** The one navigation bar on mobile (below lg). Hidden on the active-workout route by Layout. */
export function MobileNavigation() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('nav.main')} className="app-bottom-nav grid shrink-0 grid-cols-5 gap-1 border-t border-border/60 bg-card lg:hidden">
      {navigation.map(({ nameKey, href, icon: Icon }) => (
        <NavLink key={href} to={href}
          className={({ isActive }) => cn(
            'group flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[10px] font-medium min-[360px]:text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
          )}>
          {({ isActive }) => (
            <>
              <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', isActive && 'bg-primary/15')}>
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" strokeWidth={isActive ? 2.5 : 2} />
              </span>
              <span className="max-w-full truncate">{t(nameKey === 'nav.dashboard' ? 'nav.home' : nameKey)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
