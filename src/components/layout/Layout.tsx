import { useEffect, useRef } from 'react';
import { Outlet, matchPath, useLocation } from 'react-router-dom';
import { Sidebar, MobileNavigation } from './Sidebar';
import { Header } from './Header';
import { Toaster } from '@/components/ui/toaster';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';

export function Layout() {
  const { settings, loading, initializeData } = useGymStore();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const mainRef = useRef<HTMLElement>(null);
  // The active workout is a focused screen: no bottom navigation, a back control in the header instead.
  const activeWorkout = !!matchPath('/workouts/active/:id', pathname);

  useEffect(() => { initializeData(); }, [initializeData]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);
  useEffect(() => { mainRef.current?.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="app-shell flex overflow-hidden bg-background" data-immersive={activeWorkout}>
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Header activeWorkout={activeWorkout} />
        <main ref={mainRef} className="app-main min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain" aria-busy={loading}>
          {loading ? (
            <div className="flex min-h-64 items-center justify-center" role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" aria-hidden="true" />
              <span className="sr-only">{t('state.loading')}</span>
            </div>
          ) : <Outlet />}
        </main>
        {!activeWorkout && <MobileNavigation />}
      </div>
      <Toaster />
    </div>
  );
}
