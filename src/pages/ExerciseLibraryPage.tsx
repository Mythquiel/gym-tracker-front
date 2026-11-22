import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { Exercise } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export function ExerciseLibraryPage() {
  const { exercises, addExercise, deleteExercise } = useGymStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Form state for new exercise
  const [newExercise, setNewExercise] = useState({
    name: '',
    category: 'strength' as Exercise['category'],
    muscleGroups: [] as string[],
    description: '',
  });

  const categories = [
    { value: 'all', label: 'Wszystkie' },
    { value: 'strength', label: 'Siłowe' },
    { value: 'cardio', label: 'Cardio' },
    { value: 'flexibility', label: 'Stretching' },
  ];

  const muscleGroupOptions = [
    'Klatka piersiowa',
    'Plecy',
    'Ramiona',
    'Nogi',
    'Brzuch',
    'Biceps',
    'Triceps',
    'Barki',
    'Pośladki',
    'Łydki',
  ];

  const filteredExercises = exercises.filter((exercise) => {
    const matchesSearch = exercise.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || exercise.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleAddExercise = () => {
    if (newExercise.name && newExercise.muscleGroups.length > 0) {
      addExercise(newExercise);
      setNewExercise({
        name: '',
        category: 'strength',
        muscleGroups: [],
        description: '',
      });
      setIsDialogOpen(false);
    }
  };

  const toggleMuscleGroup = (muscle: string) => {
    setNewExercise((prev) => ({
      ...prev,
      muscleGroups: prev.muscleGroups.includes(muscle)
        ? prev.muscleGroups.filter((m) => m !== muscle)
        : [...prev.muscleGroups, muscle],
    }));
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold">Biblioteka Ćwiczeń</h1>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="w-full sm:w-auto h-12">
              <Plus className="h-5 w-5 mr-2" />
              Dodaj Ćwiczenie
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nowe Ćwiczenie</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Nazwa</Label>
                <Input
                  id="name"
                  value={newExercise.name}
                  onChange={(e) =>
                    setNewExercise((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="np. Wyciskanie sztangi"
                />
              </div>

              <div>
                <Label htmlFor="category">Kategoria</Label>
                <Select
                  value={newExercise.category}
                  onValueChange={(value: Exercise['category']) =>
                    setNewExercise((prev) => ({ ...prev, category: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="strength">Siłowe</SelectItem>
                    <SelectItem value="cardio">Cardio</SelectItem>
                    <SelectItem value="flexibility">Stretching</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Grupy Mięśniowe</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {muscleGroupOptions.map((muscle) => (
                    <Badge
                      key={muscle}
                      variant={
                        newExercise.muscleGroups.includes(muscle)
                          ? 'default'
                          : 'outline'
                      }
                      className="cursor-pointer"
                      onClick={() => toggleMuscleGroup(muscle)}
                    >
                      {muscle}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor="description">Opis (opcjonalnie)</Label>
                <Textarea
                  id="description"
                  value={newExercise.description}
                  onChange={(e) =>
                    setNewExercise((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Dodaj opis ćwiczenia..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Anuluj
              </Button>
              <Button onClick={handleAddExercise}>Dodaj</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            placeholder="Szukaj ćwiczenia..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-12 text-base"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {categories.map((category) => (
            <Badge
              key={category.value}
              variant={selectedCategory === category.value ? 'default' : 'outline'}
              className="cursor-pointer px-4 py-2 text-sm touch-manipulation"
              onClick={() => setSelectedCategory(category.value)}
            >
              {category.label}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {filteredExercises.map((exercise) => (
          <Card key={exercise.id} className="overflow-hidden">
            {exercise.imageUrl && (
              <div className="relative h-40 w-full overflow-hidden">
                <img
                  src={exercise.imageUrl}
                  alt={exercise.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <CardHeader>
              <div className="flex items-start justify-between">
                <CardTitle className="text-base">{exercise.name}</CardTitle>
                {exercise.isCustom && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => deleteExercise(exercise.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  {exercise.muscleGroups.map((muscle) => (
                    <Badge key={muscle} variant="secondary" className="text-xs">
                      {muscle}
                    </Badge>
                  ))}
                </div>
                {exercise.description && (
                  <p className="text-sm text-muted-foreground">
                    {exercise.description}
                  </p>
                )}
                {exercise.isCustom && (
                  <Badge variant="outline" className="text-xs">
                    Własne
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredExercises.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Nie znaleziono ćwiczeń</p>
        </div>
      )}
    </div>
  );
}
