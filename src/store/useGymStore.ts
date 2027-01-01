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
import { createWriteQueue, isRetryableError, type SyncStatus } from './setWriteQueue';
import { clearClockState } from '@/lib/workoutClock';
import { findEmptySets } from '@/lib/sets';
import {
  INITIAL_LOAD_STATE,
  classifyLoadError,
  loadFailed,
  loadStarted,
  loadSucceeded,
  type LoadState,
  type Resource,
} from '@/lib/loadState';

export { SetSaveError, type SyncStatus } from './setWriteQueue';

interface GymState {
  // Data
  workouts: Workout[];
  exercises: Exercise[];
  settings: UserSettings;
  loading: boolean;
  error: string | null;
  /** Per resource: loading / failed / loaded. Lets a page tell "could not load" from "nothing there". */
  loadState: Record<Resource, LoadState>;
  /** How many set writes are waiting, running or failed (see useSyncStatus). */
  syncStatus: SyncStatus;

  // Data fetching
  fetchWorkouts: () => Promise<void>;
  fetchExercises: () => Promise<void>;
  fetchProfile: () => Promise<void>;
  initializeData: () => Promise<void>;
  /** Loads one resource again (the "Retry" button of an error state). */
  retryLoad: (resource: Resource) => Promise<void>;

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
  /** Resolves with the id of the new workout exercise. */
  addExerciseToWorkout: (workoutId: string, exerciseId: string) => Promise<string>;
  /** Removes right away and puts the exercise back (and rethrows) if the server refuses. */
  removeExerciseFromWorkout: (workoutId: string, workoutExerciseId: string) => Promise<void>;

  // Set operations
  addSetToWorkoutExercise: (workoutId: string, workoutExerciseId: string) => Promise<void>;
  /** Applies the change locally at once and saves it to the server shortly after (see flushPendingSets). */
  updateSet: (workoutId: string, workoutExerciseId: string, setId: string, updates: Partial<Set>) => void;
  /** Removes right away and puts the set back (and rethrows) if the server refuses. */
  deleteSet: (workoutId: string, workoutExerciseId: string, setId: string) => Promise<void>;

  /**
   * Finishing a workout: deletes the sets that have no value at all (the others stay as they are).
   * Deletes one by one. Resolves with how many were removed; rejects at the first delete the server refuses
   * (that set is back at its position, nothing after it was touched).
   */
  removeEmptySets: (workoutId: string) => Promise<number>;

  // Settings
  /**
   * Applies at once and resolves with true once the server took it. When the server refuses (resolves false), the change is
   * rolled back to the previous values. With `optimistic: false` (forms that keep their own draft) nothing is applied
   * until the server has accepted it, so a failure leaves the store - and the draft on screen - as it was.
   */
  updateSettings: (settings: Partial<UserSettings>, options?: { optimistic?: boolean }) => Promise<boolean>;

  // Computed
  getPersonalRecords: () => PersonalRecord[];

  // Data management
  exportData: () => string;
  importData: (data: string) => void;
  resetData: () => void;

  // Migration
  migrateFromLocalStorage: () => Promise<{ workouts: number; sets: number; customExercises: number } | null>;
}

// Set edits are applied to the store on every keystroke (so "add set" always sees the latest value)
// and written to the server through a per-set queue (see setWriteQueue.ts): merged, debounced,
// never two requests for one set at the same time, retried on network/5xx errors.
const setWriteQueue = createWriteQueue<Set>({
  send: async (setId, updates, { signal }) => {
    try {
      await workoutApi.updateSet(setId, updates, { signal });
    } catch (err: any) {
      // 404 means "nothing left to save" only for a set that is really gone from the app (deleted).
      // Otherwise it is a glitch (proxy, service worker, set not on the server yet) and must not lose data.
      if (err?.response?.status === 404 && !setExistsInStore(setId)) return;
      throw err;
    }
  },
  isRetryable: (err) => (err as any)?.response?.status === 404 || isRetryableError(err),
  onStatusChange: (syncStatus) => useGymStore.setState({ syncStatus }),
  onFailure: (_setId, err: any) => useGymStore.setState({ error: err?.message ?? 'Could not save set' }),
});

