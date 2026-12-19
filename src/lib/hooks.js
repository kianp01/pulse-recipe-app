import { useEffect, useState } from 'react';
import { prefsStore } from './library.js';
import { useStore } from './store.js';

/** Keeps the screen awake (e.g. while cooking). Returns whether the lock is held. */
export function useWakeLock(active) {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return undefined;
    let sentinel = null;
    let cancelled = false;
    const request = async () => {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          lock.release();
          return;
        }
        sentinel = lock;
        setLocked(true);
        lock.addEventListener('release', () => setLocked(false));
      } catch {
        setLocked(false);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !cancelled) request();
    };
    request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      sentinel?.release().catch(() => {});
    };
  }, [active]);
  return locked;
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Pulse` : 'Pulse: what should we cook?';
  }, [title]);
}

/** Applies the theme preference ("system" | "light" | "dark") to <html>. */
export function useTheme() {
  const theme = useStore(prefsStore, (p) => p.theme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
    else delete root.dataset.theme;
  }, [theme]);
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    onChange();
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}
