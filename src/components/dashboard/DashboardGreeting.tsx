import { useAuth } from '@/auth/AuthContext';
import { useTranslation } from '@/i18n/useTranslation';
import { dateLocale } from './dashboardUtils';

export function DashboardGreeting() {
  const { user } = useAuth();
  const { t, lang } = useTranslation();
  const name = (user?.displayName || user?.username || '').trim();
  const today = new Date().toLocaleDateString(dateLocale(lang), { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="min-w-0">
      <h1 className="truncate font-heading text-3xl font-bold tracking-tight sm:text-4xl">
        {name ? t('dashboard.greeting', { name }) : t('dashboard.greetingAnon')}
      </h1>
      <p className="mt-1 text-base text-muted-foreground first-letter:uppercase">{today}</p>
    </div>
  );
}
