import { NavLink } from 'react-router-dom';
import {
  Home,
  Dumbbell,
  TrendingUp,
  Library,
  Settings,
  ShieldCheck,
  Menu
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useState } from 'react';
import { useTranslation } from '@/i18n/useTranslation';
import { TranslationKey } from '@/i18n/translations';
import { useAuth } from '@/auth/AuthContext';

const adminNavigation: { nameKey: TranslationKey; href: string; icon: typeof Home } = {
  nameKey: 'nav.admin',
  href: '/admin',
  icon: ShieldCheck,
};

const navigation: { nameKey: TranslationKey; href: string; icon: typeof Home }[] = [
  { nameKey: 'nav.dashboard', href: '/dashboard', icon: Home },
  { nameKey: 'nav.workouts', href: '/workouts', icon: Dumbbell },
  { nameKey: 'nav.progress', href: '/progress', icon: TrendingUp },
  { nameKey: 'nav.exercises', href: '/exercises', icon: Library },
  { nameKey: 'nav.settings', href: '/settings', icon: Settings },
];

function SidebarContent() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const items = user?.isAdmin ? [...navigation, adminNavigation] : navigation;

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col px-6 py-5 border-b">
        <div className="flex items-center gap-2">
          <Dumbbell className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold font-heading tracking-tight">Gymmetry</h1>
        </div>
        <p className="text-[10px] text-muted-foreground tracking-widest mt-1 ml-8">LOG · TRACK · PROGRESS</p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.nameKey}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-4 px-4 py-4 rounded-xl text-base font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-md'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )
              }
            >
              <Icon className="h-6 w-6" />
              {t(item.nameKey)}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t">
        <p className="text-xs text-muted-foreground text-center">
          Gymmetry v1.0
        </p>
      </div>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Mobile Sidebar */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild className="md:hidden">
          <Button
            variant="ghost"
            size="icon"
            className="fixed top-3 left-3 z-40 h-12 w-12"
          >
            <Menu className="h-7 w-7" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-72">
          <SidebarContent />
        </SheetContent>
      </Sheet>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 border-r bg-card">
        <SidebarContent />
      </aside>
    </>
  );
}
