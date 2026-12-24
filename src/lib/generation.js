// The recipe currently being created. Lives outside React so it survives navigation:
// you can wander off while Pulse cooks and get a nudge when it's ready.
import { normalizeRecipe, parsePartialJson } from '../../shared/recipe.js';
import { streamEvents } from './api.js';
import { createdStore, prefsStore, rememberCreated } from './library.js';
import { addToFeed, cacheRecipes } from './recipes.js';
import { navigate, recipePath } from './router.js';
import { createStore } from './store.js';
import { toast } from './toast.js';

/**
 * status: idle | running | done | error
 * request: { prompt, maxMinutes, servings, remix?: { recipe, instruction } }
 * stage: writing | photo | saving
 */
export const generationStore = createStore({
  status: 'idle', request: null, preview: null, stage: null, notice: null, recipe: null, error: null, startedAt: 0, orderNumber: 1,
});

/** The composer's draft, kept so "Edit request" can bring it back. */
export const draftStore = createStore({ prompt: '', maxMinutes: '', servings: null });

let controller = null;

export function startGeneration(request) {
  controller?.abort();
  const ctrl = new AbortController();
  controller = ctrl;

  const { diets, avoid, units } = prefsStore.get();
  generationStore.set({
    status: 'running',
    request,
    preview: null,
    stage: 'writing',
    notice: null,
    recipe: null,
    error: null,
    startedAt: Date.now(),
    orderNumber: createdStore.get().length + 1,
  });

  let text = '';
  let pending = null;
  const flushPreview = () => {
    pending = null;
    const preview = parsePartialJson(text);
    if (preview && controller === ctrl) generationStore.set((s) => (s.status === 'running' ? { ...s, preview } : s));
  };

  streamEvents(
    '/api/generate',
    {
      prompt: request.prompt,
      maxMinutes: request.maxMinutes || undefined,
      servings: request.servings || undefined,
      remix: request.remix ? { recipe: request.remix.recipe, instruction: request.remix.instruction } : undefined,
      preferences: { diets, avoid, units },
    },
    {
      signal: ctrl.signal,
      onEvent(event) {
        if (controller !== ctrl) return;
        if (event.type === 'notice') {
          generationStore.set((s) => ({ ...s, notice: event.text }));
        } else if (event.type === 'delta') {
          if (!text) generationStore.set((s) => (s.notice ? { ...s, notice: null } : s));
          text += event.text;
          pending ??= setTimeout(flushPreview, 60);
        } else if (event.type === 'stage') {
          generationStore.set((s) => ({ ...s, stage: event.stage }));
        } else if (event.type === 'done') {
          clearTimeout(pending);
          const recipe = normalizeRecipe(event.recipe);
          rememberCreated(recipe);
          cacheRecipes([recipe]);
          addToFeed(recipe);
          generationStore.set((s) => ({ ...s, status: 'done', recipe }));
          // On the generating screen, that view lands the "order up" stamp and then opens the recipe.
          if (window.location.pathname !== '/new') {
            toast(`Order up: ${recipe.title} is ready`, {
              action: { label: 'Open', onClick: () => navigate(recipePath(recipe.id)) },
              duration: 8000,
            });
          }
        }
      },
    },
  ).catch((error) => {
    if (ctrl.signal.aborted || controller !== ctrl) return;
    clearTimeout(pending);
    generationStore.set((s) => ({ ...s, status: 'error', error: error.message || 'Something went wrong.' }));
  });
}

export function cancelGeneration() {
  controller?.abort();
  controller = null;
  generationStore.set((s) => ({ ...s, status: 'idle', preview: null }));
}

export function retryGeneration() {
  const { request } = generationStore.get();
  if (request) startGeneration(request);
}