function setExistsInStore(setId: string): boolean {
  return useGymStore.getState().workouts.some((w) => w.exercises.some((ex) => ex.sets.some((s) => s.id === setId)));
}

function dropPendingSaves(setIds: string[]) {
  setWriteQueue.drop(setIds);
}

/**
 * Writes every not-yet-saved set edit to the server now and waits for it, including requests that
 * are already in flight and writes that failed earlier (those are retried).
 * Rejects with SetSaveError if something could not be saved: callers that close or leave a workout
 * must catch it, tell the user and stay where they are.
 */
export function flushPendingSets(): Promise<void> {
  return setWriteQueue.flush();
}

/** Tries again to save everything that failed (same as flushPendingSets). For a "Error – retry" button. */
export function retryFailedSets(): Promise<void> {
  return setWriteQueue.retryFailed();
}

/** Gives up on writes that failed; the server keeps its older values. */
export function discardFailedSets(): void {
  setWriteQueue.discardFailed();
}

/** Counts of set writes waiting / running / failed. Use as `useSyncStatus()` in components. */
export function useSyncStatus(): SyncStatus {
  return useGymStore((state) => state.syncStatus);
}

if (typeof document !== 'undefined') {
  const quietly = () => { setWriteQueue.flush().catch(() => { /* failure is already in syncStatus */ }); };
  // iOS can suspend the PWA at any moment; push edits out as soon as it goes to the background.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') quietly();
    // Coming back (or getting the network back) is a good moment to retry what failed.
    else if (setWriteQueue.getStatus().failed > 0) quietly();
  });
  window.addEventListener('pagehide', quietly);
  window.addEventListener('online', () => {
    if (setWriteQueue.getStatus().failed > 0) quietly();
  });
}

