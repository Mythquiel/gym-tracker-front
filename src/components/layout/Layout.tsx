import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar, MobileNavigation } from './Sidebar';
import { Header } from './Header';
import { Toaster } from '@/components/ui/toaster';
import { useGymStore } from '@/store/useGymStore';

export function Layout() {
  const { settings, loading, initializeData } = useGymStore();
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => { initializeData(); }, [initializeData]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);
  useEffect(() => { mainRef.current?.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="app-shell flex overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Header />
        <main ref={mainRef} className="app-main min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain" aria-busy={loading}>
          {loading ? (
            <div className="flex min-h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
            </div>
          ) : <Outlet />}
        </main>
        <MobileNavigation />
      </div>
      <Toaster />
    </div>
  );
}
