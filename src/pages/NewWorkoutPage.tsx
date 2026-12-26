import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Dumbbell, Play } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';

export function NewWorkoutPage() {
  const navigate = useNavigate();
  const { addWorkout } = useGymStore();
  const { t, lang } = useTranslation();
  const [workoutName, setWorkoutName] = useState('');

  const defaultName = lang === 'en'
    ? `Workout ${new Date().toLocaleDateString('en-US')}`
    : `Trening ${new Date().toLocaleDateString('pl-PL')}`;

  const handleStartWorkout = async () => {
    const id = await addWorkout({
      name: workoutName || defaultName,
      date: new Date().toISOString().split('T')[0],
      completed: false,
    });

    navigate(`/workouts/active/${id}`);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/workouts')}
          className="h-11 w-11"
        >
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-2xl sm:text-3xl font-bold">{t('newWorkout.title')}</h1>
      </div>

      <Card className="border-2 border-primary/20">
        <CardContent className="pt-6 space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary" aria-hidden="true"><Dumbbell className="h-7 w-7" /></div>
            <h2 className="text-xl font-bold">{t('newWorkout.start')}</h2>
            <p className="text-muted-foreground">
              {t('newWorkout.addExercisesLater')}
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="workout-name" className="text-base">
                {t('newWorkout.namePlaceholder')}
              </Label>
              <Input
                id="workout-name"
                placeholder={defaultName}
                value={workoutName}
                onChange={(e) => setWorkoutName(e.target.value)}
                className="h-12 text-base"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleStartWorkout();
                  }
                }}
              />
              <p className="text-sm text-muted-foreground">
                {t('newWorkout.nameHint', { name: defaultName })}
              </p>
            </div>

            <Button
              size="lg"
              onClick={handleStartWorkout}
              className="w-full h-14 text-lg font-bold"
            >
              <Play className="h-6 w-6 mr-2" />
              {t('newWorkout.begin')}
            </Button>
          </div>

          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <p className="text-sm font-medium">{t('newWorkout.howItWorks')}</p>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>{t('newWorkout.step1')}</li>
              <li>{t('newWorkout.step2')}</li>
              <li>{t('newWorkout.step3')}</li>
              <li>{t('newWorkout.step4')}</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
