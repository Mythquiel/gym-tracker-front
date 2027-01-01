import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workout, WorkoutExercise } from '@/types';

// The store module reads localStorage when it loads; the tests run in plain node.
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });

interface Call { workoutId: string; ids: string[]; resolve: () => void; reject: (e: unknown) => void }
let calls: Call[] = [];
let active = 0;
let overlapped = false;
const list = vi.fn();
const get = vi.fn();
const addExercise = vi.fn();
const removeExercise = vi.fn();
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
    get: (...a: unknown[]) => get(...a),
    addExercise: (...a: unknown[]) => addExercise(...a),
    removeExercise: (...a: unknown[]) => removeExercise(...a),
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
// A fresh workout id per test: the store keeps what it knows about the server's order per workout id.
let wid = 'w';
let counter = 0;
const workoutWith = (ids: string[]): Workout => ({
  id: wid, name: 'W', date: '2027-01-01', completed: false, createdAt: '2027-01-01T10:00:00Z', updatedAt: '2027-01-01T10:00:00Z',
  exercises: ids.map(we),
});
/** The workout arrives the normal way (fetchWorkouts), which also tells the store what order the server has. */
async function seed(ids = ['a', 'b', 'c', 'd']) {
  wid = `w${++counter}`;
  useGymStore.setState({ workouts: [], reorderProblem: null });
  list.mockResolvedValue({ workouts: [workoutWith(ids)], totalPages: 1 });
  await useGymStore.getState().fetchWorkouts();
}
const order = () => useGymStore.getState().workouts[0].exercises.map((e) => e.id);
const reorder = (ids: string[]) => useGymStore.getState().reorderExercises(wid, ids);
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(async () => {
  vi.useFakeTimers();
  calls = []; active = 0; overlapped = false; list.mockReset(); get.mockReset(); addExercise.mockReset(); removeExercise.mockReset();
  await seed();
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
    expect(calls[0]).toMatchObject({ workoutId: wid, ids: ['c', 'a', 'b', 'd'] });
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
    expect(useGymStore.getState().reorderProblem).toEqual({ workoutId: wid, kind: 'rolledBack' });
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
    expect(useGymStore.getState().reorderProblem).toEqual({ workoutId: wid, kind: 'unsaved' });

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
    await useGymStore.getState().deleteWorkout(wid);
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


describe('a slow load that started before a move (stale GET)', () => {
  it('does not put the old order back after the move has been saved', async () => {
    let finishLoad!: (value: unknown) => void;
    list.mockReturnValueOnce(new Promise((resolve) => { finishLoad = resolve; }));
    const load = useGymStore.getState().fetchWorkouts(); // GET starts: the server will answer with the order it had then

    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    calls[0].resolve(); // PUT completed: nothing is unsaved any more
    await settle();
    expect(useGymStore.getState().syncStatus).toEqual({ pending: 0, inFlight: 0, failed: 0 });

    finishLoad({ workouts: [workoutWith(['a', 'b', 'c', 'd'])], totalPages: 1 }); // the old answer arrives last
    await load;
    expect(order()).toEqual(['b', 'a', 'c', 'd']);

    // ... and it did not become the "known server order" either: a refused move goes back to the saved one
    reorder(['d', 'b', 'a', 'c']);
    get.mockResolvedValue(workoutWith(['b', 'a', 'c', 'd']));
    await vi.advanceTimersByTimeAsync(250);
    calls[1].reject(httpError(400));
    await settle();
    expect(order()).toEqual(['b', 'a', 'c', 'd']);
  });

  it('a load that started after the save is trusted again', async () => {
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    calls[0].resolve();
    await settle();
    list.mockResolvedValue({ workouts: [workoutWith(['c', 'b', 'a', 'd'])], totalPages: 1 });
    await useGymStore.getState().fetchWorkouts();
    expect(order()).toEqual(['c', 'b', 'a', 'd']);
  });

  it('also holds for updateWorkout (its response is just as old)', async () => {
    const { workoutApi } = await import('@/api/workoutService');
    let finish!: (w: Workout) => void;
    (workoutApi as any).update = vi.fn().mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const updating = useGymStore.getState().updateWorkout(wid, { name: 'New' });
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    calls[0].resolve();
    await settle();
    finish({ ...workoutWith(['a', 'b', 'c', 'd']), name: 'New' });
    await updating;
    expect(useGymStore.getState().workouts[0].name).toBe('New');
    expect(order()).toEqual(['b', 'a', 'c', 'd']);
  });
});

describe('refused move: back to the TRUE server order', () => {
  it('after an exercise was added, a 400 leaves the screen equal to the server (not an older snapshot)', async () => {
    addExercise.mockResolvedValue(we('e', 4));
    await useGymStore.getState().addExerciseToWorkout(wid, 'x-e');
    expect(order()).toEqual(['a', 'b', 'c', 'd', 'e']);

    reorder(['e', 'a', 'b', 'c', 'd']);
    get.mockResolvedValue(workoutWith(['a', 'b', 'c', 'd', 'e'])); // what the server really has
    await vi.advanceTimersByTimeAsync(250);
    expect(calls[0].ids).toEqual(['e', 'a', 'b', 'c', 'd']);
    calls[0].reject(httpError(400));
    await settle();

    expect(order()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(useGymStore.getState().workouts[0].exercises.map((e) => e.order)).toEqual([0, 1, 2, 3, 4]);
    expect(useGymStore.getState().reorderProblem).toEqual({ workoutId: wid, kind: 'rolledBack' });
  });

  it('a 400 asks the server instead of guessing: the server has a different set (changed on another device)', async () => {
    reorder(['d', 'c', 'b', 'a']);
    get.mockResolvedValue(workoutWith(['a', 'c', 'b', 'x', 'd'])); // c/b swapped, x added, elsewhere
    await vi.advanceTimersByTimeAsync(250);
    calls[0].reject(httpError(400));
    await settle();
    expect(get).toHaveBeenCalledWith(wid);
    expect(order()).toEqual(['a', 'c', 'b', 'x', 'd']);
    // the exercise objects already on screen are kept (their set edits must not be lost)
    expect(useGymStore.getState().workouts[0].exercises[0].sets).toHaveLength(1);
  });

  it('with no known server order, the move stays visible as failed until the server has answered', async () => {
    // a workout that reached the store without ever being loaded or saved
    wid = `w${++counter}`;
    useGymStore.setState({ workouts: [workoutWith(['a', 'b', 'c'])] });
    reorder(['c', 'a', 'b']);
    get.mockRejectedValueOnce(new Error('offline'));
    await vi.advanceTimersByTimeAsync(250);
    calls[0].reject(httpError(400));
    await settle();
    // nothing to go back to and the server cannot be asked: no claim that anything was restored
    expect(useGymStore.getState().reorderProblem).toEqual({ workoutId: wid, kind: 'unsaved' });
    expect(useGymStore.getState().syncStatus.failed).toBe(1);
    expect(order()).toEqual(['c', 'a', 'b']);

    // Discard asks the server and shows what it has
    get.mockResolvedValue(workoutWith(['a', 'b', 'c']));
    discardFailedSets();
    await settle();
    expect(order()).toEqual(['a', 'b', 'c']);
  });

  it('no known server order and the server answers: shows its order and says the previous order is back', async () => {
    wid = `w${++counter}`;
    useGymStore.setState({ workouts: [workoutWith(['a', 'b', 'c'])] });
    reorder(['c', 'a', 'b']);
    get.mockResolvedValue(workoutWith(['a', 'b', 'c']));
    await vi.advanceTimersByTimeAsync(250);
    calls[0].reject(httpError(400));
    await settle();
    expect(order()).toEqual(['a', 'b', 'c']);
    expect(useGymStore.getState().reorderProblem).toEqual({ workoutId: wid, kind: 'rolledBack' });
    expect(useGymStore.getState().syncStatus.failed).toBe(0);
  });
});

describe('an order request never overtakes an add/remove of an exercise of the same workout', () => {
  it('waits for a running add, then lists the new exercise', async () => {
    let finishAdd!: (we: WorkoutExercise) => void;
    addExercise.mockReturnValue(new Promise((resolve) => { finishAdd = resolve; }));
    const adding = useGymStore.getState().addExerciseToWorkout(wid, 'x-e');
    reorder(['d', 'c', 'b', 'a']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(0); // held back: the server does not know 'e' yet

    finishAdd(we('e', 4));
    await adding;
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].ids).toEqual(['d', 'c', 'b', 'a', 'e']);
    calls[0].resolve();
    await settle();
    expect(useGymStore.getState().reorderProblem).toBeNull();
  });

  it('waits for a running remove, then leaves the removed exercise out', async () => {
    let finishRemove!: () => void;
    removeExercise.mockReturnValue(new Promise<void>((resolve) => { finishRemove = resolve; }));
    const removing = useGymStore.getState().removeExerciseFromWorkout(wid, 'c');
    expect(order()).toEqual(['a', 'b', 'd']); // gone from the screen at once
    reorder(['d', 'b', 'a']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(0);

    finishRemove();
    await removing;
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].ids).toEqual(['d', 'b', 'a']);
    calls[0].resolve();
    await settle();
  });

  it('if the add fails the move is still sent, without the exercise that never existed', async () => {
    addExercise.mockRejectedValue(httpError(500));
    const adding = useGymStore.getState().addExerciseToWorkout(wid, 'x-e').catch(() => 'failed');
    reorder(['b', 'a', 'c', 'd']);
    await vi.advanceTimersByTimeAsync(250);
    expect(await adding).toBe('failed');
    await vi.advanceTimersByTimeAsync(0);
    expect(calls[0].ids).toEqual(['b', 'a', 'c', 'd']);
    calls[0].resolve();
    await settle();
  });
});

describe('the banner for a failing save', () => {
  it('an unsaved order cannot be dismissed, only retried or discarded', async () => {
    reorder(['b', 'a', 'c', 'd']);
    const outcome = flushPendingSets().then(() => 'ok', () => 'failed');
    await settle();
    calls[0].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(500); calls[1].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(1500); calls[2].reject(httpError(500));
    await vi.advanceTimersByTimeAsync(4000); calls[3].reject(httpError(500));
    await settle();
    await outcome;
    expect(useGymStore.getState().reorderProblem?.kind).toBe('unsaved');

    useGymStore.getState().dismissReorderProblem();
    expect(useGymStore.getState().reorderProblem?.kind).toBe('unsaved');

    const { discardFailedOrder } = await import('./useGymStore');
    discardFailedOrder(wid);
    expect(useGymStore.getState().reorderProblem).toBeNull();
    expect(useGymStore.getState().syncStatus.failed).toBe(0);
    expect(order()).toEqual(['a', 'b', 'c', 'd']);
  });
});
