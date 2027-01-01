import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workout, WorkoutExercise } from '@/types';

// The store module reads localStorage when it loads; the tests run in plain node.
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });

interface Call { workoutId: string; ids: string[]; resolve: () => void; reject: (e: unknown) => void }
let calls: Call[] = [];
let active = 0;
let overlapped = false;
const list = vi.fn();
vi.mock('@/api/workoutService', () => ({
  workoutApi: {
    reorderExercises: (workoutId: string, ids: string[]) => {
      active++;
      if (active > 1) overlapped = true;
      return new Promise<void>((resolve, reject) => {
        calls.push({ workoutId, ids, resolve: () => { active--; resolve(); }, reject: (e) => { active--; reject(e); } });
      });
    },
    list: (...a: unknown[]) => list(...a),
  },
  exerciseApi: {},
  profileApi: {},
  migrateApi: {},
}));

const { useGymStore, flushPendingSets, discardFailedSets } = await import('./useGymStore');

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });
const we = (id: string, order: number): WorkoutExercise => ({
  id, exerciseId: `x-${id}`, exercise: { id: `x-${id}`, name: id, category: 'strength', muscleGroups: [] },
  sets: [{ id: `${id}-s1`, reps: 5, weight: 50, completed: true }], order,
});
function seed(ids = ['a', 'b', 'c', 'd']) {
  const workout: Workout = {
    id: 'w', name: 'W', date: '2027-01-01', completed: false, createdAt: '2027-01-01T10:00:00Z', updatedAt: '2027-01-01T10:00:00Z',
    exercises: ids.map(we),
  };
  useGymStore.setState({ workouts: [workout], reorderProblem: null });
}
const order = () => useGymStore.getState().workouts[0].exercises.map((e) => e.id);
const reorder = (ids: string[]) => useGymStore.getState().reorderExercises('w', ids);
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  calls = []; active = 0; overlapped = false; list.mockReset();
  seed();
});
afterEach(async () => {
  // Let every queue finish (answer whatever is still on the wire) so one test never leaks work into the next.
  discardFailedSets();
  for (let round = 0; round < 5; round++) {
    await vi.runAllTimersAsync();
    calls.splice(0).forEach((c) => c.resolve());
    await vi.advanceTimersByTimeAsync(0);
  }
  vi.useRealTimers();
});

describe('reorderExercises: optimistic update', () => {
  it('reorders at once, renumbers `order`, keeps ids and sets, and sends nothing until the debounce is over', async () => {
    const before = useGymStore.getState().workouts[0].exercises.find((e) => e.id === 'c')!;
    reorder(['c', 'a', 'b', 'd']);

    expect(order()).toEqual(['c', 'a', 'b', 'd']);
    const moved = useGymStore.getState().workouts[0].exercises;
    expect(moved.map((e) => e.order)).toEqual([0, 1, 2, 3]);
    expect(moved[0].sets).toEqual(before.sets);
    expect(useGymStore.getState().syncStatus).toEqual({ pending: 1, inFlight: 0, failed: 0 });
    expect(calls).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(250);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ workoutId: 'w', ids: ['c', 'a', 'b', 'd'] });
    expect(useGymStore.getState().syncStatus.inFlight).toBe(1);

    calls[0].resolve();
    await settle();
    expect(useGymStore.getState().syncStatus).toEqual({ pending: 0, inFlight: 0, failed: 0 });
    expect(order()).toEqual(['c', 'a', 'b', 'd']);
  });

  it('ignores an order that changes nothing and unknown workouts', async () => {
    reorder(['a', 'b', 'c', 'd']);
    useGymStore.getState().reorderExercises('nope', ['x']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(0);
  });

  it('tolerates an incomplete list: exercises it does not mention stay after the listed ones', () => {
    reorder(['c', 'a']);
    expect(order()).toEqual(['c', 'a', 'b', 'd']);
  });
});

describe('reorderExercises: serialized, last one wins', () => {
  it('quick consecutive moves become ONE request with the latest order', async () => {
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(100);
    reorder(['b', 'c', 'a', 'd']);
    await vi.advanceTimersByTimeAsync(100);
    reorder(['d', 'b', 'c', 'a']);
    await vi.advanceTimersByTimeAsync(249);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.map((c) => c.ids)).toEqual([['d', 'b', 'c', 'a']]);
  });

  it('a move made while a request is in flight waits for it, then sends only the latest order; never two at once', async () => {
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    expect(calls).toHaveLength(1);

    reorder(['b', 'c', 'a', 'd']);
    await vi.advanceTimersByTimeAsync(300);
    reorder(['d', 'b', 'c', 'a']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(1); // still waiting for the first response

    calls[0].resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(2);
    expect(calls[1].ids).toEqual(['d', 'b', 'c', 'a']);
    expect(order()).toEqual(['d', 'b', 'c', 'a']);

    calls[1].resolve();
    await settle();
    expect(overlapped).toBe(false);
    expect(useGymStore.getState().syncStatus).toEqual({ pending: 0, inFlight: 0, failed: 0 });
    expect(order()).toEqual(['d', 'b', 'c', 'a']);
  });

  it('a late response of an older request does not change what is on screen', async () => {
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    reorder(['c', 'b', 'a', 'd']);
    calls[0].resolve();
    await vi.advanceTimersByTimeAsync(250);
    expect(order()).toEqual(['c', 'b', 'a', 'd']);
    calls[1].resolve();
    await settle();
    expect(order()).toEqual(['c', 'b', 'a', 'd']);
  });

  it('an exercise added while the move waits is part of the request (the request follows the screen)', async () => {
    reorder(['b', 'a', 'c', 'd']);
    useGymStore.setState((s) => { s.workouts[0].exercises.push(we('e', 4)); });
    await vi.advanceTimersByTimeAsync(250);
    expect(calls[0].ids).toEqual(['b', 'a', 'c', 'd', 'e']);
  });
});

