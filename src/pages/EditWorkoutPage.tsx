import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Save } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { useFlushSets } from '@/hooks/useFlushSets';
import { WorkoutExercises } from '@/components/workout/WorkoutExercises';
import { EmptyWorkoutDialog } from '@/components/workout/FinishDialogs';
import { isWorkoutEmpty } from '@/lib/sets';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/i18n/useTranslation';

/**
 * Edit a workout after the fact: its name, date, duration and notes, plus every exercise and set.
 * Set changes are saved as they are made (same as during a workout); the details need "Save".
 */
export function EditWorkoutPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { flushOrConfirm, flushDialog } = useFlushSets();
  const { t } = useTranslation();
  const { getWorkout, updateWorkout, deleteWorkout } = useGymStore();
  const workout = id ? getWorkout(id) : null;

  const [name, setName] = useState(workout?.name ?? '');
  const [date, setDate] = useState(workout?.date ?? '');
  const [minutes, setMinutes] = useState(workout?.duration ? String(Math.round(workout.duration / 60)) : '');
  const [notes, setNotes] = useState(workout?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [emptyOpen, setEmptyOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  if (!workout) {
    // The workout has just been deleted and we are about to navigate away: render nothing, not "not found".
    if (deleting) return null;
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground">{t('workoutDetail.notFound')}</p>
        <Button onClick={() => navigate('/workouts')} className="mt-4">
          {t('workoutDetail.backToWorkouts')}
        </Button>
      </div>
    );
  }

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: t('editWorkout.nameRequired'), variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      if (!(await flushOrConfirm())) {
        setSaving(false);
        return;
      }
      const parsedMinutes = parseInt(minutes, 10);
      // The details are saved first, so name, date, duration and notes are never lost, whatever happens to the sets.
      await updateWorkout(workout.id, {
        name: name.trim(),
        date: date || workout.date,
        duration: isNaN(parsedMinutes) ? undefined : parsedMinutes * 60,
        notes,
      });
      // A finished workout may not stay without any set: offer to delete it instead (the details are saved already).
      const current = useGymStore.getState().getWorkout(workout.id) ?? workout;
      if (workout.completed && isWorkoutEmpty(current)) {
        setDeleteFailed(false);
        setEmptyOpen(true);
        setSaving(false);
        return;
      }
      toast({ title: t('editWorkout.saved') });
      navigate(`/workouts/${workout.id}`);
    } catch {
      toast({
        title: t('editWorkout.saveFailed'),
        variant: 'destructive',
      });
      setSaving(false);
    }
  };

  const handleDeleteEmpty = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteFailed(false);
    try {
      await deleteWorkout(workout.id);
    } catch {
      // The workout is still in the store, so the page simply renders again.
      setDeleting(false);
      setDeleteFailed(true);
      toast({ title: t('emptyWorkout.deleteFailed'), variant: 'destructive' });
      return;
    }
    toast({ title: t('emptyWorkout.deleted') });
    navigate('/workouts');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-24 sm:space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(`/workouts/${workout.id}`)}
          aria-label={t('workoutDetail.backToWorkouts')}
          className="h-11 w-11 shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-bold sm:text-3xl">{t('editWorkout.title')}</h1>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{t('editWorkout.details')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-name">{t('editWorkout.name')}</Label>
            <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
          </div>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="edit-date">{t('editWorkout.date')}</Label>
              <Input
                id="edit-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="block w-full min-w-0 appearance-none"
              />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="edit-duration">{t('editWorkout.duration')}</Label>
              <Input
                id="edit-duration"
                type="number"
                inputMode="numeric"
                min={0}
                className="w-full min-w-0"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-notes">{t('editWorkout.notes')}</Label>
            <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
          <Button onClick={handleSave} disabled={saving} size="lg" className="h-12 w-full">
            <Save className="mr-2 h-5 w-5" />
            {t('editWorkout.save')}
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-1">
        <h2 className="text-xl font-semibold">{t('editWorkout.exercises')}</h2>
        <p className="text-sm text-muted-foreground">{t('editWorkout.hint')}</p>
      </div>

      <WorkoutExercises workout={workout} initiallyExpanded="none" />
      {flushDialog}
      <EmptyWorkoutDialog
        open={emptyOpen}
        busy={deleting}
        failed={deleteFailed}
        variant="edit"
        onContinue={() => setEmptyOpen(false)}
        onConfirm={handleDeleteEmpty}
      />
    </div>
  );
}
