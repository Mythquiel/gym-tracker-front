import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Trophy } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { getExerciseProgress } from '@/lib/calculations';
import { formatDate, formatWeight } from '@/lib/utils';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { format } from 'date-fns';
import { useTranslation } from '@/i18n/useTranslation';

export function ProgressPage() {
  const { workouts, exercises, getPersonalRecords, settings } = useGymStore();
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const { t } = useTranslation();

  const personalRecords = getPersonalRecords();

  // Get exercises that have been performed
  const performedExercises = exercises.filter((exercise) =>
    workouts.some((workout) =>
      workout.exercises.some((we) => we.exerciseId === exercise.id && workout.completed)
    )
  );

  const progressData = selectedExerciseId
    ? getExerciseProgress(workouts, selectedExerciseId)
    : null;

  const chartData = progressData?.dataPoints.map((point) => ({
    date: format(new Date(point.date), 'dd MMM'),
    weight: point.weight,
    volume: point.volume,
    oneRepMax: point.oneRepMax,
  }));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('progress.title')}</h1>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" />
            {t('progress.personalRecords')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {personalRecords.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              {t('progress.doFirstWorkouts')}
            </p>
          ) : (
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
              {personalRecords.map((record) => (
                <div
                  key={record.exerciseId}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border bg-card"
                >
                  <div className="space-y-1">
                    <p className="font-medium">{record.exerciseName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(record.date)}
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-sm font-bold">
                    {formatWeight(record.weight, settings.weightUnit)} × {record.reps}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {performedExercises.length > 0 && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{t('progress.exerciseProgress')}</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={selectedExerciseId} onValueChange={setSelectedExerciseId}>
                <SelectTrigger>
                  <SelectValue placeholder={t('progress.selectExercise')} />
                </SelectTrigger>
                <SelectContent>
                  {performedExercises.map((exercise) => (
                    <SelectItem key={exercise.id} value={exercise.id}>
                      {exercise.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {progressData && chartData && chartData.length > 0 && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>{t('progress.weightAnd1RM')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis
                        dataKey="date"
                        className="text-xs"
                        tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      />
                      <YAxis
                        className="text-xs"
                        tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--popover))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '0.5rem',
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="weight"
                        stroke="hsl(var(--primary))"
                        name={`${t('progress.weight')} (${settings.weightUnit})`}
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="oneRepMax"
                        stroke="hsl(var(--destructive))"
                        name="1RM"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Volume</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis
                        dataKey="date"
                        className="text-xs"
                        tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      />
                      <YAxis
                        className="text-xs"
                        tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--popover))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '0.5rem',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="volume"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.3}
                        name="Volume"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </>
          )}

          {selectedExerciseId && (!progressData || !chartData || chartData.length === 0) && (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">
                  {t('progress.noData')}
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {performedExercises.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              {t('progress.doFirstWorkoutsProgress')}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