describe('reorderExercises: failures', () => {
  it('rolls back to the previous order when the server refuses (4xx), shows it, and does not retry', async () => {
    reorder(['d', 'c', 'b', 'a']);
    await vi.advanceTimersByTimeAsync(250);
    calls[0].reject(httpError(400));
    await settle();

    expect(order()).toEqual(['a', 'b', 'c', 'd']);
    expect(useGymStore.getState().workouts[0].exercises.map((e) => e.order)).toEqual([0, 1, 2, 3]);
    expect(useGymStore.getState().reorderProblem).toEqual({ workoutId: 'w', kind: 'rolledBack' });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(calls).toHaveLength(1);
    expect(useGymStore.getState().syncStatus).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });

  it('rolls back to the last order the server CONFIRMED, not to the very first one', async () => {
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    calls[0].resolve();
    await settle();

    reorder(['d', 'b', 'a', 'c']);
    await vi.advanceTimersByTimeAsync(250);
    calls[1].reject(httpError(404));
    await settle();
    expect(order()).toEqual(['b', 'a', 'c', 'd']);
  });

  it('network/5xx: retries with backoff, then keeps the new order on screen as "failed" and Retry sends it again', async () => {
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    calls[0].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(500);
    calls[1].reject(httpError(503));
    await vi.advanceTimersByTimeAsync(1500);
    calls[2].reject(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
    await vi.advanceTimersByTimeAsync(4000);
    calls[3].reject(httpError(500));
    await settle();

    expect(calls).toHaveLength(4);
    expect(order()).toEqual(['b', 'a', 'c', 'd']); // not rolled back
    expect(useGymStore.getState().syncStatus).toEqual({ pending: 0, inFlight: 0, failed: 1 });
    expect(useGymStore.getState().reorderProblem).toEqual({ workoutId: 'w', kind: 'unsaved' });

    const retry = flushPendingSets();
    await settle();
    expect(calls).toHaveLength(5);
    expect(calls[4].ids).toEqual(['b', 'a', 'c', 'd']);
    calls[4].resolve();
    await expect(retry).resolves.toBeUndefined();
    expect(useGymStore.getState().syncStatus.failed).toBe(0);
    expect(useGymStore.getState().reorderProblem).toBeNull();
  });

  it('flushPendingSets rejects while the order cannot be saved, so leaving/finishing a workout can warn', async () => {
    reorder(['b', 'a', 'c', 'd']);
    const flushed = flushPendingSets();
    const outcome = flushed.then(() => 'ok', () => 'failed');
    await settle();
    expect(calls).toHaveLength(1); // no waiting for the debounce
    calls[0].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(500); calls[1].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(1500); calls[2].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(4000); calls[3].reject(httpError(500));
    await settle();
    expect(await outcome).toBe('failed');
  });

  it('discarding failed writes puts the confirmed order back', async () => {
    reorder(['b', 'a', 'c', 'd']);
    const outcome = flushPendingSets().then(() => 'ok', () => 'failed');
    await settle();
    calls[0].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(500); calls[1].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(1500); calls[2].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(4000); calls[3].reject(httpError(500));
    await settle();
    await outcome;

    discardFailedSets();
    expect(order()).toEqual(['a', 'b', 'c', 'd']);
    expect(useGymStore.getState().syncStatus.failed).toBe(0);
    expect(useGymStore.getState().reorderProblem).toBeNull();
  });
});

describe('reorderExercises: other data arriving', () => {
  it('fresh workouts from the server do not undo a move that is not saved yet', async () => {
    reorder(['b', 'a', 'c', 'd']);
    const fromServer: Workout = { ...useGymStore.getState().workouts[0], exercises: ['a', 'b', 'c', 'd'].map((id, i) => we(id, i)) };
    list.mockResolvedValue({ workouts: [fromServer], totalPages: 1 });
    await useGymStore.getState().fetchWorkouts();
    expect(order()).toEqual(['b', 'a', 'c', 'd']);

    await vi.advanceTimersByTimeAsync(250);
    calls[0].resolve();
    await settle();
    // saved: the server's answer is authoritative again
    const later: Workout = { ...fromServer, exercises: ['c', 'a', 'b', 'd'].map((id, i) => we(id, i)) };
    list.mockResolvedValue({ workouts: [later], totalPages: 1 });
    await useGymStore.getState().fetchWorkouts();
    expect(order()).toEqual(['c', 'a', 'b', 'd']);
  });

  it('deleting the workout drops a queued move', async () => {
    const { workoutApi } = await import('@/api/workoutService');
    (workoutApi as any).delete = vi.fn().mockResolvedValue(undefined);
    reorder(['b', 'a', 'c', 'd']);
    await useGymStore.getState().deleteWorkout('w');
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(0);
  });
});

describe('retryFailedSets (the "Retry" buttons)', () => {
  it('retries a failed order save too', async () => {
    const { retryFailedSets } = await import('./useGymStore');
    reorder(['b', 'a', 'c', 'd']);
    const first = flushPendingSets().then(() => 'ok', () => 'failed');
    await settle();
    calls[0].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(500); calls[1].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(1500); calls[2].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(4000); calls[3].reject(httpError(500));
    await settle();
    expect(await first).toBe('failed');
    expect(useGymStore.getState().syncStatus.failed).toBe(1);

    const retry = retryFailedSets();
    await settle();
    expect(calls).toHaveLength(5);
    calls[4].resolve();
    await retry;
    expect(useGymStore.getState().syncStatus).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });
});
