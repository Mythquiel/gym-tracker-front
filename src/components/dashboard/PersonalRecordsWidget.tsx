import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useGymStore } from '@/store/useGymStore';
import { formatDate } from '@/lib/utils';
import { Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '@/i18n/useTranslation';

export function PersonalRecordsWidget() {
  const { getPersonalRecords, settings } = useGymStore();
  const records = getPersonalRecords().slice(0, 5);
  const { t } = useTranslation();

  if (records.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-yellow-500" />
          {t('dashboard.personalRecords')}
        </CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/progress">{t('dashboard.viewAll')}</Link>
        </Button>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {records.map((record) => (
            <div
              key={record.exerciseId}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-accent/50"
            >
              <div className="space-y-1">
                <p className="font-medium text-sm">{record.exerciseName}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(record.date)}
                </p>
              </div>
              <Badge variant="secondary" className="text-sm font-bold">
                {record.weight} {settings.weightUnit} × {record.reps}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
