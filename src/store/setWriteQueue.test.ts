import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SetSaveError, createWriteQueue, isRetryableError, type SyncStatus } from './setWriteQueue';

type Payload = { weight?: number; reps?: number };

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });
const networkError = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });

interface Call { id: string; payload: Payload; resolve: () => void; reject: (e: unknown) => void }

/** A fake server: every request waits until the test settles it, and overlap per id is recorded. */
function setup(options: Partial<Parameters<typeof createWriteQueue<Payload>>[0]> = {}) {
  const calls: Call[] = [];
  const active = new Map<string, number>();
  let overlapped = false;
  const statuses: SyncStatus[] = [];
  const queue = createWriteQueue<Payload>({
    debounceMs: 400,
    retryDelaysMs: [500, 1500, 4000],
    send: (id, payload) => {
      active.set(id, (active.get(id) ?? 0) + 1);
      if (active.get(id)! > 1) overlapped = true;
      return new Promise<void>((resolve, reject) => {
        calls.push({
          id,
          payload,
          resolve: () => { active.set(id, active.get(id)! - 1); resolve(); },
          reject: (e) => { active.set(id, active.get(id)! - 1); reject(e); },
        });
      });
    },
    onStatusChange: (s) => statuses.push(s),
    ...options,
  });
  return { queue, calls, statuses, overlapped: () => overlapped };
}

/** Lets promise continuations run without moving the fake clock. */
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('debounce and merging', () => {
  it('merges edits made within the debounce window into one request', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(300);
    queue.enqueue('s1', { reps: 12 });
    await vi.advanceTimersByTimeAsync(300);
    expect(calls).toHaveLength(0); // the second edit restarted the timer
    await vi.advanceTimersByTimeAsync(100);
    expect(calls).toHaveLength(1);
    expect(calls[0].payload).toEqual({ weight: 30, reps: 12 });
  });

  it('later edits of the same field win', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 3 });
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    expect(calls[0].payload).toEqual({ weight: 30 });
  });

  it('keeps different sets separate and lets them run in parallel', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    queue.enqueue('s2', { weight: 40 });
    await vi.advanceTimersByTimeAsync(400);
    expect(calls.map((c) => [c.id, c.payload])).toEqual([['s1', { weight: 30 }], ['s2', { weight: 40 }]]);
  });
});

describe('one request in flight per set', () => {
  it('sends an edit made during a request only after it finished, with the merged data', async () => {
    const { queue, calls, overlapped } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    expect(calls).toHaveLength(1);

    // the user keeps typing while the first PUT is on the wire
    queue.enqueue('s1', { reps: 12 });
    await vi.advanceTimersByTimeAsync(400);
    queue.enqueue('s1', { reps: 15 });
    await vi.advanceTimersByTimeAsync(400);
    expect(calls).toHaveLength(1); // still nothing parallel

    calls[0].resolve();
    await settle();
    expect(calls).toHaveLength(2); // sent right after, without waiting for another debounce
    expect(calls[1].payload).toEqual({ reps: 15 });
    calls[1].resolve();
    await settle();
    expect(overlapped()).toBe(false);
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });

  it('never overlaps even with many edits during retries', async () => {
    const { queue, calls, overlapped } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    calls[0].reject(networkError());
    await settle();
    for (let i = 0; i < 4; i++) {
      queue.enqueue('s1', { reps: i });
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(100); // backoff over -> retry carries the newer edits too
    expect(calls).toHaveLength(2);
    expect(calls[1].payload).toEqual({ weight: 30, reps: 3 });
    calls[1].resolve();
    await settle();
    expect(overlapped()).toBe(false);
  });

  it('the typed-weight-then-reps-then-add-set scenario ends with both values saved', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400); // PUT {weight:30} starts
    queue.enqueue('s1', { reps: 12 });
    const flushed = queue.flush(); // "finish workout"
    await settle();
    expect(calls).toHaveLength(1);
    calls[0].resolve();
    await settle();
    expect(calls).toHaveLength(2);
    expect(calls[1].payload).toEqual({ reps: 12 });
    calls[1].resolve();
    await expect(flushed).resolves.toBeUndefined();
  });
});

