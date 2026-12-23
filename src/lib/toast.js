import { createStore } from './store.js';

/** { id, message, action?: { label, onClick } } | null */
export const toastStore = createStore(null);

let timer;
export function toast(message, { action, duration = 4200 } = {}) {
  clearTimeout(timer);
  toastStore.set({ id: Date.now(), message, action });
  timer = setTimeout(() => toastStore.set(null), duration);
}

export function dismissToast() {
  clearTimeout(timer);
  toastStore.set(null);
}
