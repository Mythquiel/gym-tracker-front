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
import { applyOrder, sameOrder } from '@/lib/reorder';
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

export interface ReorderProblem {
  workoutId: string;
  /** 'unsaved': retries ran out, the new order is still on screen and "Retry" sends it again.
   *  'rolledBack': the server refused the order (4xx); the previous order was put back. */
  kind: 'unsaved' | 'rolledBack';
}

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

  /**
   * Puts the exercises of a workout in the given order (ids of ALL its exercises, first = first on screen).
   * Applies at once and saves shortly after; quick consecutive calls are saved as one request with the latest order,
   * never two at a time (see orderQueue). Not saved yet = counted in syncStatus; see reorderProblem for failures.
   */
  reorderExercises: (workoutId: string, orderedIds: string[]) => void;
  /** Set when the order of a workout could not be saved (kept on screen, retry possible) or was rolled back. */
  reorderProblem: ReorderProblem | null;
  dismissReorderProblem: () => void;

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
  onStatusChange: (status) => { setStatus = status; publishSyncStatus(); },
  onFailure: (_setId, err: any) => useGymStore.setState({ error: err?.message ?? 'Could not save set' }),
});

// The order of exercises goes through its own queue, keyed by workout id: the payload only says "the order changed"
// (the latest one wins when edits are merged), and what is really sent is the order in the store at that moment,
// after any add/remove of an exercise of that workout that is still on its way has finished (see settleStructural).
type OrderPayload = { order: string[] };
/**
 * The order (and so the set of exercises) the server is known to have, per workout. Filled from every load of the workout,
 * updated by every successful add / remove / order save. A refused or discarded move goes back to it.
 */
const serverOrders = new Map<string, string[]>();

/**
 * Logical clock for "which data is newer". Every load of workouts takes a ticket before its request starts; every
 * move and every successful order save stamps the workout. A response whose ticket is older than the stamp was
 * produced before that move/save and must not put the old order back (a slow GET finishing after the PUT).
 */
let orderTick = 0;
const orderTouched = new Map<string, number>();
const touchOrder = (workoutId: string) => { orderTouched.set(workoutId, ++orderTick); };

/** Adds/removals of exercises that are still being sent: an order request must not overtake them. */
const structuralOps = new Map<string, Promise<unknown>[]>();
function trackStructural<T>(workoutId: string, op: Promise<T>): Promise<T> {
  const settled = op.then(() => undefined, () => undefined);
  structuralOps.set(workoutId, [...(structuralOps.get(workoutId) ?? []), settled]);
  void settled.then(() => {
    const left = (structuralOps.get(workoutId) ?? []).filter((p) => p !== settled);
    if (left.length) structuralOps.set(workoutId, left);
    else structuralOps.delete(workoutId);
  });
  return op;
}
async function settleStructural(workoutId: string): Promise<void> {
  for (let ops = structuralOps.get(workoutId); ops?.length; ops = structuralOps.get(workoutId)) {
    await Promise.all(ops);
  }
}

const orderQueue = createWriteQueue<OrderPayload>({
  debounceMs: 250,
  send: async (workoutId, _payload, { signal }) => {
    // Otherwise the request could list an exercise the server does not have yet, or miss one it still has (=> 400).
    await settleStructural(workoutId);
    const ids = exerciseIdsInStore(workoutId);
    if (!ids) return; // the workout is gone, nothing to save
    await workoutApi.reorderExercises(workoutId, ids, { signal });
    serverOrders.set(workoutId, ids);
    touchOrder(workoutId);
    if (useGymStore.getState().reorderProblem?.workoutId === workoutId) useGymStore.setState({ reorderProblem: null });
  },
  onStatusChange: (status) => { orderStatus = status; publishSyncStatus(); },
  onFailure: (workoutId, err) => {
    if (isRetryableError(err)) {
      // Retries ran out (offline?). The new order stays on screen; "Retry" / flush sends it again.
      useGymStore.setState({ reorderProblem: { workoutId, kind: 'unsaved' } });
      return;
    }
    // The server will not take this order (e.g. an exercise was added or removed elsewhere). Show what the server has.
    if (serverOrders.has(workoutId)) {
      rollbackOrder(workoutId);
      orderQueue.drop([workoutId]);
      useGymStore.setState({ reorderProblem: { workoutId, kind: 'rolledBack' } });
      // The known order may be outdated too (that is probably why it was refused): check with the server.
      void refreshExercisesFromServer(workoutId).catch(() => {});
    } else {
      // Nothing trustworthy to go back to: stay "failed" (Retry / Discard work) until the server has told us the truth.
      useGymStore.setState({ reorderProblem: { workoutId, kind: 'unsaved' } });
      void refreshExercisesFromServer(workoutId, { force: true }).then((applied) => {
        if (!applied) return;
        orderQueue.drop([workoutId]);
        useGymStore.setState({ reorderProblem: { workoutId, kind: 'rolledBack' } });
      }, () => { /* still failed and visible; the user can retry or discard */ });
    }
  },
});

