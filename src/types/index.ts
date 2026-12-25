// Core data types for gym progress tracking

export interface Exercise {
  id: string;
  name: string;
  category: 'strength' | 'cardio' | 'flexibility' | 'custom';
  muscleGroups: string[];
  equipment?: string[];
  description?: string;
  imageUrl?: string;
  isCustom?: boolean;
  // RepDB fields
  nameEn?: string;
  instructions?: string[];
  tips?: string[];
  secondaryMuscles?: string[];
  difficulty?: string;
  bodyPart?: string;
  imageUrlPeak?: string;
  descriptionPl?: string;
  instructionsPl?: string[];
  tipsPl?: string[];
}

export interface Set {
  id: string;
  reps?: number;
  weight?: number; // kg or lbs
  duration?: number; // seconds for cardio
  distance?: number; // meters for cardio
  completed: boolean;
  notes?: string;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  exercise: Exercise; // denormalized for easy access
  sets: Set[];
  order: number;
  notes?: string;
}

export interface Workout {
  id: string;
  name: string;
  date: string; // ISO format
  exercises: WorkoutExercise[];
  duration?: number; // seconds
  completed: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  weight: number;
  reps: number;
  date: string;
  workoutId: string;
}

export interface UserSettings {
  weightUnit: 'kg' | 'lbs';
  darkMode: boolean;
  defaultRestTime: number; // seconds
  firstDayOfWeek: 0 | 1; // 0 = Sunday, 1 = Monday
  language: 'pl' | 'en';
  hiddenBodyParts: string[];
  hiddenEquipment: string[];
  // Optional calorie estimate (off by default)
  caloriesEnabled: boolean;
  bodyWeightKg: number | null;
  heightCm: number | null;
  ageYears: number | null;
  sex: 'male' | 'female' | null;
}

export interface ExerciseProgress {
  exerciseId: string;
  exerciseName: string;
  dataPoints: {
    date: string;
    weight: number;
    reps: number;
    volume: number; // weight * reps
    oneRepMax: number; // calculated
  }[];
}

export interface WorkoutStats {
  totalWorkouts: number;
  totalVolume: number;
  currentStreak: number;
  longestStreak: number;
  averageWorkoutsPerWeek: number;
  totalDuration: number; // seconds
  mostFrequentExercises: {
    exerciseId: string;
    exerciseName: string;
    count: number;
  }[];
}

export type MuscleGroup =
  | 'Klatka piersiowa'
  | 'Plecy'
  | 'Ramiona'
  | 'Nogi'
  | 'Brzuch'
  | 'Biceps'
  | 'Triceps'
  | 'Przedramiona'
  | 'Pośladki'
  | 'Łydki'
  | 'Barki'
  | 'Dolne plecy'
  | 'Górne plecy';

export type Equipment =
  | 'Sztanga'
  | 'Hantle'
  | 'Wyciąg'
  | 'Maszyna'
  | 'Ciężar własny ciała'
  | 'Kettlebell'
  | 'Pasek TRX'
  | 'Piłka lekarska'
  | 'Skakanka'
  | 'Bieżnia'
  | 'Rower stacjonarny'
  | 'Orbitrek';
