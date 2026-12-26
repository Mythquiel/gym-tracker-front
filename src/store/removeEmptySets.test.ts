import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workout } from '@/types';

// The store module reads localStorage when it loads; the tests run in plain node.
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });

const deleteSet = vi.fn();
vi.mock('@/api/workoutService', () => ({
  workoutApi: { deleteSet: (...a: unknown[]) => deleteSet(...a) },
  exerciseApi: {},
  profileApi: {},
  migrateApi: {},
}));

const { useGymStore } = await import('./useGymStore');

const set = (id: string, over: object = {}) => ({ id, completed: true, ...over });
function seed(sets: ReturnType<typeof set>[]) {
  const workout: Workout = {
    id: 'w', name: 'W', date: '2026-12-26', completed: false, createdAt: '2026-12-26T10:00:00Z', updatedAt: '2026-12-26T10:00:00Z',
    exercises: [{ id: 'we', exerciseId: 'x', exercise: { id: 'x', name: 'X', category: 'strength', muscleGroups: [] }, sets, order: 0 }],
  };
  useGymStore.setState({ workouts: [workout] });
}
const ids = () => useGymStore.getState().workouts[0].exercises[0].sets.map((s) => s.id);

beforeEach(() => { deleteSet.mockReset(); });

describe('removeEmptySets', () => {
  it('deletes every set without values one at a time and keeps the others in order', async () => {
    seed([set('e1'), set('v1', { reps: 5 }), set('e2'), set('v2', { weight: 40 }), set('e3')]);
    let running = 0; let maxRunning = 0;
    deleteSet.mockImplementation(async () => { running++; maxRunning = Math.max(maxRunning, running); await Promise.resolve(); running--; });
    expect(await useGymStore.getState().removeEmptySets('w')).toBe(3);
    expect(ids()).toEqual(['v1', 'v2']);
    expect(deleteSet.mock.calls.map((c) => c[0])).toEqual(['e1', 'e2', 'e3']);
    expect(maxRunning).toBe(1);
  });

  it('middle delete refused: stops, restores that set at its position, touches nothing after it', async () => {
    seed([set('e1'), set('v1', { reps: 5 }), set('e2'), set('v2', { weight: 40 }), set('e3')]);
    deleteSet.mockImplementation(async (id: string) => { if (id === 'e2') throw new Error('500'); });
    await expect(useGymStore.getState().removeEmptySets('w')).rejects.toThrow('500');
    // e1 really is gone, e2 is back between v1 and v2, e3 was never attempted
    expect(ids()).toEqual(['v1', 'e2', 'v2', 'e3']);
    expect(deleteSet.mock.calls.map((c) => c[0])).toEqual(['e1', 'e2']);
  });

  it('first delete refused: the list is exactly as before', async () => {
    seed([set('e1'), set('v1', { reps: 5 }), set('e2')]);
    deleteSet.mockRejectedValue(new Error('500'));
    await expect(useGymStore.getState().removeEmptySets('w')).rejects.toThrow();
    expect(ids()).toEqual(['e1', 'v1', 'e2']);
    expect(deleteSet).toHaveBeenCalledTimes(1);
  });

  it('does nothing when there is no empty set', async () => {
    seed([set('v1', { reps: 5 })]);
    expect(await useGymStore.getState().removeEmptySets('w')).toBe(0);
    expect(deleteSet).not.toHaveBeenCalled();
  });
});
