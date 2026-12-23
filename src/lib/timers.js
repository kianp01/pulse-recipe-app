// Kitchen timers that keep running while you move around the app.
import { createStore, uid } from './store.js';

/** [{ id, label, recipeId, recipeTitle, duration, endsAt, remaining, done }] */
export const timerStore = createStore([]);
/** Ticks while any timer is running, so countdowns re-render. */
export const clockStore = createStore(Date.now());

let audio;
function ensureAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null;
  }
}

function chime() {
  if (!audio) return;
  const start = audio.currentTime + 0.02;
  [0, 0.28, 0.56].forEach((offset, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = i === 2 ? 1318.5 : 987.8;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.3, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.26);
    osc.connect(gain).connect(audio.destination);
    osc.start(start + offset);
    osc.stop(start + offset + 0.3);
  });
}

function ring(id) {
  // Ring a few times, unless the timer gets dismissed first.
  [0, 2500, 5000, 7500].forEach((delay) => {
    setTimeout(() => {
      if (timerStore.get().some((t) => t.id === id && t.done)) chime();
    }, delay);
  });
  navigator.vibrate?.([300, 120, 300, 120, 300]);
}

export function startTimer({ seconds, label, recipeId, recipeTitle }) {
  ensureAudio();
  const timer = {
    id: uid(),
    label,
    recipeId,
    recipeTitle,
    duration: seconds * 1000,
    endsAt: Date.now() + seconds * 1000,
    remaining: null,
    done: false,
  };
  timerStore.set((list) => [...list, timer]);
  return timer.id;
}

export function remainingMs(timer, now = Date.now()) {
  if (timer.done) return 0;
  if (timer.endsAt == null) return timer.remaining ?? 0;
  return Math.max(0, timer.endsAt - now);
}

export function toggleTimer(id) {
  ensureAudio();
  const now = Date.now();
  timerStore.set((list) => list.map((t) => {
    if (t.id !== id || t.done) return t;
    return t.endsAt != null
      ? { ...t, endsAt: null, remaining: t.endsAt - now }
      : { ...t, endsAt: now + (t.remaining ?? 0), remaining: null };
  }));
}

export function addTime(id, seconds) {
  ensureAudio();
  const now = Date.now();
  timerStore.set((list) => list.map((t) => {
    if (t.id !== id) return t;
    if (t.done) return { ...t, done: false, endsAt: now + seconds * 1000, remaining: null };
    return t.endsAt != null ? { ...t, endsAt: t.endsAt + seconds * 1000 } : { ...t, remaining: (t.remaining ?? 0) + seconds * 1000 };
  }));
}

export function removeTimer(id) {
  timerStore.set((list) => list.filter((t) => t.id !== id));
}

let interval = null;
function tick() {
  const now = Date.now();
  const finished = [];
  timerStore.set((list) => {
    let changed = false;
    const next = list.map((t) => {
      if (!t.done && t.endsAt != null && t.endsAt <= now) {
        changed = true;
        finished.push(t);
        return { ...t, done: true, endsAt: null, remaining: 0 };
      }
      return t;
    });
    return changed ? next : list;
  });
  finished.forEach((t) => ring(t.id));
  clockStore.set(now);
}

timerStore.subscribe(() => {
  const running = timerStore.get().some((t) => !t.done && t.endsAt != null);
  if (running && !interval) {
    interval = setInterval(tick, 250);
    tick();
  } else if (!running && interval) {
    clearInterval(interval);
    interval = null;
    clockStore.set(Date.now());
  }
});
