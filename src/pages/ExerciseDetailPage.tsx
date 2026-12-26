import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Dumbbell, Target, Layers, ListOrdered, Lightbulb, BarChart3, Plus, Check, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { useGymStore } from '@/store/useGymStore';
import {
  translateMuscle,
  translateEquipment,
  translateDifficulty,
  translateBodyPart,
  translateCategory,
} from '@/lib/translations';
import { CardioBadge } from '@/components/exercise/CardioBadge';
import { FavouriteButton } from '@/components/exercise/FavouriteButton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/i18n/useTranslation';

function ExerciseAnimation({ imageUrl, imageUrlPeak, t }: { imageUrl?: string; imageUrlPeak?: string; t: (key: any) => string }) {
  const [showPeak, setShowPeak] = useState(false);
  const [peakLoaded, setPeakLoaded] = useState(false);
  const [peakError, setPeakError] = useState(false);

  useEffect(() => {
    if (!imageUrlPeak || peakError) return;

    const interval = setInterval(() => {
      setShowPeak((prev) => !prev);
    }, 1200);

    return () => clearInterval(interval);
  }, [imageUrlPeak, peakError]);

  if (!imageUrl) {
    return (
      <div className="mx-auto flex aspect-[4/3] max-h-[min(36dvh,18rem)] w-full items-center justify-center rounded-xl bg-muted">
        <Dumbbell className="h-16 w-16 text-muted-foreground" />
      </div>
    );
  }

  const canAnimate = imageUrlPeak && peakLoaded && !peakError;

  return (
    <div className="relative mx-auto aspect-[4/3] max-h-[min(36dvh,18rem)] w-full overflow-hidden rounded-xl bg-muted">
      <img
        src={imageUrl}
        alt={t('exerciseDetail.startPosition')}
        className="absolute inset-0 w-full h-full object-contain transition-opacity duration-500"
        style={{ opacity: canAnimate && showPeak ? 0 : 1 }}
      />
      {imageUrlPeak && (
        <img
          src={imageUrlPeak}
          alt={t('exerciseDetail.peakPosition')}
          className="absolute inset-0 w-full h-full object-contain transition-opacity duration-500"
          style={{ opacity: canAnimate && showPeak ? 1 : 0 }}
          onLoad={() => setPeakLoaded(true)}
          onError={() => setPeakError(true)}
        />
      )}
    </div>
  );
}

