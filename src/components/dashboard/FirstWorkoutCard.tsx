import { Dumbbell } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useTranslation } from '@/i18n/useTranslation';

/** Shown instead of zeros and empty charts while the account has no finished workout. */
export function FirstWorkoutCard() {
  const { t } = useTranslation();
  return (
    <Card className="surface-hero">
      <CardContent className="flex flex-col items-start gap-4 p-6 sm:p-8">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary" aria-hidden="true">
          <Dumbbell className="h-7 w-7" />
        </span>
        <div className="space-y-2">
          <h2 className="font-heading text-2xl font-bold tracking-tight">{t('dashboard.firstTitle')}</h2>
          <p className="max-w-prose text-muted-foreground">{t('dashboard.firstDesc')}</p>
        </div>
      </CardContent>
    </Card>
  );
}
