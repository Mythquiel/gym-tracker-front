import { format } from 'date-fns';
import { useGymStore } from '@/store/useGymStore';
import type { Workout } from '@/types';

// Exactly what NewWorkoutPage generates as a default name: "Trening 26.12.2026" / "Workout 12/26/2026".
// A user-chosen name such as "Workout 5x5" must NOT match.
const GENERATED_NAME = /^(Trening \d{1,2}\.\d{1,2}\.\d{4}|Workout \d{1,2}\/\d{1,2}\/\d{4})$/;

export function isGeneratedName(name: string): boolean {
  return GENERATED_NAME.test(name);
}

export function defaultWorkoutName(lang: 'pl' | 'en', now: Date = new Date()): string {
  return lang === 'en' ? `Workout ${now.toLocaleDateString('en-US')}` : `Trening ${now.toLocaleDateString('pl-PL')}`;
}

// The loop below lives outside any component, so leaving the dashboard mid-way does not stop it.
// If the app is killed/backgrounded half-way, this marker lets the next dashboard visit finish the job.
const PENDING_KEY = 'gym-repeat-pending';
const PENDING_MAX_AGE_MS = 24 * 60 * 60 * 1000;
interface Pending { id: string; exerciseIds: string[]; at: number }
let inFlight = false;

const clearPending = () => { try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ } };

/** Creates a new open workout with the same exercises (no sets). Throws on failure after cleaning up. */
export async function repeatWorkout(source: Workout, lang: 'pl' | 'en'): Promise<string> {
  if (inFlight) throw new Error('repeat already in progress');
  inFlight = true;
  let newId: string | null = null;
  try {
    const exerciseIds = [...source.exercises].sort((a, b) => a.order - b.order).map((e) => e.exerciseId);
    const name = isGeneratedName(source.name) ? defaultWorkoutName(lang) : source.name;
    newId = await useGymStore.getState().addWorkout({ name, date: format(new Date(), 'yyyy-MM-dd'), completed: false });
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({ id: newId, exerciseIds, at: Date.now() } satisfies Pending)); } catch { /* ignore */ }
    for (const exerciseId of exerciseIds) {
      await useGymStore.getState().addExerciseToWorkout(newId, exerciseId);
    }
    clearPending();
    return newId;
  } catch (err) {
    // Do not leave a half-built workout behind. If even the delete fails, the marker stays and
    // recoverPendingRepeat() completes the workout later instead.
    if (newId) {
      try { await useGymStore.getState().deleteWorkout(newId); clearPending(); } catch { /* keep marker */ }
    }
    throw err;
  } finally {
    inFlight = false;
  }
}

/** Finishes a repeat that was interrupted (app killed or suspended mid-way). Safe to call on every dashboard visit. */
export async function recoverPendingRepeat(): Promise<void> {
  if (inFlight) return;
  let pending: Pending;
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return;
    pending = JSON.parse(raw);
  } catch { clearPending(); return; }
  if (!pending?.id || !Array.isArray(pending.exerciseIds) || Date.now() - pending.at > PENDING_MAX_AGE_MS) { clearPending(); return; }

  inFlight = true;
  try {
    const workout = useGymStore.getState().workouts.find((w) => w.id === pending.id);
    if (!workout || workout.completed) { clearPending(); return; }
    // Exercises are added one by one in order, so what is already there is a prefix of the list.
    for (const exerciseId of pending.exerciseIds.slice(workout.exercises.length)) {
      await useGymStore.getState().addExerciseToWorkout(pending.id, exerciseId);
    }
    clearPending();
  } catch { /* offline again: keep the marker, try on the next visit */ }
  finally { inFlight = false; }
}
