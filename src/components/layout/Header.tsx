import { Dumbbell, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { MobileMenu } from './Sidebar';

export function Header() {
  const { settings, updateSettings } = useGymStore();
  const { t } = useTranslation();

  return (
    <header className="app-header shrink-0 border-b bg-card">
      <div className="flex min-h-16 items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <MobileMenu />
          <Link to="/dashboard" className="flex min-h-11 items-center gap-2 rounded-md font-heading text-lg font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden">
            <Dumbbell className="h-5 w-5 text-primary" aria-hidden="true" />
            Gymmetry
          </Link>
        </div>
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0"
          aria-label={t(settings.darkMode ? 'nav.lightMode' : 'nav.darkMode')}
          onClick={() => updateSettings({ darkMode: !settings.darkMode })}>
          {settings.darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </Button>
      </div>
    </header>
  );
}
