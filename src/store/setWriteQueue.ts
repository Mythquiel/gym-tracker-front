/**
 * Per-id write queue for set edits.
 *
 * Guarantees, for every id (a set):
 *  - at most ONE request is in flight at any time;
 *  - edits made while a request is in flight (or while it waits to be retried) are merged and
 *    sent right after it, never dropped and never in parallel;
 *  - network errors, timeouts and 5xx are retried with backoff (capped); 4xx are not;
 *  - an id whose write could not be saved stays in the "failed" state, keeps its data and can be
 *    retried with `flush()`; it is never silently forgotten.
 *
 * Each id is in exactly one of four states: idle, pending (edits waiting for the debounce or for the
 * in-flight request to finish), inFlight (a request is running or backing off before a retry) and
 * failed (gave up; the data is kept).
 */

export interface SyncStatus {
  /** Ids with edits that have not been sent yet. */
  pending: number;
  /** Ids with a request running (including waiting to retry it). */
  inFlight: number;
  /** Ids whose write failed for good; `flush()` retries them. */
  failed: number;
}

export interface WriteQueueOptions<T extends object> {
  /** Performs the request. Must reject on failure. `signal` is aborted when the request times out. */
  send: (id: string, payload: Partial<T>, ctx: { signal: AbortSignal }) => Promise<unknown>;
  /** Pause after the last edit before sending. Default 400 ms. */
  debounceMs?: number;
  /** Waits before retry 1, 2, … The array length is the retry cap. Default [500, 1500, 4000]. */
  retryDelaysMs?: number[];
  /** Aborts a request that takes longer than this and treats it as a (retryable) failure. Default 20 s. 0 disables. */
  requestTimeoutMs?: number;
  /** Whether a failed request is worth repeating. Default: network errors, timeouts, 408, 429 and 5xx. */
  isRetryable?: (error: unknown) => boolean;
  /** Called whenever the counts change (and only then). */
  onStatusChange?: (status: SyncStatus) => void;
  /** Called when an id gives up. */
  onFailure?: (id: string, error: unknown) => void;
}

/** Thrown by `flush()` when some writes could not be saved. */
export class SetSaveError extends Error {
  readonly failedIds: string[];
  readonly causes: unknown[];
  constructor(failedIds: string[], causes: unknown[]) {
    super(`Could not save ${failedIds.length} set(s)`);
    this.name = 'SetSaveError';
    this.failedIds = failedIds;
    this.causes = causes;
  }
}

export const DEFAULT_RETRY_DELAYS_MS = [500, 1500, 4000];

/** Network failure (no response), timeout, 408, 429 or 5xx. Other 4xx will not get better by repeating. */
export function isRetryableError(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  if (status === undefined) return true;
  return status >= 500 || status === 408 || status === 429;
}

interface Entry<T> {
  /** Edits not sent yet, merged. */
  pending: Partial<T> | null;
  /** What the running request is trying to save (kept for retries and for failure). */
  sending: Partial<T> | null;
  inFlight: boolean;
  failed: boolean;
  error: unknown;
  timer: ReturnType<typeof setTimeout> | null;
  /** Bumped by drop() so a running request knows nobody cares about its outcome any more. */
  generation: number;
  waiters: Array<() => void>;
  /** Settles when the request currently on the wire (if any) is over, whatever the outcome. */
  attemptDone: Promise<void> | null;
  abortAttempt: (() => void) | null;
}