describe('retry with backoff', () => {
  it('retries a network error after the backoff and then succeeds', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    calls[0].reject(networkError());
    await vi.advanceTimersByTimeAsync(499);
    expect(calls).toHaveLength(1);
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 1, failed: 0 });
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(2);
    expect(calls[1].payload).toEqual({ weight: 30 });
    calls[1].resolve();
    await settle();
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });

  it('backs off 500 / 1500 / 4000 ms, then gives up (cap) and keeps the data as failed', async () => {
    const onFailure = vi.fn();
    const { queue, calls } = setup({ onFailure });
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    for (const [i, wait] of [500, 1500, 4000].entries()) {
      calls[i].reject(httpError(503));
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(calls).toHaveLength(i + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(calls).toHaveLength(i + 2);
    }
    calls[3].reject(httpError(503));
    await settle();
    expect(calls).toHaveLength(4); // 1 try + 3 retries, nothing more
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 1 });
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(queue.hasUnsaved('s1')).toBe(true);
  });

  it('does not retry 4xx', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    calls[0].reject(httpError(400));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(1);
    expect(queue.getStatus().failed).toBe(1);
  });

  it('classifies errors', () => {
    expect(isRetryableError(networkError())).toBe(true);
    expect(isRetryableError(httpError(500))).toBe(true);
    expect(isRetryableError(httpError(502))).toBe(true);
    expect(isRetryableError(httpError(408))).toBe(true);
    expect(isRetryableError(httpError(429))).toBe(true);
    expect(isRetryableError(httpError(400))).toBe(false);
    expect(isRetryableError(httpError(403))).toBe(false);
    expect(isRetryableError(httpError(404))).toBe(false);
    expect(isRetryableError(httpError(422))).toBe(false);
  });

  it('aborts a request that hangs and retries it', async () => {
    let signal: AbortSignal | undefined;
    let attempts = 0;
    const queue = createWriteQueue<Payload>({
      debounceMs: 0,
      retryDelaysMs: [100],
      requestTimeoutMs: 1000,
      send: (_id, _p, ctx) => {
        attempts++;
        signal = ctx.signal;
        return new Promise((_resolve, reject) => {
          ctx.signal.addEventListener('abort', () => reject(Object.assign(new Error('canceled'), { code: 'ERR_CANCELED' })));
          if (attempts === 2) _resolve(undefined);
        });
      },
    });
    queue.enqueue('s1', { weight: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(attempts).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(100);
    expect(attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(0);
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });
});

describe('flush', () => {
  it('sends pending edits immediately and resolves after they are saved', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    let done = false;
    const p = queue.flush().then(() => { done = true; });
    await settle();
    expect(calls).toHaveLength(1); // no 400 ms wait
    expect(done).toBe(false);
    calls[0].resolve();
    await p;
    expect(done).toBe(true);
  });

  it('waits for a request that is already in flight', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400); // in flight, nothing pending
    let done = false;
    const p = queue.flush().then(() => { done = true; });
    await settle();
    expect(done).toBe(false);
    calls[0].resolve();
    await p;
    expect(done).toBe(true);
  });

  it('resolves at once when there is nothing to save', async () => {
    const { queue } = setup();
    await expect(queue.flush()).resolves.toBeUndefined();
  });

  it('rejects with SetSaveError listing the sets that could not be saved', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    queue.enqueue('s2', { weight: 40 });
    const p = queue.flush();
    const assertion = expect(p).rejects.toMatchObject({ name: 'SetSaveError', failedIds: ['s1'] });
    await settle();
    calls[0].reject(httpError(400)); // s1 fails for good
    calls[1].resolve(); // s2 is fine
    await assertion;
    await expect(p).rejects.toBeInstanceOf(SetSaveError);
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 1 });
  });

  it('rejects after the retries are used up', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    const p = queue.flush();
    const assertion = expect(p).rejects.toBeInstanceOf(SetSaveError);
    await settle();
    for (const wait of [500, 1500, 4000]) {
      calls[calls.length - 1].reject(networkError());
      await vi.advanceTimersByTimeAsync(wait);
    }
    calls[calls.length - 1].reject(networkError());
    await assertion;
    expect(calls).toHaveLength(4);
  });

  it('retries failed writes (retryFailed) and succeeds when the server is back', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30, reps: 10 });
    queue.flush().catch(() => {});
    await settle();
    calls[0].reject(httpError(400));
    await settle();
    expect(queue.getStatus().failed).toBe(1);

    const retry = queue.retryFailed();
    await settle();
    expect(calls).toHaveLength(2);
    expect(calls[1].payload).toEqual({ weight: 30, reps: 10 }); // data was kept
    calls[1].resolve();
    await expect(retry).resolves.toBeUndefined();
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });

  it('a new edit to a failed set gets a fresh attempt and keeps the older values', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    calls[0].reject(httpError(400));
    await settle();
    expect(queue.getStatus().failed).toBe(1);
    queue.enqueue('s1', { reps: 8 });
    expect(queue.getStatus()).toEqual({ pending: 1, inFlight: 0, failed: 0 });
    await vi.advanceTimersByTimeAsync(400);
    expect(calls[1].payload).toEqual({ weight: 30, reps: 8 });
  });

  it('discardFailed forgets failed writes', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    calls[0].reject(httpError(400));
    await settle();
    queue.discardFailed();
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
    await expect(queue.flush()).resolves.toBeUndefined();
  });
});

