import { ArrowLeft, LogOut, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/auth/AuthContext';
import { useGymStore } from '@/store/useGymStore';
import { useFlushSets } from '@/hooks/useFlushSets';
import { useTranslation } from '@/i18n/useTranslation';
import { useToast } from '@/hooks/use-toast';
import { Logo } from '@/components/brand/Logo';

export function Header({ activeWorkout = false }: { activeWorkout?: boolean }) {
  const { settings, updateSettings } = useGymStore();
  const { t } = useTranslation();
  const { logout } = useAuth();
  const { flushOrConfirm, flushDialog } = useFlushSets();
  const { toast } = useToast();

  // Values typed just before logging out must reach the server while the session is still valid.
  const handleLogout = async () => {
    // If something could not be saved, stay logged in (the user was told) instead of losing it.
    if (await flushOrConfirm()) logout();
  };

  return (
    <header className="app-header shrink-0 bg-background">
      <div className="flex min-h-16 items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          {activeWorkout ? (
            // Leaving does not end the workout: it stays open and the dashboard offers "Resume workout".
            <Button asChild variant="ghost" className="-ml-1 h-11 gap-1.5 px-2 text-base font-medium">
              <Link to="/dashboard" aria-label={t('nav.exitWorkoutLabel')}>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                {t('nav.exitWorkout')}
              </Link>
            </Button>
          ) : (
            <Link to="/dashboard" className="flex min-h-11 items-center gap-2.5 rounded-md font-heading text-lg font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden">
              <Logo className="h-8 w-8" />
              Gymmetry
            </Link>
          )}
        </div>
        <div className="flex shrink-0 items-center">
          <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0"
            aria-label={t(settings.darkMode ? 'nav.lightMode' : 'nav.darkMode')}
            onClick={async () => {
              // The theme changes at once; if the server did not take it, the store puts the old theme back and we say so.
              if (!(await updateSettings({ darkMode: !settings.darkMode }))) {
                toast({ title: t('sync.saveFailedTitle'), description: t('settings.revertedDesc'), variant: 'destructive' });
              }
            }}>
            {settings.darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={t('settings.logout')}>
                <LogOut className="h-5 w-5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('header.logoutTitle')}</AlertDialogTitle>
                <AlertDialogDescription>{t('header.logoutDesc')}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction onClick={handleLogout}>{t('settings.logout')}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      {flushDialog}
    </header>
  );
}
