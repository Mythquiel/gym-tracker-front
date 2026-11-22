import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { v4 as uuidv4 } from 'uuid';
import type {
  Workout,
  Exercise,
  WorkoutExercise,
  Set,
  UserSettings,
  PersonalRecord,
} from '@/types';
import { defaultExercises } from '@/data/defaultExercises';
import { findPersonalRecords } from '@/lib/calculations';

interface GymState {
  // Data
  workouts: Workout[];
  exercises: Exercise[];
  settings: UserSettings;

  // Workout CRUD
  addWorkout: (workout: Omit<Workout, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateWorkout: (id: string, workout: Partial<Workout>) => void;
  deleteWorkout: (id: string) => void;
  getWorkout: (id: string) => Workout | undefined;

  // Exercise CRUD
  addExercise: (exercise: Omit<Exercise, 'id'>) => string;
  updateExercise: (id: string, exercise: Partial<Exercise>) => void;
  deleteExercise: (id: string) => void;
  getExercise: (id: string) => Exercise | undefined;

  // Workout Exercise operations
  addExerciseToWorkout: (workoutId: string, exerciseId: string) => void;
  removeExerciseFromWorkout: (workoutId: string, workoutExerciseId: string) => void;
  updateWorkoutExercise: (
    workoutId: string,
    workoutExerciseId: string,
    updates: Partial<WorkoutExercise>
  ) => void;

  // Set operations
  addSetToWorkoutExercise: (workoutId: string, workoutExerciseId: string) => void;
  updateSet: (workoutId: string, workoutExerciseId: string, setId: string, updates: Partial<Set>) => void;
  deleteSet: (workoutId: string, workoutExerciseId: string, setId: string) => void;

  // Settings
  updateSettings: (settings: Partial<UserSettings>) => void;

  // Computed
  getPersonalRecords: () => PersonalRecord[];

  // Data management
  exportData: () => string;
  importData: (data: string) => void;
  resetData: () => void;
}

const initialSettings: UserSettings = {
  weightUnit: 'kg',
  darkMode: true,
  defaultRestTime: 90,
  firstDayOfWeek: 1,
};

export const useGymStore = create<GymState>()(
  persist(
    immer((set, get) => ({
      // Initial state
      workouts: [],
      exercises: defaultExercises,
      settings: initialSettings,

      // Workout CRUD
      addWorkout: (workout) => {
        const id = uuidv4();
        const now = new Date().toISOString();

        set((state) => {
          state.workouts.push({
            ...workout,
            id,
            createdAt: now,
            updatedAt: now,
          });
        });

        return id;
      },

      updateWorkout: (id, updates) => {
        set((state) => {
          const workout = state.workouts.find((w) => w.id === id);
          if (workout) {
            Object.assign(workout, updates, { updatedAt: new Date().toISOString() });
          }
        });
      },

      deleteWorkout: (id) => {
        set((state) => {
          state.workouts = state.workouts.filter((w) => w.id !== id);
        });
      },

      getWorkout: (id) => {
        return get().workouts.find((w) => w.id === id);
      },

      // Exercise CRUD
      addExercise: (exercise) => {
        const id = uuidv4();

        set((state) => {
          state.exercises.push({
            ...exercise,
            id,
            isCustom: true,
          });
        });

        return id;
      },

      updateExercise: (id, updates) => {
        set((state) => {
          const exercise = state.exercises.find((e) => e.id === id);
          if (exercise) {
            Object.assign(exercise, updates);
          }
        });
      },

      deleteExercise: (id) => {
        set((state) => {
          state.exercises = state.exercises.filter((e) => e.id !== id);
        });
      },

      getExercise: (id) => {
        return get().exercises.find((e) => e.id === id);
      },

      // Workout Exercise operations
      addExerciseToWorkout: (workoutId, exerciseId) => {
        const exercise = get().getExercise(exerciseId);
        if (!exercise) return;

        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) {
            const workoutExercise: WorkoutExercise = {
              id: uuidv4(),
              exerciseId,
              exercise,
              sets: [],
              order: workout.exercises.length,
            };
            workout.exercises.push(workoutExercise);
            workout.updatedAt = new Date().toISOString();
          }
        });
      },

      removeExerciseFromWorkout: (workoutId, workoutExerciseId) => {
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) {
            workout.exercises = workout.exercises.filter((e) => e.id !== workoutExerciseId);
            workout.updatedAt = new Date().toISOString();
          }
        });
      },

      updateWorkoutExercise: (workoutId, workoutExerciseId, updates) => {
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) {
            const exercise = workout.exercises.find((e) => e.id === workoutExerciseId);
            if (exercise) {
              Object.assign(exercise, updates);
              workout.updatedAt = new Date().toISOString();
            }
          }
        });
      },

      // Set operations
      addSetToWorkoutExercise: (workoutId, workoutExerciseId) => {
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) {
            const exercise = workout.exercises.find((e) => e.id === workoutExerciseId);
            if (exercise) {
              // Copy values from the last set if available
              const lastSet = exercise.sets[exercise.sets.length - 1];
              const newSet: Set = {
                id: uuidv4(),
                reps: lastSet?.reps,
                weight: lastSet?.weight,
                duration: lastSet?.duration,
                distance: lastSet?.distance,
                completed: false,
              };
              exercise.sets.push(newSet);
              workout.updatedAt = new Date().toISOString();
            }
          }
        });
      },

      updateSet: (workoutId, workoutExerciseId, setId, updates) => {
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) {
            const exercise = workout.exercises.find((e) => e.id === workoutExerciseId);
            if (exercise) {
              const set = exercise.sets.find((s) => s.id === setId);
              if (set) {
                Object.assign(set, updates);
                workout.updatedAt = new Date().toISOString();
              }
            }
          }
        });
      },

      deleteSet: (workoutId, workoutExerciseId, setId) => {
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) {
            const exercise = workout.exercises.find((e) => e.id === workoutExerciseId);
            if (exercise) {
              exercise.sets = exercise.sets.filter((s) => s.id !== setId);
              workout.updatedAt = new Date().toISOString();
            }
          }
        });
      },

      // Settings
      updateSettings: (updates) => {
        set((state) => {
          Object.assign(state.settings, updates);
        });
      },

      // Computed
      getPersonalRecords: () => {
        return findPersonalRecords(get().workouts);
      },

      // Data management
      exportData: () => {
        const state = get();
        return JSON.stringify({
          workouts: state.workouts,
          exercises: state.exercises.filter(e => e.isCustom), // Only export custom exercises
          settings: state.settings,
          exportDate: new Date().toISOString(),
        }, null, 2);
      },

      importData: (data) => {
        try {
          const parsed = JSON.parse(data);
          set((state) => {
            if (parsed.workouts) {
              state.workouts = parsed.workouts;
            }
            if (parsed.exercises) {
              // Merge custom exercises, avoid duplicates
              const customExercises = parsed.exercises.filter((e: Exercise) => e.isCustom);
              const existingIds = new Set(state.exercises.map(e => e.id));
              customExercises.forEach((exercise: Exercise) => {
                if (!existingIds.has(exercise.id)) {
                  state.exercises.push(exercise);
                }
              });
            }
            if (parsed.settings) {
              state.settings = { ...state.settings, ...parsed.settings };
            }
          });
        } catch (error) {
          console.error('Failed to import data:', error);
          throw new Error('Invalid import data format');
        }
      },

      resetData: () => {
        set({
          workouts: [],
          exercises: defaultExercises,
          settings: initialSettings,
        });
      },
    })),
    {
      name: 'gym-progress-storage',
      version: 1,
    }
  )
);