describe('drop (deleted sets)', () => {
  it('forgets pending edits so nothing is sent for a deleted set', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    queue.drop(['s1']);
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(0);
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
    await expect(queue.flush()).resolves.toBeUndefined();
  });

  it('ignores the outcome of a request in flight: no retry, no failure, and releases flush', async () => {
    const onFailure = vi.fn();
    const { queue, calls } = setup({ onFailure });
    queue.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    const flushed = queue.flush();
    queue.drop(['s1']);
    await expect(flushed).resolves.toBeUndefined();
    calls[0].reject(httpError(404));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(1);
    expect(onFailure).not.toHaveBeenCalled();
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });

  it('aborts the orphaned request and a later write for the same id waits until it is really over', async () => {
    let aborted = false;
    const q2calls: Call[] = [];
    let active = 0; let overlap = false;
    const q = createWriteQueue<Payload>({
      debounceMs: 400,
      send: (id, payload, { signal }) => {
        active++; if (active > 1) overlap = true;
        signal.addEventListener('abort', () => { aborted = true; });
        return new Promise<void>((resolve, reject) => {
          q2calls.push({ id, payload, resolve: () => { active--; resolve(); }, reject: (e) => { active--; reject(e); } });
        });
      },
    });
    q.enqueue('s1', { weight: 30 });
    await vi.advanceTimersByTimeAsync(400);
    expect(q2calls).toHaveLength(1);
    q.drop(['s1']); // the set was deleted while its PUT is on the wire
    expect(aborted).toBe(true);
    // ... the delete was rolled back and the user edits the set again
    q.enqueue('s1', { reps: 5 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(q2calls).toHaveLength(1); // still waiting for the orphan
    expect(q.getStatus()).toEqual({ pending: 0, inFlight: 1, failed: 0 });
    q2calls[0].reject(Object.assign(new Error('canceled'), { code: 'ERR_CANCELED' }));
    await settle();
    expect(q2calls).toHaveLength(2);
    expect(q2calls[1].payload).toEqual({ reps: 5 });
    q2calls[1].resolve();
    await settle();
    expect(overlap).toBe(false);
    expect(q.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
  });

  it('only drops the given sets', async () => {
    const { queue, calls } = setup();
    queue.enqueue('s1', { weight: 30 });
    queue.enqueue('s2', { weight: 40 });
    queue.drop(['s1']);
    await vi.advanceTimersByTimeAsync(400);
    expect(calls.map((c) => c.id)).toEqual(['s2']);
  });
});

describe('sync status', () => {
  it('goes pending -> inFlight -> idle and only notifies on changes', async () => {
    const { queue, calls, statuses } = setup();
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
    queue.enqueue('s1', { weight: 30 });
    queue.enqueue('s1', { reps: 1 }); // no change in counts -> no extra notification
    expect(queue.getStatus()).toEqual({ pending: 1, inFlight: 0, failed: 0 });
    await vi.advanceTimersByTimeAsync(400);
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 1, failed: 0 });
    queue.enqueue('s1', { reps: 2 }); // queued behind the request: still counted once, as in flight
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 1, failed: 0 });
    calls[0].resolve();
    await settle();
    calls[1].resolve();
    await settle();
    expect(queue.getStatus()).toEqual({ pending: 0, inFlight: 0, failed: 0 });
    expect(statuses).toEqual([
      { pending: 1, inFlight: 0, failed: 0 },
      { pending: 0, inFlight: 1, failed: 0 },
      { pending: 0, inFlight: 0, failed: 0 },
    ]);
  });
});
