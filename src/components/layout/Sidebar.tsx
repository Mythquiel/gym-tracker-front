import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Dumbbell, TrendingUp, Library, Settings, ShieldCheck, Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useTranslation } from '@/i18n/useTranslation';
import { TranslationKey } from '@/i18n/translations';
import { useAuth } from '@/auth/AuthContext';

const navigation: { nameKey: TranslationKey; href: string; icon: typeof Home }[] = [
  { nameKey: 'nav.dashboard', href: '/dashboard', icon: Home },
  { nameKey: 'nav.workouts', href: '/workouts', icon: Dumbbell },
  { nameKey: 'nav.progress', href: '/progress', icon: TrendingUp },
  { nameKey: 'nav.exercises', href: '/exercises', icon: Library },
  { nameKey: 'nav.settings', href: '/settings', icon: Settings },
];
const adminNavigation = { nameKey: 'nav.admin' as const, href: '/admin', icon: ShieldCheck };

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const items = user?.isAdmin ? [...navigation, adminNavigation] : navigation;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b px-6 py-5 pr-16 lg:pr-6">
        <div className="flex items-center gap-2">
          <Dumbbell className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
          <span className="font-heading text-xl font-bold tracking-tight">Gymmetry</span>
        </div>
        <p className="mt-1 whitespace-nowrap text-[10px] tracking-widest text-muted-foreground">LOG · TRACK · PROGRESS</p>
      </div>
      <nav aria-label={t('nav.main')} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {items.map(({ nameKey, href, icon: Icon }) => (
          <NavLink key={href} to={href} onClick={onNavigate}
            className={({ isActive }) => cn(
              'flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}>
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            {t(nameKey)}
          </NavLink>
        ))}
      </nav>
      <div className="shrink-0 border-t p-4 text-center text-xs text-muted-foreground">Gymmetry v1.0</div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="app-sidebar hidden w-64 shrink-0 flex-col border-r bg-card lg:flex">
      <SidebarContent />
    </aside>
  );
}

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { t } = useTranslation();

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 lg:hidden" aria-label={t('nav.openMenu')}>
          <Menu className="h-6 w-6" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="app-menu w-80 max-w-[calc(100%-2rem)] p-0" aria-describedby={undefined}>
        <SheetTitle className="sr-only">{t('nav.main')}</SheetTitle>
        <SidebarContent onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

export function MobileNavigation() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('nav.main')} className="app-bottom-nav grid shrink-0 grid-cols-5 border-t bg-card lg:hidden">
      {navigation.map(({ nameKey, href, icon: Icon }) => (
        <NavLink key={href} to={href}
          className={({ isActive }) => cn(
            'flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium transition-colors sm:text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent'
          )}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t(nameKey === 'nav.dashboard' ? 'nav.home' : nameKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