const NO_SYNC: SyncStatus = { pending: 0, inFlight: 0, failed: 0 };
let setStatus = NO_SYNC;
let orderStatus = NO_SYNC;
/** One status for the indicator: set writes and order writes together. */
function publishSyncStatus() {
  useGymStore.setState({
    syncStatus: {
      pending: setStatus.pending + orderStatus.pending,
      inFlight: setStatus.inFlight + orderStatus.inFlight,
      failed: setStatus.failed + orderStatus.failed,
    },
  });
}

function exerciseIdsInStore(workoutId: string): string[] | null {
  const workout = useGymStore.getState().workouts.find((w) => w.id === workoutId);
  return workout ? workout.exercises.map((e) => e.id) : null;
}

function setExerciseOrder(workout: Workout, orderedIds: string[]) {
  workout.exercises = applyOrder(workout.exercises, orderedIds);
  workout.exercises.forEach((e, i) => { e.order = i; });
}

/** Puts the order the server is known to have back on screen. Returns false when there is none to go back to. */
function rollbackOrder(workoutId: string): boolean {
  const base = serverOrders.get(workoutId);
  if (!base) return false;
  useGymStore.setState((state) => {
    const workout = state.workouts.find((w) => w.id === workoutId);
    if (workout) setExerciseOrder(workout, base);
  });
  return true;
}

/**
 * Asks the server for the workout and takes over its list and order of exercises (the exercise objects already on
 * screen are kept, so unsaved set edits survive). Ignored if the user moved again meanwhile (and, unless `force`, while
 * a move is unsaved). Resolves with whether it was applied.
 */
async function refreshExercisesFromServer(workoutId: string, { force = false } = {}): Promise<boolean> {
  const ticket = ++orderTick;
  const fresh = await workoutApi.get(workoutId);
  if ((orderTouched.get(workoutId) ?? 0) > ticket || (!force && orderQueue.hasUnsaved(workoutId))) return false;
  serverOrders.set(workoutId, fresh.exercises.map((e) => e.id));
  useGymStore.setState((state) => {
    const workout = state.workouts.find((w) => w.id === workoutId);
    if (!workout) return;
    const local = new Map(workout.exercises.map((e) => [e.id, e]));
    workout.exercises = fresh.exercises.map((e) => local.get(e.id) ?? e);
    workout.exercises.forEach((e, i) => { e.order = i; });
  });
  return true;
}

/** Goes back to the server's order for a move that is given up (discarded): at once if known, else after asking the server. */
function restoreServerOrder(workoutId: string) {
  if (!rollbackOrder(workoutId)) void refreshExercisesFromServer(workoutId, { force: true }).catch(() => {});
}

/**
 * Workouts that arrived from the server, with the screen's order kept for every workout whose order the response may
 * not know about: a move is still unsaved, or the move/save happened after `ticket` (the request started before it,
 * so it can carry the old order even though the save has completed by now). Other workouts become the new "known server order".
 */
function reconcileFetched(fetched: Workout[], ticket: number): Workout[] {
  const local = new Map(useGymStore.getState().workouts.map((w) => [w.id, w]));
  return fetched.map((workout) => {
    const mine = local.get(workout.id);
    const outdated = orderQueue.hasUnsaved(workout.id) || (orderTouched.get(workout.id) ?? 0) > ticket;
    if (!mine || !outdated) {
      serverOrders.set(workout.id, workout.exercises.map((e) => e.id));
      return workout;
    }
    const kept = applyOrder(workout.exercises, mine.exercises.map((e) => e.id));
    return { ...workout, exercises: kept.map((e, i) => ({ ...e, order: i })) };
  });
}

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
export async function flushPendingSets(): Promise<void> {
  // Sets and the order of exercises are independent writes: send both at once, report the first failure.
  const results = await Promise.allSettled([setWriteQueue.flush(), orderQueue.flush()]);
  const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed) throw failed.reason;
}

/** Tries again to save everything that failed (same as flushPendingSets). For a "Error – retry" button. */
export function retryFailedSets(): Promise<void> {
  return flushPendingSets();
}

