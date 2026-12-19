import { navigate } from './router.js';

/** Takes you to the composer on the home page and focuses it. */
export function startNewRecipe() {
  if (window.location.pathname !== '/') navigate('/');
  requestAnimationFrame(() => window.dispatchEvent(new Event('pulse:compose')));
}
