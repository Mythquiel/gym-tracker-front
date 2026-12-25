import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  Workout,
  Exercise,
  WorkoutExercise,
  Set,
  UserSettings,
  PersonalRecord,
} from '@/types';
import { findPersonalRecords } from '@/lib/calculations';
import { workoutApi, exerciseApi, profileApi, migrateApi } from '@/api/workoutService';

interface GymState {
  // Data
  workouts: Workout[];
  exercises: Exercise[];
  settings: UserSettings;
  loading: boolean;
  error: string | null;

  // Data fetching
  fetchWorkouts: () => Promise<void>;
  fetchExercises: () => Promise<void>;
  fetchProfile: () => Promise<void>;
  initializeData: () => Promise<void>;

  // Workout CRUD
  addWorkout: (workout: { name: string; date: string; duration?: number; completed?: boolean; notes?: string }) => Promise<string>;
  updateWorkout: (id: string, workout: Partial<Workout>) => Promise<void>;
  deleteWorkout: (id: string) => Promise<void>;
  getWorkout: (id: string) => Workout | undefined;

  // Exercise CRUD
  addExercise: (exercise: Omit<Exercise, 'id'>) => Promise<string>;
  deleteExercise: (id: string) => Promise<void>;
  getExercise: (id: string) => Exercise | undefined;

  // Workout Exercise operations
  addExerciseToWorkout: (workoutId: string, exerciseId: string) => Promise<void>;
  removeExerciseFromWorkout: (workoutId: string, workoutExerciseId: string) => Promise<void>;

  // Set operations
  addSetToWorkoutExercise: (workoutId: string, workoutExerciseId: string) => Promise<void>;
  updateSet: (workoutId: string, workoutExerciseId: string, setId: string, updates: Partial<Set>) => Promise<void>;
  deleteSet: (workoutId: string, workoutExerciseId: string, setId: string) => Promise<void>;

  // Settings
  updateSettings: (settings: Partial<UserSettings>) => Promise<void>;

  // Computed
  getPersonalRecords: () => PersonalRecord[];

  // Data management
  exportData: () => string;
  importData: (data: string) => void;
  resetData: () => void;

  // Migration
  migrateFromLocalStorage: () => Promise<{ workouts: number; sets: number; customExercises: number } | null>;
}

const initialSettings: UserSettings = {
  weightUnit: 'kg',
  darkMode: true,
  defaultRestTime: 90,
  firstDayOfWeek: 1,
  language: (localStorage.getItem('gym-language') as 'pl' | 'en') || 'pl',
  hiddenBodyParts: [],
  hiddenEquipment: [],
};

