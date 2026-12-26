import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'gym-favourite-exercises';

type Listener = () => void;
const listeners = new Set<Listener>();
let cache: ReadonlySet<string> | null = null;

function read(): ReadonlySet<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function getSnapshot(): ReadonlySet<string> {
  if (cache === null) cache = read();
  return cache;
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  // Another tab (or the installed PWA window) changed the list.
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      cache = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function update(id: string, mode: 'toggle' | 'remove') {
  const next = new Set(getSnapshot());
  if (next.has(id)) next.delete(id);
  else if (mode === 'toggle') next.add(id);
  else return;
  cache = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
  } catch {
    // Storage full or blocked: the star still works until the page is closed.
  }
  emit();
}

const toggle = (id: string) => update(id, 'toggle');

/** Drop an id from the favourites (e.g. its exercise was deleted); does nothing if it is not there. */
export const removeFavourite = (id: string) => update(id, 'remove');

/** Favourite exercise ids, kept in localStorage and shared by every component that uses the hook. */
export function useFavouriteExercises() {
  const favourites = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const isFavourite = useCallback((id: string) => favourites.has(id), [favourites]);
  return { favourites, isFavourite, toggleFavourite: toggle };
}
