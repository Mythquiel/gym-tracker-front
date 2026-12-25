import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dumbbell, Target, Layers, ListOrdered, Lightbulb, BarChart3 } from 'lucide-react';
import { Exercise } from '@/types';
import {
  translateMuscle,
  translateEquipment,
  translateDifficulty,
  translateBodyPart,
  translateCategory,
} from '@/lib/translations';
import { useTranslation } from '@/i18n/useTranslation';
import { useGymStore } from '@/store/useGymStore';

interface ExerciseDetailDialogProps {
  exercise: Exercise | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function ExerciseAnimation({ imageUrl, imageUrlPeak, t }: { imageUrl?: string; imageUrlPeak?: string; t: (key: any) => string }) {
  const [showPeak, setShowPeak] = useState(false);
  const [peakLoaded, setPeakLoaded] = useState(false);
  const [peakError, setPeakError] = useState(false);

  useEffect(() => {
    if (!imageUrlPeak || peakError) return;
    const interval = setInterval(() => setShowPeak((prev) => !prev), 1200);
    return () => clearInterval(interval);
  }, [imageUrlPeak, peakError]);

  if (!imageUrl) {
    return (
      <div className="w-full aspect-[4/3] bg-muted rounded-xl flex items-center justify-center">
        <Dumbbell className="h-12 w-12 text-muted-foreground" />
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

export function ExerciseDetailDialog({ exercise, open, onOpenChange }: ExerciseDetailDialogProps) {
  const { t } = useTranslation();
  const { settings } = useGymStore();
  const lang = settings.language;

  if (!exercise) return null;

  const displayName = lang === 'en' && exercise.nameEn ? exercise.nameEn : exercise.name;
  const subtitle = lang === 'en'
    ? (exercise.name !== exercise.nameEn ? exercise.name : undefined)
    : (exercise.nameEn && exercise.nameEn !== exercise.name ? exercise.nameEn : undefined);
  const description = lang === 'pl' ? (exercise.descriptionPl || exercise.description) : exercise.description;
  const instructions = lang === 'pl' ? (exercise.instructionsPl || exercise.instructions) : exercise.instructions;
  const tips = lang === 'pl' ? (exercise.tipsPl || exercise.tips) : exercise.tips;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] p-0">
        <DialogHeader className="px-6 pt-6 pb-0">
          <DialogTitle className="text-xl">{displayName}</DialogTitle>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </DialogHeader>
        <ScrollArea className="max-h-[calc(85vh-80px)] px-6 pb-6">
          <div className="space-y-4 pt-2">
            <ExerciseAnimation imageUrl={exercise.imageUrl} imageUrlPeak={exercise.imageUrlPeak} t={t} />

            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{translateCategory(exercise.category)}</Badge>
              {exercise.difficulty && (
                <Badge variant="secondary">{translateDifficulty(exercise.difficulty)}</Badge>
              )}
              {exercise.bodyPart && (
                <Badge variant="secondary">{translateBodyPart(exercise.bodyPart)}</Badge>
              )}
            </div>

            <div className="flex items-start gap-3">
              <Target className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground font-medium">{t('exerciseDetail.primaryMuscles')}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {exercise.muscleGroups.length > 0 ? (
                    exercise.muscleGroups.map((muscle) => (
                      <Badge key={muscle} variant="outline" className="text-xs">{translateMuscle(muscle)}</Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">{t('exerciseDetail.none')}</span>
                  )}
                </div>
              </div>
            </div>

            {exercise.secondaryMuscles && exercise.secondaryMuscles.length > 0 && (
              <div className="flex items-start gap-3">
                <Target className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground font-medium">{t('exerciseDetail.secondaryMuscles')}</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {exercise.secondaryMuscles.map((muscle) => (
                      <Badge key={muscle} variant="outline" className="text-xs">{translateMuscle(muscle)}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {exercise.equipment && exercise.equipment.length > 0 && exercise.equipment[0] !== 'none' && (
              <div className="flex items-start gap-3">
                <Dumbbell className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground font-medium">{t('exerciseDetail.equipment')}</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {exercise.equipment.map((eq) => (
                      <Badge key={eq} variant="outline" className="text-xs">{translateEquipment(eq)}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {instructions && instructions.length > 0 && (
              <div className="flex items-start gap-3">
                <ListOrdered className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground font-medium mb-1">{t('exerciseDetail.instructions')}</p>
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
                <Lightbulb className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground font-medium mb-1">{t('exerciseDetail.tips')}</p>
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
                <p className="text-xs text-muted-foreground font-medium mb-1">{t('exerciseDetail.description')}</p>
                <p className="text-sm">{description}</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
