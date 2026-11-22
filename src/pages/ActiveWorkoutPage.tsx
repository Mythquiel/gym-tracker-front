import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, Clock, Pause, Play } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { useTimer } from '@/hooks/useTimer';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import { formatTime } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export function ActiveWorkoutPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { getWorkout, updateWorkout, addSetToWorkoutExercise, updateSet, deleteSet, removeExerciseFromWorkout } = useGymStore();
  const workout = id ? getWorkout(id) : null;
  const { seconds, isRunning, start, pause } = useTimer();

  useEffect(() => {
    if (workout && !workout.completed) {
      start();
    }
  }, [workout]);

  if (!workout) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Trening nie został znaleziony</p>
        <Button onClick={() => navigate('/workouts')} className="mt-4">
          Powrót do Treningów
        </Button>
      </div>
    );
  }

  const completedSets = workout.exercises.reduce(
    (total, ex) => total + ex.sets.filter((s) => s.completed).length,
    0
  );
  const totalSets = workout.exercises.reduce((total, ex) => total + ex.sets.length, 0);

  const handleFinishWorkout = () => {
    if (completedSets === 0) {
      toast({
        title: 'Nie można zakończyć treningu',
        description: 'Wykonaj przynajmniej jedną serię',
        variant: 'destructive',
      });
      return;
    }

    updateWorkout(workout.id, {
      completed: true,
      duration: seconds,
    });

    toast({
      title: 'Gratulacje! 🎉',
      description: 'Trening został zakończony',
    });

    navigate(`/workouts/${workout.id}`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24">
      <Card className="sticky top-0 z-40 shadow-lg">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold truncate">{workout.name}</h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {workout.exercises.length} ćwiczeń
                </p>
              </div>
              <Badge variant="secondary" className="text-base sm:text-lg px-3 py-2 sm:px-4">
                <Clock className="h-4 w-4 mr-1 sm:mr-2" />
                {formatTime(seconds)}
              </Badge>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 sm:gap-6">
                <div className="text-center">
                  <div className="text-2xl sm:text-3xl font-bold">{completedSets}</div>
                  <div className="text-xs text-muted-foreground">Wykonane</div>
                </div>
                <div className="text-muted-foreground text-xl">/</div>
                <div className="text-center">
                  <div className="text-2xl sm:text-3xl font-bold">{totalSets}</div>
                  <div className="text-xs text-muted-foreground">Wszystkie</div>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={isRunning ? pause : start}
                  className="h-11 w-11"
                >
                  {isRunning ? (
                    <Pause className="h-5 w-5" />
                  ) : (
                    <Play className="h-5 w-5" />
                  )}
                </Button>
                <Button onClick={handleFinishWorkout} size="lg" className="hidden sm:flex">
                  <Check className="h-5 w-5 mr-2" />
                  Zakończ
                </Button>
              </div>
            </div>

            {/* Mobile finish button */}
            <Button onClick={handleFinishWorkout} size="lg" className="sm:hidden h-12 w-full">
              <Check className="h-5 w-5 mr-2" />
              Zakończ Trening
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {workout.exercises.map((workoutExercise) => (
          <ExerciseCard
            key={workoutExercise.id}
            workoutExercise={workoutExercise}
            onAddSet={() => addSetToWorkoutExercise(workout.id, workoutExercise.id)}
            onUpdateSet={(setId, updates) => updateSet(workout.id, workoutExercise.id, setId, updates)}
            onDeleteSet={(setId) => deleteSet(workout.id, workoutExercise.id, setId)}
            onRemove={() => removeExerciseFromWorkout(workout.id, workoutExercise.id)}
          />
        ))}
      </div>
    </div>
  );
}