export function createWriteQueue<T extends object>(options: WriteQueueOptions<T>) {
  const {
    send,
    debounceMs = 400,
    retryDelaysMs = DEFAULT_RETRY_DELAYS_MS,
    requestTimeoutMs = 20_000,
    isRetryable = isRetryableError,
    onStatusChange,
    onFailure,
  } = options;

  const entries = new Map<string, Entry<T>>();
  /**
   * Requests of dropped ids that may still be on the wire. A later write for the same id waits for them,
   * so "one request in flight per id" also holds across a drop.
   */
  const orphans = new Map<string, Promise<void>>();
  let lastStatus: SyncStatus = { pending: 0, inFlight: 0, failed: 0 };

  function computeStatus(): SyncStatus {
    const status: SyncStatus = { pending: 0, inFlight: 0, failed: 0 };
    for (const e of entries.values()) {
      if (e.failed) status.failed++;
      else if (e.inFlight) status.inFlight++;
      else if (e.pending) status.pending++;
    }
    return status;
  }

  function notify() {
    const next = computeStatus();
    if (next.pending === lastStatus.pending && next.inFlight === lastStatus.inFlight && next.failed === lastStatus.failed) return;
    lastStatus = next;
    onStatusChange?.(next);
  }

  function settle(id: string, e: Entry<T>) {
    const waiters = e.waiters;
    e.waiters = [];
    waiters.forEach((w) => w());
    // Nothing left to remember about an id that is fully saved.
    if (!e.pending && !e.inFlight && !e.failed && entries.get(id) === e) entries.delete(id);
  }

  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  async function attempt(e: Entry<T>, id: string, payload: Partial<T>): Promise<void> {
    const controller = new AbortController();
    const timer = requestTimeoutMs > 0 ? setTimeout(() => controller.abort(), requestTimeoutMs) : null;
    let release!: () => void;
    e.attemptDone = new Promise<void>((resolve) => { release = resolve; });
    e.abortAttempt = () => controller.abort();
    try {
      await send(id, payload, { signal: controller.signal });
    } finally {
      if (timer) clearTimeout(timer);
      e.attemptDone = null;
      e.abortAttempt = null;
      release();
    }
  }

  /** Sends everything queued for `id`, one request at a time, until nothing is left or a write fails. */
  async function drain(id: string): Promise<void> {
    const e = entries.get(id);
    if (!e || e.inFlight || !e.pending) return;
    const generation = e.generation;
    const current = () => e.generation === generation;

    e.inFlight = true;
    e.failed = false;
    e.error = undefined;
    e.sending = e.pending;
    e.pending = null;
    notify();

    try {
      // The id was dropped while a request was still on the wire: let that one finish first.
      const orphan = orphans.get(id);
      if (orphan) {
        await orphan;
        if (!current()) return;
      }
      for (let retry = 0; ; retry++) {
        try {
          await attempt(e, id, e.sending!);
          break; // saved
        } catch (error) {
          if (!current()) return; // dropped meanwhile; the outcome does not matter
          if (retry >= retryDelaysMs.length || !isRetryable(error)) {
            // Give up but keep the data: older values first, anything typed since on top.
            e.pending = { ...e.sending, ...e.pending };
            e.sending = null;
            e.inFlight = false;
            e.failed = true;
            e.error = error;
            notify();
            onFailure?.(id, error);
            settle(id, e);
            return;
          }
          await sleep(retryDelaysMs[retry]);
          if (!current()) return;
          // Edits made while we were waiting go out with the retry.
          if (e.pending) {
            e.sending = { ...e.sending, ...e.pending };
            e.pending = null;
          }
        }
      }

      if (!current()) return;
      e.sending = null;
      e.inFlight = false;
      if (e.pending) {
        // Edits arrived while the request was running: send them straight away (still one at a time).
        if (e.timer) { clearTimeout(e.timer); e.timer = null; }
        void drain(id);
        return;
      }
      notify();
      settle(id, e);
    } catch (unexpected) {
      // send() threw synchronously or something odd happened; do not leave the id stuck in flight.
      if (current()) {
        e.pending = { ...e.sending, ...e.pending };
        e.sending = null;
        e.inFlight = false;
        e.failed = true;
        e.error = unexpected;
        notify();
        onFailure?.(id, unexpected);
        settle(id, e);
      }
    }
  }

  function enqueue(id: string, updates: Partial<T>) {
    let e = entries.get(id);
    if (!e) {
      e = { pending: null, sending: null, inFlight: false, failed: false, error: undefined, timer: null, generation: 0, waiters: [], attemptDone: null, abortAttempt: null };
      entries.set(id, e);
    }
    e.pending = { ...e.pending, ...updates };
    // A new edit gives a failed write a fresh start.
    e.failed = false;
    e.error = undefined;
    if (e.timer) clearTimeout(e.timer);
    e.timer = setTimeout(() => {
      e!.timer = null;
      void drain(id);
    }, debounceMs);
    notify();
  }

  /** Resolves once `id` has nothing left to save (or has failed). */
  function whenSettled(id: string): Promise<void> {
    const e = entries.get(id);
    if (!e || (!e.inFlight && !e.pending)) return Promise.resolve();
    return new Promise<void>((resolve) => e.waiters.push(resolve));
  }

  /**
   * Sends everything not yet saved now (skipping the debounce), retries failed writes, and waits for
   * all of it — including requests already in flight. Rejects with SetSaveError if anything could not be saved.
   */
  async function flush(): Promise<void> {
    const ids = [...entries.keys()];
    for (const id of ids) {
      const e = entries.get(id)!;
      if (e.timer) { clearTimeout(e.timer); e.timer = null; }
      if (e.failed) { e.failed = false; e.error = undefined; }
      if (e.pending && !e.inFlight) void drain(id);
    }
    notify();
    await Promise.all(ids.map(whenSettled));

    const failedIds: string[] = [];
    const causes: unknown[] = [];
    for (const id of ids) {
      const e = entries.get(id);
      if (e?.failed) {
        failedIds.push(id);
        causes.push(e.error);
      }
    }
    if (failedIds.length) throw new SetSaveError(failedIds, causes);
  }

  /** Forgets everything queued for these ids (the sets were deleted). A request already on the wire cannot be recalled, but its outcome is ignored. */
  function drop(ids: string[]) {
    for (const id of ids) {
      const e = entries.get(id);
      if (!e) continue;
      if (e.timer) clearTimeout(e.timer);
      e.timer = null;
      e.generation++;
      if (e.attemptDone) {
        // Cancel what we can; the next write for this id still waits until the request is really over.
        const done = e.attemptDone;
        e.abortAttempt?.();
        const tombstone = done.then(() => { if (orphans.get(id) === tombstone) orphans.delete(id); });
        orphans.set(id, tombstone);
      }
      e.pending = null;
      e.sending = null;
      e.inFlight = false;
      e.failed = false;
      entries.delete(id);
      const waiters = e.waiters;
      e.waiters = [];
      waiters.forEach((w) => w());
    }
    notify();
  }

  /** Gives up on writes that failed (e.g. the user chose to discard them). */
  function discardFailed() {
    drop([...entries].filter(([, e]) => e.failed).map(([id]) => id));
  }

  return {
    enqueue,
    flush,
    /** Same as flush(): failed writes are retried together with everything else that is unsaved. */
    retryFailed: flush,
    drop,
    discardFailed,
    getStatus: (): SyncStatus => lastStatus,
    /** Ids whose write failed for good (what discardFailed() would forget). */
    getFailedIds: (): string[] => [...entries].filter(([, e]) => e.failed).map(([id]) => id),
    /** Whether anything for this id is not saved yet. */
    hasUnsaved: (id: string) => { const e = entries.get(id); return !!e && (e.inFlight || !!e.pending || e.failed); },
  };
}

export type WriteQueue<T extends object> = ReturnType<typeof createWriteQueue<T>>;
