import api from './axiosInstance';
import type { Exercise, Workout, WorkoutExercise, Set } from '@/types';

// API response types that map to backend DTOs
interface WorkoutResponse {
  id: string;
  name: string;
  date: string;
  duration: number | null;
  completed: boolean;
  notes: string | null;
  exercises: WorkoutExerciseResponse[];
  createdAt: string;
  updatedAt: string;
}

interface WorkoutExerciseResponse {
  id: string;
  exercise: ExerciseResponse;
  orderIndex: number;
  notes: string | null;
  sets: SetResponse[];
}

interface ExerciseResponse {
  id: string;
  name: string;
  category: string;
  muscleGroups: string[];
  equipment: string[];
  imageUrl: string | null;
  isDefault: boolean;
  // RepDB fields
  nameEn?: string | null;
  description?: string | null;
  instructions?: string[] | null;
  tips?: string[] | null;
  secondaryMuscles?: string[] | null;
  difficulty?: string | null;
  bodyPart?: string | null;
  imageUrlPeak?: string | null;
  descriptionPl?: string | null;
  instructionsPl?: string[] | null;
  tipsPl?: string[] | null;
}

interface SetResponse {
  id: string;
  reps: number | null;
  weight: number | null;
  duration: number | null;
  distance: number | null;
  completed: boolean;
  notes: string | null;
  orderIndex: number;
}

interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

// Transform API responses to frontend types
function mapExercise(e: ExerciseResponse): Exercise {
  return {
    id: e.id,
    name: e.name,
    category: e.category as Exercise['category'],
    muscleGroups: e.muscleGroups || [],
    equipment: e.equipment || [],
    imageUrl: e.imageUrl || undefined,
    isCustom: !e.isDefault,
    nameEn: e.nameEn ?? undefined,
    description: e.description ?? undefined,
    instructions: e.instructions ?? undefined,
    tips: e.tips ?? undefined,
    secondaryMuscles: e.secondaryMuscles ?? undefined,
    difficulty: e.difficulty ?? undefined,
    bodyPart: e.bodyPart ?? undefined,
    imageUrlPeak: e.imageUrlPeak ?? undefined,
    descriptionPl: e.descriptionPl ?? undefined,
    instructionsPl: e.instructionsPl ?? undefined,
    tipsPl: e.tipsPl ?? undefined,
  };
}

function mapSet(s: SetResponse): Set {
  return {
    id: s.id,
    reps: s.reps ?? undefined,
    weight: s.weight ?? undefined,
    duration: s.duration ?? undefined,
    distance: s.distance ?? undefined,
    completed: s.completed,
    notes: s.notes ?? undefined,
  };
}

function mapWorkoutExercise(we: WorkoutExerciseResponse): WorkoutExercise {
  return {
    id: we.id,
    exerciseId: we.exercise.id,
    exercise: mapExercise(we.exercise),
    sets: (we.sets || []).map(mapSet),
    order: we.orderIndex,
    notes: we.notes ?? undefined,
  };
}

function mapWorkout(w: WorkoutResponse): Workout {
  return {
    id: w.id,
    name: w.name,
    date: w.date,
    // The server sends them sorted; sorting again (stable) keeps the order right even if that ever changes.
    exercises: (w.exercises || []).map(mapWorkoutExercise).sort((a, b) => a.order - b.order),
    duration: w.duration ?? undefined,
    completed: w.completed,
    notes: w.notes ?? undefined,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
}

export const workoutApi = {
  list: async (page = 0, size = 50): Promise<{ workouts: Workout[]; totalPages: number }> => {
    const { data } = await api.get<PageResponse<WorkoutResponse>>('/api/workouts', {
      params: { page, size },
    });
    return {
      workouts: data.content.map(mapWorkout),
      totalPages: data.totalPages,
    };
  },

  get: async (id: string): Promise<Workout> => {
    const { data } = await api.get<WorkoutResponse>(`/api/workouts/${id}`);
    return mapWorkout(data);
  },

  create: async (workout: { name: string; date: string; duration?: number; completed?: boolean; notes?: string }): Promise<Workout> => {
    const { data } = await api.post<WorkoutResponse>('/api/workouts', workout);
    return mapWorkout(data);
  },

  update: async (id: string, updates: { name?: string; date?: string; duration?: number; completed?: boolean; notes?: string }): Promise<Workout> => {
    const { data } = await api.put<WorkoutResponse>(`/api/workouts/${id}`, updates);
    return mapWorkout(data);
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/api/workouts/${id}`);
  },

  addExercise: async (workoutId: string, exerciseId: string, notes?: string): Promise<WorkoutExercise> => {
    const { data } = await api.post<WorkoutExerciseResponse>(`/api/workouts/${workoutId}/exercises`, { exerciseId, notes });
    return mapWorkoutExercise(data);
  },

  removeExercise: async (workoutId: string, workoutExerciseId: string): Promise<void> => {
    await api.delete(`/api/workouts/${workoutId}/exercises/${workoutExerciseId}`);
  },

  /** Saves the order of ALL exercises of the workout (first id = first on screen). Repeating it is harmless. */
  reorderExercises: async (workoutId: string, workoutExerciseIds: string[], config?: { signal?: AbortSignal }): Promise<void> => {
    await api.put(`/api/workouts/${workoutId}/exercises/order`, { workoutExerciseIds }, config);
  },

  addSet: async (workoutId: string, workoutExerciseId: string, set: Partial<Set>): Promise<Set> => {
    const { data } = await api.post<SetResponse>(`/api/workouts/${workoutId}/exercises/${workoutExerciseId}/sets`, set);
    return mapSet(data);
  },

  updateSet: async (setId: string, updates: Partial<Set>, config?: { signal?: AbortSignal }): Promise<Set> => {
    const { data } = await api.put<SetResponse>(`/api/sets/${setId}`, updates, config);
    return mapSet(data);
  },

  deleteSet: async (setId: string): Promise<void> => {
    await api.delete(`/api/sets/${setId}`);
  },
};

export const exerciseApi = {
  list: async (): Promise<Exercise[]> => {
    const { data } = await api.get<ExerciseResponse[]>('/api/exercises');
    return data.map(mapExercise);
  },

  create: async (exercise: { name: string; category: string; muscleGroups?: string[]; equipment?: string[]; imageUrl?: string }): Promise<Exercise> => {
    const { data } = await api.post<ExerciseResponse>('/api/exercises', exercise);
    return mapExercise(data);
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/api/exercises/${id}`);
  },
};

export const profileApi = {
  get: async () => {
    const { data } = await api.get('/api/profile');
    return data;
  },

  update: async (updates: { displayName?: string; weightUnit?: string; darkMode?: boolean; defaultRestTime?: number; hiddenBodyParts?: string[]; hiddenEquipment?: string[]; caloriesEnabled?: boolean; bodyWeightKg?: number; heightCm?: number; ageYears?: number; sex?: 'male' | 'female' | 'none' }) => {
    const { data } = await api.put('/api/profile', updates);
    return data;
  },
};

export const migrateApi = {
  migrate: async (exportData: unknown) => {
    const { data } = await api.post('/api/migrate', exportData);
    return data as { workouts: number; sets: number; customExercises: number };
  },
};