/** Value of the most recently filled-in set, so a new set starts from what was just entered. */
function lastEntered<K extends 'reps' | 'weight' | 'duration' | 'distance'>(sets: Set[], key: K): Set[K] | undefined {
  for (let i = sets.length - 1; i >= 0; i--) {
    const value = sets[i][key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

const WORKOUT_PAGE_SIZE = 200;

const initialLoadState = (): Record<Resource, LoadState> => ({
  workouts: INITIAL_LOAD_STATE,
  exercises: INITIAL_LOAD_STATE,
  profile: INITIAL_LOAD_STATE,
});

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function pickSettings(settings: UserSettings, keys: (keyof UserSettings)[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) out[key] = settings[key];
  return out;
}

const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

const initialSettings: UserSettings = {
  weightUnit: 'kg',
  darkMode: true,
  defaultRestTime: 90,
  firstDayOfWeek: 1,
  language: (localStorage.getItem('gym-language') as 'pl' | 'en') || 'pl',
  hiddenBodyParts: [],
  hiddenEquipment: [],
  caloriesEnabled: false,
  bodyWeightKg: null,
  heightCm: null,
  ageYears: null,
  sex: null,
};

export const useGymStore = create<GymState>()(
  immer((set, get) => ({
    // Initial state
    workouts: [],
    exercises: [],
    settings: initialSettings,
    loading: false,
    error: null,
    loadState: initialLoadState(),
    syncStatus: { pending: 0, inFlight: 0, failed: 0 },

    // Data fetching
    fetchWorkouts: async () => {
      set((state) => { state.loadState.workouts = loadStarted(state.loadState.workouts); });
      try {
        // One big first page keeps the common case to a single request; the rest (if any) is fetched in parallel.
        const first = await workoutApi.list(0, WORKOUT_PAGE_SIZE);
        let workouts = first.workouts;
        if (first.totalPages > 1) {
          const rest = await Promise.all(
            Array.from({ length: first.totalPages - 1 }, (_, i) => workoutApi.list(i + 1, WORKOUT_PAGE_SIZE)),
          );
          // A workout created while paging can shift a page; keep each id once.
          const byId = new Map(workouts.map((w) => [w.id, w]));
          for (const page of rest) for (const w of page.workouts) if (!byId.has(w.id)) byId.set(w.id, w);
          workouts = [...byId.values()];
        }
        set((state) => {
          state.workouts = workouts;
          state.loadState.workouts = loadSucceeded();
        });
      } catch (err: any) {
        set((state) => {
          state.error = err.message;
          state.loadState.workouts = loadFailed(state.loadState.workouts, classifyLoadError(err, isOnline()));
        });
      }
    },

    fetchExercises: async () => {
      set((state) => { state.loadState.exercises = loadStarted(state.loadState.exercises); });
      try {
        const exercises = await exerciseApi.list();
        set((state) => {
          state.exercises = exercises;
          state.loadState.exercises = loadSucceeded();
        });
      } catch (err: any) {
        set((state) => {
          state.error = err.message;
          state.loadState.exercises = loadFailed(state.loadState.exercises, classifyLoadError(err, isOnline()));
        });
      }
    },

    fetchProfile: async () => {
      set((state) => { state.loadState.profile = loadStarted(state.loadState.profile); });
      try {
        const profile = await profileApi.get();
        set((state) => {
          state.settings.weightUnit = profile.weightUnit || 'kg';
          state.settings.darkMode = profile.darkMode ?? true;
          state.settings.defaultRestTime = profile.defaultRestTime || 90;
          state.settings.hiddenBodyParts = profile.hiddenBodyParts || [];
          state.settings.hiddenEquipment = profile.hiddenEquipment || [];
          state.settings.caloriesEnabled = profile.caloriesEnabled ?? false;
          state.settings.bodyWeightKg = profile.bodyWeightKg ?? null;
          state.settings.heightCm = profile.heightCm ?? null;
          state.settings.ageYears = profile.ageYears ?? null;
          state.settings.sex = profile.sex ?? null;
          state.loadState.profile = loadSucceeded();
        });
      } catch (err: any) {
        set((state) => {
          state.error = err.message;
          state.loadState.profile = loadFailed(state.loadState.profile, classifyLoadError(err, isOnline()));
        });
      }
    },

    retryLoad: async (resource) => {
      if (resource === 'workouts') await get().fetchWorkouts();
      else if (resource === 'exercises') await get().fetchExercises();
      else await get().fetchProfile();
    },

    initializeData: async () => {
      // A fresh start (first load, or another account after logout): what is in the store may belong to someone else,
      // so it counts as "not loaded" until this load has succeeded.
      set({ loading: true, error: null, loadState: initialLoadState() });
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
      const setIds = get().workouts.find((w) => w.id === id)?.exercises.flatMap((e) => e.sets.map((s) => s.id)) ?? [];
      await workoutApi.delete(id);
      dropPendingSaves(setIds);
      clearClockState(localStorage, id);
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
      return we.id;
    },

    removeExerciseFromWorkout: async (workoutId, workoutExerciseId) => {
      const before = get().workouts.find((w) => w.id === workoutId);
      const index = before?.exercises.findIndex((e) => e.id === workoutExerciseId) ?? -1;
      if (!before || index < 0) return;
      const removed = before.exercises[index];

      dropPendingSaves(removed.sets.map((s) => s.id));
      set((state) => {
        const workout = state.workouts.find((w) => w.id === workoutId);
        if (workout) workout.exercises.splice(index, 1);
      });

      try {
        await workoutApi.removeExercise(workoutId, workoutExerciseId);
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) workout.updatedAt = new Date().toISOString();
        });
      } catch (err) {
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout && !workout.exercises.some((e) => e.id === removed.id)) {
            workout.exercises.splice(Math.min(index, workout.exercises.length), 0, removed);
          }
        });
        throw err;
      }
    },

    // Set operations
    addSetToWorkoutExercise: async (workoutId, workoutExerciseId) => {
      const workout = get().workouts.find((w) => w.id === workoutId);
      const exercise = workout?.exercises.find((e) => e.id === workoutExerciseId);
      const previous = exercise?.sets ?? [];

      const newSet = await workoutApi.addSet(workoutId, workoutExerciseId, {
        reps: lastEntered(previous, 'reps'),
        weight: lastEntered(previous, 'weight'),
        duration: lastEntered(previous, 'duration'),
        distance: lastEntered(previous, 'distance'),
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

    updateSet: (_workoutId, _workoutExerciseId, setId, updates) => {
      set((state) => {
        for (const w of state.workouts) {
          for (const ex of w.exercises) {
            const target = ex.sets.find((x) => x.id === setId);
            if (target) {
              Object.assign(target, updates);
              w.updatedAt = new Date().toISOString();
              return;
            }
          }
        }
      });

      setWriteQueue.enqueue(setId, updates);
    },

    deleteSet: async (workoutId, workoutExerciseId, setId) => {
      const exercise = get().workouts
        .find((w) => w.id === workoutId)
        ?.exercises.find((e) => e.id === workoutExerciseId);
      const index = exercise?.sets.findIndex((s) => s.id === setId) ?? -1;
      if (!exercise || index < 0) return;
      const removed = exercise.sets[index];

      dropPendingSaves([setId]);
      set((state) => {
        const ex = state.workouts.find((w) => w.id === workoutId)?.exercises.find((e) => e.id === workoutExerciseId);
        if (ex) ex.sets.splice(index, 1);
      });

      try {
        await workoutApi.deleteSet(setId);
      } catch (err) {
        set((state) => {
          const ex = state.workouts.find((w) => w.id === workoutId)?.exercises.find((e) => e.id === workoutExerciseId);
          if (ex && !ex.sets.some((x) => x.id === removed.id)) {
            ex.sets.splice(Math.min(index, ex.sets.length), 0, removed);
          }
        });
        throw err;
      }
    },

    removeEmptySets: async (workoutId) => {
      const workout = get().workouts.find((w) => w.id === workoutId);
      if (!workout) return 0;
      const empty = findEmptySets(workout);
      // One at a time: every delete (and, if the server refuses, its rollback) sees the current list, so the set
      // comes back at its real position. The first failure stops everything; sets already deleted are really gone
      // on the server, the failed one is back on screen, the rest were never touched.
      for (const { workoutExerciseId, setId } of empty) {
        await get().deleteSet(workoutId, workoutExerciseId, setId);
      }
      return empty.length;
    },

    // Settings
    updateSettings: async (updates, options) => {
      const optimistic = options?.optimistic ?? true;
      // Only the profile fields are rolled back: the language lives on this device and is never refused by anything.
      const keys = (Object.keys(updates) as (keyof UserSettings)[]).filter((k) => k !== 'language');
      const previous = pickSettings(get().settings, keys);
      const apply = () => set((state) => { Object.assign(state.settings, updates); });
      if (optimistic) apply();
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
          caloriesEnabled: updates.caloriesEnabled,
          bodyWeightKg: updates.bodyWeightKg ?? undefined,
          heightCm: updates.heightCm ?? undefined,
          ageYears: updates.ageYears ?? undefined,
          // The API clears the value with "none"; null in the store means "not given".
          sex: updates.sex === undefined ? undefined : updates.sex ?? 'none',
        });
        if (!optimistic) apply();
        return true;
      } catch (err: any) {
        // The server did not take it: the screen goes back to what the server has, so leaving and returning
        // (or reloading) never shows a value that was not saved. A field the user has changed again meanwhile is left alone.
        if (optimistic) {
          set((state) => {
            const settings = state.settings as unknown as Record<string, unknown>;
            for (const key of keys) {
              if (sameValue(settings[key], updates[key])) settings[key] = previous[key];
            }
          });
        }
        set({ error: err.message });
        return false;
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
        loadState: initialLoadState(),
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
