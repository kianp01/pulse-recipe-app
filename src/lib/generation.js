// The recipe currently being created. Lives outside React so it survives navigation:
// you can wander off while Pulse cooks and get a nudge when it's ready.
import { buildRecipeMessages } from '../../shared/prompts.js';
import { normalizeRecipe, parseModelJson, parsePartialJson } from '../../shared/recipe.js';
import { saveGenerated, streamEvents } from './api.js';
import { FreeAiError, streamFreeAi, waitNotice } from './freeAi.js';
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

  const live = () => controller === ctrl && !ctrl.signal.aborted;
  run(ctrl, request, { diets, avoid, units }, live).catch((error) => {
    if (!live()) return;
    generationStore.set((s) => ({ ...s, status: 'error', notice: null, error: error.message || 'Something went wrong.' }));
  });
}

async function run(ctrl, request, preferences, live) {
  const { signal } = ctrl;
  const prompt = (request.prompt || '').slice(0, 600);
  const remix = request.remix ? { recipe: request.remix.recipe, instruction: request.remix.instruction } : undefined;

  let text = '';
  let pending = null;
  const flushPreview = () => {
    pending = null;
    const preview = parsePartialJson(text);
    if (preview && live()) generationStore.set((s) => (s.status === 'running' ? { ...s, preview } : s));
  };
  const onDelta = (delta) => {
    if (!text) generationStore.set((s) => (s.notice ? { ...s, notice: null } : s));
    text += delta;
    pending ??= setTimeout(flushPreview, 60);
  };
  const onWait = (ms) => live() && generationStore.set((s) => ({ ...s, notice: waitNotice(ms) }));
  const resetPreview = () => {
    clearTimeout(pending);
    pending = null;
    text = '';
    generationStore.set((s) => ({ ...s, preview: null, notice: null }));
  };

  // 1. Write the recipe right here in the browser with the free AI: every cook gets their own quota.
  let recipe = null;
  try {
    const messages = buildRecipeMessages({ prompt, maxMinutes: request.maxMinutes, servings: request.servings, preferences, remix });
    for await (const delta of streamFreeAi({ messages, json: true, temperature: remix ? 0.6 : 0.8, maxTokens: 3000, signal, onWait })) {
      onDelta(delta);
    }
    clearTimeout(pending);
    flushPreview();
    generationStore.set((s) => ({ ...s, stage: 'photo' }));
    const body = {
      text,
      prompt: remix ? remix.instruction : prompt,
      remixOf: remix ? { id: remix.recipe.id, title: remix.recipe.title } : undefined,
    };
    try {
      recipe = normalizeRecipe(await saveGenerated(body, { signal }));
    } catch (error) {
      if (!live()) return;
      if (error.status >= 400 && error.status < 500) throw error;
      // The server is unreachable, but the recipe is written: keep it on this device.
      recipe = keepLocally(text, body);
      if (!recipe) throw error;
    }
  } catch (error) {
    if (!live()) return;
    if (!(error instanceof FreeAiError)) throw error;
    console.warn('Free AI unavailable in the browser, asking the server instead:', error.message);
    resetPreview();
  }

  // 2. Fallback: let the server write it (it can also use providers that need keys).
  if (!recipe) {
    generationStore.set((s) => ({ ...s, stage: 'writing' }));
    await streamEvents(
      '/api/generate',
      {
        prompt,
        maxMinutes: request.maxMinutes || undefined,
        servings: request.servings || undefined,
        remix,
        preferences,
      },
      {
        signal,
        onEvent(event) {
          if (!live()) return;
          if (event.type === 'notice') generationStore.set((s) => ({ ...s, notice: event.text }));
          else if (event.type === 'delta') onDelta(event.text);
          else if (event.type === 'stage') generationStore.set((s) => ({ ...s, stage: event.stage }));
          else if (event.type === 'done') recipe = normalizeRecipe(event.recipe);
        },
      },
    );
    clearTimeout(pending);
  }
  if (!live() || !recipe) return;

  rememberCreated(recipe);
  cacheRecipes([recipe]);
  addToFeed(recipe);
  generationStore.set((s) => ({ ...s, status: 'done', notice: null, recipe }));
  // On the generating screen, that view lands the "order up" stamp and then opens the recipe.
  if (window.location.pathname !== '/new') {
    toast(`Order up: ${recipe.title} is ready`, {
      action: { label: 'Open', onClick: () => navigate(recipePath(recipe.id)) },
      duration: 8000,
    });
  }
}

function keepLocally(text, { prompt, remixOf }) {
  const raw = parseModelJson(text);
  const recipe = raw && normalizeRecipe({ ...raw, prompt, remixOf, createdAt: new Date().toISOString() });
  if (!recipe || recipe.ingredients.length < 2 || recipe.steps.length < 2) return null;
  return { ...recipe, id: `local-${Date.now().toString(36)}` };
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
