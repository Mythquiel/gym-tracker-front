/**
 * Lets an action run once until it is reset. If the action throws, the latch is released again, so a failed
 * attempt (the picker stays open) can be repeated instead of leaving the picker stuck.
 */
export function createOnceLatch() {
  let used = false;
  return {
    /** Runs `fn` unless it already ran. Returns whether it ran without throwing; rethrows what `fn` throws. */
    run(fn: () => void): boolean {
      if (used) return false;
      used = true;
      try {
        fn();
        return true;
      } catch (error) {
        used = false;
        throw error;
      }
    },
    reset() {
      used = false;
    },
  };
}