/** Gives up on writes that failed; the server keeps its older values (a discarded move goes back on screen). */
export function discardFailedSets(): void {
  for (const workoutId of orderQueue.getFailedIds()) restoreServerOrder(workoutId);
  orderQueue.discardFailed();
  setWriteQueue.discardFailed();
  if (useGymStore.getState().reorderProblem) useGymStore.setState({ reorderProblem: null });
}

/** Gives up on the unsaved move of ONE workout and shows the server's order again (the banner's "Discard change"). */
export function discardFailedOrder(workoutId: string): void {
  restoreServerOrder(workoutId);
  orderQueue.drop([workoutId]);
  if (useGymStore.getState().reorderProblem?.workoutId === workoutId) useGymStore.setState({ reorderProblem: null });
}

/** Counts of set writes waiting / running / failed. Use as `useSyncStatus()` in components. */
export function useSyncStatus(): SyncStatus {
  return useGymStore((state) => state.syncStatus);
}

if (typeof document !== 'undefined') {
  const quietly = () => { flushPendingSets().catch(() => { /* failure is already in syncStatus */ }); };
  const hasFailed = () => useGymStore.getState().syncStatus.failed > 0;
  // iOS can suspend the PWA at any moment; push edits out as soon as it goes to the background.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') quietly();
    // Coming back (or getting the network back) is a good moment to retry what failed.
    else if (hasFailed()) quietly();
  });
  window.addEventListener('pagehide', quietly);
  window.addEventListener('online', () => {
    if (hasFailed()) quietly();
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
    reorderProblem: null,

    // Data fetching
    fetchWorkouts: async () => {
      const ticket = ++orderTick;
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
        const merged = reconcileFetched(workouts, ticket);
        set((state) => {
          state.workouts = merged;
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
      serverOrders.set(created.id, created.exercises.map((e) => e.id));
      set((state) => {
        state.workouts.unshift(created);
      });
      return created.id;
    },

    updateWorkout: async (id, updates) => {
      const ticket = ++orderTick;
      const updated = await workoutApi.update(id, {
        name: updates.name,
        date: updates.date,
        duration: updates.duration,
        completed: updates.completed,
        notes: updates.notes,
      });
      const merged = reconcileFetched([updated], ticket)[0];
      set((state) => {
        const idx = state.workouts.findIndex((w) => w.id === id);
        if (idx >= 0) {
          state.workouts[idx] = merged;
        }
      });
    },

    deleteWorkout: async (id) => {
      const setIds = get().workouts.find((w) => w.id === id)?.exercises.flatMap((e) => e.sets.map((s) => s.id)) ?? [];
      await workoutApi.delete(id);
      dropPendingSaves(setIds);
      orderQueue.drop([id]);
      serverOrders.delete(id);
      orderTouched.delete(id);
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
    addExerciseToWorkout: (workoutId, exerciseId) =>
      trackStructural(workoutId, (async () => {
        const we = await workoutApi.addExercise(workoutId, exerciseId);
        const known = serverOrders.get(workoutId);
        if (known && !known.includes(we.id)) serverOrders.set(workoutId, [...known, we.id]);
        set((state) => {
          const workout = state.workouts.find((w) => w.id === workoutId);
          if (workout) {
            workout.exercises.push(we);
            workout.updatedAt = new Date().toISOString();
          }
        });
        return we.id;
      })()),

    removeExerciseFromWorkout: (workoutId, workoutExerciseId) =>
      trackStructural(workoutId, (async () => {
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
          const known = serverOrders.get(workoutId);
          if (known) serverOrders.set(workoutId, known.filter((id) => id !== workoutExerciseId));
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
      })()),

    reorderExercises: (workoutId, orderedIds) => {
      const workout = get().workouts.find((w) => w.id === workoutId);
      if (!workout) return;
      const current = workout.exercises.map((e) => e.id);
      const next = applyOrder(workout.exercises, orderedIds).map((e) => e.id);
      if (sameOrder(current, next)) return;

      // No fallback guess for the server's order: if it is not known (see serverOrders) a refused move asks the server.
      touchOrder(workoutId);
      set((state) => {
        const w = state.workouts.find((x) => x.id === workoutId);
        if (w) {
          setExerciseOrder(w, next);
          w.updatedAt = new Date().toISOString();
        }
        if (state.reorderProblem?.workoutId === workoutId) state.reorderProblem = null;
      });
      orderQueue.enqueue(workoutId, { order: next });
    },

    // An order that is still failing stays visible (see the banner): only Retry or Discard clear it.
    dismissReorderProblem: () => set((state) => { if (state.reorderProblem?.kind !== 'unsaved') state.reorderProblem = null; }),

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