export function ExerciseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { exercises, workouts, settings, addWorkout, addExerciseToWorkout, addSetToWorkoutExercise } = useGymStore();
  const lang = settings.language;
  const { t, lang: uiLang } = useTranslation();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [confirmStart, setConfirmStart] = useState(false);
  // Result of the last "add to workout", shown next to the button (a toast alone is easy to miss).
  const [result, setResult] = useState<
    { ok: true; workoutId: string; workoutName: string; setFailed: boolean } | { ok: false } | null
  >(null);

  useEffect(() => { setResult(null); }, [id]);

  const exercise = exercises.find((e) => e.id === id);

  if (!exercise) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">{t('exerciseDetail.notFound')}</p>
        <Button onClick={() => navigate('/exercises')} className="mt-4">
          {t('exerciseDetail.backToLibrary')}
        </Button>
      </div>
    );
  }

  const displayName = lang === 'en' && exercise.nameEn ? exercise.nameEn : exercise.name;
  const subtitle = lang === 'en'
    ? (exercise.name !== exercise.nameEn ? exercise.name : undefined)
    : (exercise.nameEn && exercise.nameEn !== exercise.name ? exercise.nameEn : undefined);
  const description = lang === 'pl' ? (exercise.descriptionPl || exercise.description) : exercise.description;
  const instructions = lang === 'pl' ? (exercise.instructionsPl || exercise.instructions) : exercise.instructions;
  const tips = lang === 'pl' ? (exercise.tipsPl || exercise.tips) : exercise.tips;

  // The workout in progress: the newest one that was not finished.
  const activeWorkout = workouts
    .filter((w) => !w.completed)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];

  /**
   * Adds this exercise to `workoutId`; cardio starts with one empty entry, as in the active workout's picker.
   * Throws only if the exercise itself was not added. If it was added but the cardio entry failed, it resolves
   * with `setFailed`, so a retry by the user cannot add the exercise a second time.
   */
  const addToWorkout = async (workoutId: string): Promise<{ setFailed: boolean }> => {
    const workoutExerciseId = await addExerciseToWorkout(workoutId, exercise.id);
    if (exercise.category !== 'cardio') return { setFailed: false };
    try {
      await addSetToWorkoutExercise(workoutId, workoutExerciseId);
      return { setFailed: false };
    } catch {
      return { setFailed: true };
    }
  };

  const handleAdd = async () => {
    if (!activeWorkout) {
      setConfirmStart(true);
      return;
    }
    setAdding(true);
    setResult(null);
    try {
      const { setFailed } = await addToWorkout(activeWorkout.id);
      setResult({ ok: true, workoutId: activeWorkout.id, workoutName: activeWorkout.name, setFailed });
      if (setFailed) toast({ title: t('library.addedWithoutSet') });
    } catch {
      setResult({ ok: false });
      toast({ title: t('library.addFailed'), variant: 'destructive' });
    } finally {
      setAdding(false);
    }
  };

  const handleStartWorkout = async () => {
    setAdding(true);
    try {
      const date = new Date();
      const workoutId = await addWorkout({
        name: t('library.defaultWorkoutName', { date: date.toLocaleDateString(uiLang === 'en' ? 'en-US' : 'pl-PL') }),
        // Local calendar day (toISOString would give the UTC day: yesterday for a workout started after midnight in Poland).
        date: format(date, 'yyyy-MM-dd'),
        completed: false,
      });
      setConfirmStart(false);
      try {
        const { setFailed } = await addToWorkout(workoutId);
        if (setFailed) toast({ title: t('library.addedWithoutSet') });
      } catch {
        // The workout exists now; it opens without the exercise and the user can add it from there.
        toast({ title: t('library.addFailed'), variant: 'destructive' });
      }
      navigate(`/workouts/active/${workoutId}`);
    } catch {
      setConfirmStart(false);
      setResult({ ok: false });
      toast({ title: t('library.addFailed'), variant: 'destructive' });
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 sm:space-y-6">
      <div className="flex items-center gap-2 sm:gap-4">
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={t('library.back')} onClick={() => navigate('/exercises')}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold sm:text-3xl">{displayName}</h1>
          {subtitle && (
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          )}
        </div>
        <FavouriteButton exerciseId={exercise.id} name={displayName} />
      </div>

      <ExerciseAnimation imageUrl={exercise.imageUrl} imageUrlPeak={exercise.imageUrlPeak} t={t} />

      <Button type="button" size="lg" className="h-12 w-full text-base" disabled={adding} onClick={handleAdd}>
        <Plus aria-hidden="true" />
        {t('library.addToWorkout')}
      </Button>

      {result?.ok && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/10 p-3">
          <p className="flex min-w-0 items-center gap-2 text-sm">
            <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0">{t('library.addedToWorkoutNamed', { name: displayName, workout: result.workoutName })}</span>
          </p>
          <Button type="button" variant="outline" size="sm" className="h-10 shrink-0" onClick={() => navigate(`/workouts/active/${result.workoutId}`)}>
            {t('library.goToWorkout')}
          </Button>
        </div>
      )}
      {result?.ok && result.setFailed && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          {t('library.addedWithoutSet')}
        </p>
      )}
      {result && !result.ok && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('library.addFailed')}
        </p>
      )}

      <AlertDialog open={confirmStart} onOpenChange={(open) => { if (!adding) setConfirmStart(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('library.noActiveWorkout')}</AlertDialogTitle>
            <AlertDialogDescription>{t('library.startWorkoutQuestion', { name: displayName })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={adding}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={adding}
              onClick={(e) => {
                e.preventDefault();
                void handleStartWorkout();
              }}
            >
              {t('library.startWorkout')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center gap-3">
            <Layers className="h-5 w-5 text-muted-foreground flex-shrink-0" />
            <div>
              <p className="text-sm text-muted-foreground">{t('exerciseDetail.category')}</p>
              <Badge variant="secondary" className="mt-1">
                {translateCategory(exercise.category)}
              </Badge>
            </div>
          </div>

          {exercise.difficulty && (
            <div className="flex items-center gap-3">
              <BarChart3 className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <div>
                <p className="text-sm text-muted-foreground">{t('exerciseDetail.difficulty')}</p>
                <Badge variant="secondary" className="mt-1">
                  {translateDifficulty(exercise.difficulty)}
                </Badge>
              </div>
            </div>
          )}

          {exercise.bodyPart && (
            <div className="flex items-center gap-3">
              <Target className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <div>
                <p className="text-sm text-muted-foreground">{t('exerciseDetail.bodyPart')}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <CardioBadge exercise={exercise} />
                  <Badge variant="secondary">{translateBodyPart(exercise.bodyPart)}</Badge>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <Target className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-muted-foreground">{t('exerciseDetail.primaryMuscles')}</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {exercise.muscleGroups.length > 0 ? (
                  exercise.muscleGroups.map((muscle) => (
                    <Badge key={muscle} variant="outline">{translateMuscle(muscle)}</Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">{t('exerciseDetail.none')}</span>
                )}
              </div>
            </div>
          </div>

          {exercise.secondaryMuscles && exercise.secondaryMuscles.length > 0 && (
            <div className="flex items-start gap-3">
              <Target className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">{t('exerciseDetail.secondaryMuscles')}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {exercise.secondaryMuscles.map((muscle) => (
                    <Badge key={muscle} variant="outline">{translateMuscle(muscle)}</Badge>
                  ))}
                </div>
              </div>
            </div>
          )}

          {exercise.equipment && exercise.equipment.length > 0 && (
            <div className="flex items-start gap-3">
              <Dumbbell className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">{t('exerciseDetail.equipment')}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {exercise.equipment.map((eq) => (
                    <Badge key={eq} variant="outline">{translateEquipment(eq)}</Badge>
                  ))}
                </div>
              </div>
            </div>
          )}

          {instructions && instructions.length > 0 && (
            <div className="flex items-start gap-3">
              <ListOrdered className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground mb-2">{t('exerciseDetail.instructions')}</p>
                <ol className="list-decimal list-inside space-y-1">
                  {instructions.map((step, i) => (
                    <li key={i} className="text-sm">{step}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {tips && tips.length > 0 && (
            <div className="flex items-start gap-3">
              <Lightbulb className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground mb-2">{t('exerciseDetail.tips')}</p>
                <ul className="list-disc list-inside space-y-1">
                  {tips.map((tip, i) => (
                    <li key={i} className="text-sm">{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {description && (
            <div className="pt-2 border-t">
              <p className="text-sm text-muted-foreground mb-1">{t('exerciseDetail.description')}</p>
              <p className="text-sm">{description}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