export const useGymStore = create<GymState>()(
  immer((set, get) => ({
    // Initial state
    workouts: [],
    exercises: [],
    settings: initialSettings,
    loading: false,
    error: null,

    // Data fetching
    fetchWorkouts: async () => {
      try {
        const { workouts } = await workoutApi.list(0, 200);
        set({ workouts });
      } catch (err: any) {
        set({ error: err.message });
      }
    },

    fetchExercises: async () => {
      try {
        const exercises = await exerciseApi.list();
        set({ exercises });
      } catch (err: any) {
        set({ error: err.message });
      }
    },

    fetchProfile: async () => {
      try {
        const profile = await profileApi.get();
        set((state) => {
          state.settings.weightUnit = profile.weightUnit || 'kg';
          state.settings.darkMode = profile.darkMode ?? true;
          state.settings.defaultRestTime = profile.defaultRestTime || 90;
          state.settings.hiddenBodyParts = profile.hiddenBodyParts || [];
          state.settings.hiddenEquipment = profile.hiddenEquipment || [];
        });
      } catch (err: any) {
        set({ error: err.message });
      }
    },

    initializeData: async () => {
      set({ loading: true, error: null });
      try {
        await Promise.all([
          get().fetchWorkouts(),
          get().fetchExercises(),
          get().fetchProfile(),
        ]);
      } finally {
        set({ loading: false });
      }
    },

    // Workout CRUD
    addWorkout: async (workout) => {
      const created = await workoutApi.create(workout);
      set((state) => {
        state.workouts.unshift(created);
      });
      return created.id;
    },

    updateWorkout: async (id, updates) => {
      const updated = await workoutApi.update(id, {
        name: updates.name,
        date: updates.date,
        duration: updates.duration,
        completed: updates.completed,
        notes: updates.notes,
      });
      set((state) => {
        const idx = state.workouts.findIndex((w) => w.id === id);
        if (idx >= 0) {
          state.workouts[idx] = updated;
        }
      });
    },

    deleteWorkout: async (id) => {
      await workoutApi.delete(id);
      set((state) => {
        state.workouts = state.workouts.filter((w) => w.id !== id);
      });
    },

    getWorkout: (id) => {
      return get().workouts.find((w) => w.id === id);
    },

    // Exercise CRUD
    addExercise: async (exercise) => {
      const created = await exerciseApi.create({
        name: exercise.name,
        category: exercise.category,
        muscleGroups: exercise.muscleGroups,
        equipment: exercise.equipment,
        imageUrl: exercise.imageUrl,
      });
      set((state) => {
        state.exercises.push(created);
      });
      return created.id;
    },

    deleteExercise: async (id) => {
      await exerciseApi.delete(id);
      set((state) => {
        state.exercises = state.exercises.filter((e) => e.id !== id);
      });
    },

    getExercise: (id) => {
      return get().exercises.find((e) => e.id === id);
    },

    // Workout Exercise operations
    addExerciseToWorkout: async (workoutId, exerciseId) => {
      const we = await workoutApi.addExercise(workoutId, exerciseId);
      set((state) => {
        const workout = state.workouts.find((w) => w.id === workoutId);
        if (workout) {
          workout.exercises.push(we);
          workout.updatedAt = new Date().toISOString();
        }
      });
    },

    removeExerciseFromWorkout: async (workoutId, workoutExerciseId) => {
      await workoutApi.removeExercise(workoutId, workoutExerciseId);
      set((state) => {
        const workout = state.workouts.find((w) => w.id === workoutId);
        if (workout) {
          workout.exercises = workout.exercises.filter((e) => e.id !== workoutExerciseId);
          workout.updatedAt = new Date().toISOString();
        }
      });
    },

    // Set operations
    addSetToWorkoutExercise: async (workoutId, workoutExerciseId) => {
      const workout = get().workouts.find((w) => w.id === workoutId);
      const exercise = workout?.exercises.find((e) => e.id === workoutExerciseId);
      const lastSet = exercise?.sets[exercise.sets.length - 1];

      const newSet = await workoutApi.addSet(workoutId, workoutExerciseId, {
        reps: lastSet?.reps,
        weight: lastSet?.weight,
        duration: lastSet?.duration,
        distance: lastSet?.distance,
        completed: true,
      });

      set((state) => {
        const w = state.workouts.find((w) => w.id === workoutId);
        if (w) {
          const ex = w.exercises.find((e) => e.id === workoutExerciseId);
          if (ex) {
            ex.sets.push(newSet);
          }
          w.updatedAt = new Date().toISOString();
        }
      });
    },

    updateSet: async (_workoutId, _workoutExerciseId, setId, updates) => {
      const updated = await workoutApi.updateSet(setId, updates);
      set((state) => {
        for (const w of state.workouts) {
          for (const ex of w.exercises) {
            const s = ex.sets.find((s) => s.id === setId);
            if (s) {
              Object.assign(s, updated);
              w.updatedAt = new Date().toISOString();
              return;
            }
          }
        }
      });
    },

    deleteSet: async (_workoutId, _workoutExerciseId, setId) => {
      await workoutApi.deleteSet(setId);
      set((state) => {
        for (const w of state.workouts) {
          for (const ex of w.exercises) {
            const idx = ex.sets.findIndex((s) => s.id === setId);
            if (idx >= 0) {
              ex.sets.splice(idx, 1);
              w.updatedAt = new Date().toISOString();
              return;
            }
          }
        }
      });
    },

    // Settings
    updateSettings: async (updates) => {
      // Optimistic update
      set((state) => {
        Object.assign(state.settings, updates);
      });
      // Persist language locally (not in profile)
      if (updates.language) {
        localStorage.setItem('gym-language', updates.language);
      }
      try {
        await profileApi.update({
          weightUnit: updates.weightUnit,
          darkMode: updates.darkMode,
          defaultRestTime: updates.defaultRestTime,
          hiddenBodyParts: updates.hiddenBodyParts,
          hiddenEquipment: updates.hiddenEquipment,
        });
      } catch (err: any) {
        set({ error: err.message });
      }
    },

    // Computed
    getPersonalRecords: () => {
      return findPersonalRecords(get().workouts);
    },

    // Data management (kept for backward compatibility / migration)
    exportData: () => {
      const state = get();
      return JSON.stringify({
        workouts: state.workouts,
        exercises: state.exercises.filter(e => e.isCustom),
        settings: state.settings,
        exportDate: new Date().toISOString(),
      }, null, 2);
    },

    importData: (_data) => {
      // No-op — use migrateFromLocalStorage instead
    },

    resetData: () => {
      set({
        workouts: [],
        exercises: [],
        settings: initialSettings,
      });
    },

    // Migration
    migrateFromLocalStorage: async () => {
      const raw = localStorage.getItem('gym-progress-storage');
      if (!raw) return null;

      try {
        const parsed = JSON.parse(raw);
        const state = parsed.state || parsed;

        if (!state.workouts || state.workouts.length === 0) return null;

        // Build migration payload
        const migrateData = {
          workouts: state.workouts.map((w: any) => ({
            name: w.name,
            date: w.date,
            duration: w.duration,
            completed: w.completed,
            notes: w.notes,
            exercises: (w.exercises || []).map((we: any) => ({
              exerciseName: we.exercise?.name || '',
              order: we.order,
              notes: we.notes,
              sets: (we.sets || []).map((s: any) => ({
                reps: s.reps,
                weight: s.weight,
                duration: s.duration,
                distance: s.distance,
                completed: s.completed,
                notes: s.notes,
              })),
            })),
          })),
          exercises: (state.exercises || [])
            .filter((e: any) => e.isCustom)
            .map((e: any) => ({
              name: e.name,
              category: e.category,
              muscleGroups: e.muscleGroups,
              equipment: e.equipment,
              imageUrl: e.imageUrl,
            })),
          settings: state.settings ? {
            weightUnit: state.settings.weightUnit,
            darkMode: state.settings.darkMode,
            defaultRestTime: state.settings.defaultRestTime,
          } : undefined,
        };

        const result = await migrateApi.migrate(migrateData);

        // Clear old localStorage data
        localStorage.removeItem('gym-progress-storage');

        // Reload data from API
        await get().initializeData();

        return result;
      } catch (err) {
        console.error('Migration failed:', err);
        throw err;
      }
    },
  }))
);
