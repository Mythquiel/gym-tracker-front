import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Dumbbell, Target, Layers, ListOrdered, Lightbulb, BarChart3 } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import {
  translateMuscle,
  translateEquipment,
  translateDifficulty,
  translateBodyPart,
  translateCategory,
} from '@/lib/translations';
import { CardioBadge } from '@/components/exercise/CardioBadge';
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
      <div className="w-full aspect-[4/3] bg-muted rounded-xl flex items-center justify-center">
        <Dumbbell className="h-16 w-16 text-muted-foreground" />
      </div>
    );
  }

  const canAnimate = imageUrlPeak && peakLoaded && !peakError;

  return (
    <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-muted">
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
  const { exercises, settings } = useGymStore();
  const lang = settings.language;
  const { t } = useTranslation();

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

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/exercises')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold">{displayName}</h1>
          {subtitle && (
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          )}
        </div>
      </div>

      <ExerciseAnimation imageUrl={exercise.imageUrl} imageUrlPeak={exercise.imageUrlPeak} t={t} />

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
