import { useSyncExternalStore } from 'react';

const isPlainObject = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked (private mode); the in-memory copy still works for this visit.
  }
}

/** A tiny observable store, optionally persisted to localStorage and synced across tabs. */
export function createStore(initial, { persist } = {}) {
  const hydrate = () => {
    if (!persist) return initial;
    const stored = read(persist, undefined);
    if (stored === undefined) return initial;
    if (isPlainObject(initial)) return isPlainObject(stored) ? { ...initial, ...stored } : initial;
    if (Array.isArray(initial)) return Array.isArray(stored) ? stored : initial;
    return stored;
  };

  let state = hydrate();
  const listeners = new Set();
  const emit = () => listeners.forEach((listener) => listener());

  if (persist) {
    window.addEventListener('storage', (event) => {
      if (event.key === persist) {
        state = hydrate();
        emit();
      }
    });
  }

  return {
    get: () => state,
    set(update) {
      const next = typeof update === 'function' ? update(state) : update;
      if (Object.is(next, state)) return;
      state = next;
      if (persist) write(persist, state);
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const identity = (s) => s;

/** Subscribe to a store. `selector` must return a stable value (a primitive or an existing reference). */
export function useStore(store, selector = identity) {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
