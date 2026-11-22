import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Play } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { ExerciseSelector } from '@/components/exercise/ExerciseSelector';
import { ExerciseCard } from '@/components/workout/ExerciseCard';

export function NewWorkoutPage() {
  const navigate = useNavigate();
  const { addWorkout, addExerciseToWorkout, addSetToWorkoutExercise, updateSet, deleteSet, removeExerciseFromWorkout, getWorkout } = useGymStore();
  const [workoutName, setWorkoutName] = useState('');
  const [workoutId, setWorkoutId] = useState<string | null>(null);

  // Create workout on first exercise add
  const ensureWorkout = () => {
    if (!workoutId) {
      const id = addWorkout({
        name: workoutName || 'Trening bez nazwy',
        date: new Date().toISOString(),
        exercises: [],
        completed: false,
      });
      setWorkoutId(id);
      return id;
    }
    return workoutId;
  };

  const workout = workoutId ? getWorkout(workoutId) : null;

  const handleAddExercise = (exerciseId: string) => {
    const id = ensureWorkout();
    addExerciseToWorkout(id, exerciseId);
  };

  const handleStartWorkout = () => {
    if (workoutId) {
      navigate(`/workouts/active/${workoutId}`);
    }
  };

  const canStart = workout && workout.exercises.length > 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/workouts')}
          className="h-11 w-11"
        >
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-2xl sm:text-3xl font-bold">Nowy Trening</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Szczegóły Treningu</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="workout-name">Nazwa Treningu</Label>
            <Input
              id="workout-name"
              placeholder="np. Trening Klatki i Tricepsa"
              value={workoutName}
              onChange={(e) => setWorkoutName(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Ćwiczenia</h2>

        {workout?.exercises.map((workoutExercise) => (
          <ExerciseCard
            key={workoutExercise.id}
            workoutExercise={workoutExercise}
            onAddSet={() => addSetToWorkoutExercise(workoutId!, workoutExercise.id)}
            onUpdateSet={(setId, updates) => updateSet(workoutId!, workoutExercise.id, setId, updates)}
            onDeleteSet={(setId) => deleteSet(workoutId!, workoutExercise.id, setId)}
            onRemove={() => removeExerciseFromWorkout(workoutId!, workoutExercise.id)}
          />
        ))}

        <ExerciseSelector onSelect={handleAddExercise} />
      </div>

      {canStart && (
        <div className="fixed bottom-4 left-0 right-0 flex justify-center px-4 md:sticky md:bottom-4 z-50">
          <Button
            size="lg"
            onClick={handleStartWorkout}
            className="shadow-2xl h-14 w-full md:w-auto text-lg font-bold"
          >
            <Play className="h-6 w-6 mr-2" />
            Rozpocznij Trening
          </Button>
        </div>
      )}
    </div>
  );
}
