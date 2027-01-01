import { describe, expect, it } from 'vitest';
import { INITIAL_SAVE_STATE, phaseOf, saveReducer, type SaveAction } from './saveStatus';

const run = (...actions: SaveAction[]) => actions.reduce(saveReducer, INITIAL_SAVE_STATE);
const start: SaveAction = { type: 'start' };
const ok = (key: string): SaveAction => ({ type: 'finish', key, ok: true });
const fail = (key: string): SaveAction => ({ type: 'finish', key, ok: false });

describe('save status', () => {
  it('is idle at first', () => {
    expect(phaseOf(INITIAL_SAVE_STATE)).toBe('idle');
  });

  it('goes saving -> saved', () => {
    expect(phaseOf(run(start))).toBe('saving');
    expect(phaseOf(run(start, ok('theme')))).toBe('saved');
  });

  it('saved goes back to idle when cleared, and clearing is a no-op otherwise', () => {
    const saved = run(start, ok('theme'));
    expect(phaseOf(saveReducer(saved, { type: 'clearSaved' }))).toBe('idle');
    const failed = run(start, fail('theme'));
    expect(saveReducer(failed, { type: 'clearSaved' })).toBe(failed);
  });

  it('goes saving -> error when the server refuses', () => {
    const state = run(start, fail('theme'));
    expect(phaseOf(state)).toBe('error');
    expect(state.failedKeys).toEqual(['theme']);
  });

  it('retry: error -> saving -> saved', () => {
    const failed = run(start, fail('theme'));
    expect(phaseOf(saveReducer(failed, start))).toBe('saving');
    const retried = [start, ok('theme')].reduce(saveReducer, failed);
    expect(phaseOf(retried)).toBe('saved');
    expect(retried.failedKeys).toEqual([]);
  });

  it('a failed retry stays an error, once per key', () => {
    const state = run(start, fail('theme'), start, fail('theme'));
    expect(phaseOf(state)).toBe('error');
    expect(state.failedKeys).toEqual(['theme']);
  });

  it('stays saving while any save is in flight', () => {
    const state = run(start, start, ok('unit'));
    expect(phaseOf(state)).toBe('saving');
    expect(phaseOf(saveReducer(state, ok('rest')))).toBe('saved');
  });

  it('one failure among successes ends as error, not saved', () => {
    const state = run(start, start, ok('unit'), fail('rest'));
    expect(phaseOf(state)).toBe('error');
  });

  it('a later success of another key does not hide an earlier failure', () => {
    const state = run(start, fail('unit'), start, ok('rest'));
    expect(phaseOf(state)).toBe('error');
    expect(state.failedKeys).toEqual(['unit']);
  });

  it('never goes below zero in flight', () => {
    expect(run(ok('x')).inFlight).toBe(0);
  });
});
