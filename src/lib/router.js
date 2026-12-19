import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

// A deliberately small router: real URLs (shareable, back button works), smooth view
// transitions where the browser supports them, and scroll positions remembered per history entry.

const listeners = new Set();
const scrollPositions = new Map();
const newKey = () => Math.random().toString(36).slice(2);

let currentKey = window.history.state?.key;
if (!currentKey) {
  currentKey = newKey();
  window.history.replaceState({ key: currentKey, depth: 0 }, '');
}
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

const notify = () => listeners.forEach((listener) => listener());
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function commit(update, { transition }) {
  if (transition && document.startViewTransition && !reducedMotion()) {
    document.startViewTransition(() => flushSync(update));
  } else if (transition) {
    flushSync(update);
  } else {
    update();
  }
}

/** Navigate within the app. Use `transition: false` when calling from an effect. */
export function navigate(to, { replace = false, transition = true } = {}) {
  const here = window.location.pathname + window.location.search;
  if (to === here && !replace) return;
  scrollPositions.set(currentKey, window.scrollY);
  const depth = (window.history.state?.depth ?? 0) + (replace ? 0 : 1);
  commit(() => {
    currentKey = newKey();
    window.history[replace ? 'replaceState' : 'pushState']({ key: currentKey, depth }, '', to);
    notify();
    window.scrollTo(0, 0);
  }, { transition });
}

/** Go back if there's an in-app page to return to; otherwise go to `fallback`. */
export function goBack(fallback = '/') {
  if ((window.history.state?.depth ?? 0) > 0) window.history.back();
  else navigate(fallback, { replace: true });
}

window.addEventListener('popstate', (event) => {
  scrollPositions.set(currentKey, window.scrollY);
  currentKey = event.state?.key ?? newKey();
  const y = scrollPositions.get(currentKey) ?? 0;
  commit(() => {
    notify();
    window.scrollTo(0, y);
  }, { transition: true });
});

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function usePathname() {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function matchRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  let m;
  if (path === '/') return { name: 'home' };
  if (path === '/new') return { name: 'new' };
  if (path === '/saved') return { name: 'saved' };
  if (path === '/list') return { name: 'list' };
  if ((m = path.match(/^\/r\/([^/]+)\/cook$/))) return { name: 'cook', id: decodeURIComponent(m[1]) };
  if ((m = path.match(/^\/r\/([^/]+)$/))) return { name: 'recipe', id: decodeURIComponent(m[1]) };
  return { name: 'notfound' };
}

export const recipePath = (id) => `/r/${encodeURIComponent(id)}`;
