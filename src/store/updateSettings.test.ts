import { beforeEach, describe, expect, it, vi } from 'vitest';

// The store module reads localStorage when it loads; the tests run in plain node.
const storage = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } });

const update = vi.fn();
vi.mock('@/api/workoutService', () => ({
  workoutApi: {},
  exerciseApi: {},
  profileApi: { update: (...a: unknown[]) => update(...a) },
  migrateApi: {},
}));

const { useGymStore } = await import('./useGymStore');
const settings = () => useGymStore.getState().settings;

beforeEach(() => {
  update.mockReset();
  storage.clear();
  useGymStore.setState({ settings: { ...settings(), darkMode: true, weightUnit: 'kg', hiddenBodyParts: [], language: 'pl' } });
});

describe('updateSettings', () => {
  it('applies at once and keeps the value when the server accepts it', async () => {
    let resolve!: () => void;
    update.mockReturnValue(new Promise<void>((r) => { resolve = r; }));
    const done = useGymStore.getState().updateSettings({ darkMode: false });
    expect(settings().darkMode).toBe(false);
    resolve();
    expect(await done).toBe(true);
    expect(settings().darkMode).toBe(false);
  });

  it('rolls back to the previous value when the server refuses, and reports false', async () => {
    update.mockRejectedValue(new Error('boom'));
    expect(await useGymStore.getState().updateSettings({ darkMode: false, weightUnit: 'lbs' })).toBe(false);
    expect(settings().darkMode).toBe(true);
    expect(settings().weightUnit).toBe('kg');
  });

  it('retrying after a rollback applies the intended value again', async () => {
    update.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(undefined);
    expect(await useGymStore.getState().updateSettings({ darkMode: false })).toBe(false);
    expect(settings().darkMode).toBe(true);
    expect(await useGymStore.getState().updateSettings({ darkMode: false })).toBe(true);
    expect(settings().darkMode).toBe(false);
  });

  it('does not undo a newer change to the same field made while the request was running', async () => {
    let reject!: (e: Error) => void;
    update.mockReturnValueOnce(new Promise<void>((_, r) => { reject = r; }));
    const first = useGymStore.getState().updateSettings({ weightUnit: 'lbs' });
    useGymStore.setState((s) => ({ settings: { ...s.settings, weightUnit: 'kg' } })); // a newer value, applied elsewhere
    reject(new Error('boom'));
    await first;
    expect(settings().weightUnit).toBe('kg');
  });

  it('with optimistic:false nothing changes until the server accepted, and a failure leaves the store alone', async () => {
    update.mockRejectedValueOnce(new Error('boom'));
    expect(await useGymStore.getState().updateSettings({ hiddenBodyParts: ['chest'] }, { optimistic: false })).toBe(false);
    expect(settings().hiddenBodyParts).toEqual([]);
    let resolve!: () => void;
    update.mockReturnValueOnce(new Promise<void>((r) => { resolve = r; }));
    const done = useGymStore.getState().updateSettings({ hiddenBodyParts: ['chest'] }, { optimistic: false });
    expect(settings().hiddenBodyParts).toEqual([]);
    resolve();
    await done;
    expect(settings().hiddenBodyParts).toEqual(['chest']);
  });

  it('the language stays changed even if the profile request fails (it lives on the device)', async () => {
    update.mockRejectedValue(new Error('boom'));
    await useGymStore.getState().updateSettings({ language: 'en' });
    expect(settings().language).toBe('en');
    expect(storage.get('gym-language')).toBe('en');
  });
});
