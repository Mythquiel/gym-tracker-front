import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { parseISO } from 'date-fns';
import { Trophy } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { dateLocale } from './dashboardUtils';

export function PersonalRecordsWidget() {
  const workouts = useGymStore((s) => s.workouts);
  const getPersonalRecords = useGymStore((s) => s.getPersonalRecords);
  const weightUnit = useGymStore((s) => s.settings.weightUnit);
  const { t, lang } = useTranslation();

  // Latest records first.
  const records = useMemo(
    () => getPersonalRecords().sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime()).slice(0, 5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workouts],
  );

  if (records.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 font-heading text-lg">
          <Trophy className="h-5 w-5 text-record" aria-hidden="true" />
          {t('dashboard.personalRecords')}
        </CardTitle>
        <Button variant="ghost" size="sm" asChild className="-mr-2 h-9 text-sm text-muted-foreground">
          <Link to="/progress">{t('dashboard.viewAll')}</Link>
        </Button>
      </CardHeader>
      <CardContent>
        <ul className="space-y-4">
          {records.map((record) => (
            <li key={record.exerciseId} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{record.exerciseName}</p>
                <p className="text-xs text-muted-foreground">
                  {parseISO(record.date).toLocaleDateString(dateLocale(lang), { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
              <p className="shrink-0 font-heading text-xl font-bold tabular-nums text-record">
                {record.weight}
                <span className="ml-0.5 text-sm font-semibold">{weightUnit}</span>
                <span className="mx-1 text-sm font-medium text-muted-foreground">×</span>
                {record.reps}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
