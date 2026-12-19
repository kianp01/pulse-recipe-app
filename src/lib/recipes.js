import { useEffect, useMemo, useState } from 'react';
import { normalizeRecipe } from '../../shared/recipe.js';
import { SEED_BY_ID, SEED_RECIPES } from '../data/seeds.js';
import { fetchFeed, fetchRecipe } from './api.js';
import { cookedStore, createdStore, savedStore } from './library.js';
import { createStore, useStore } from './store.js';

/* ------------------------------------------------------------------ in-memory cache */

const cacheStore = createStore({});

export function cacheRecipes(list) {
  if (!list.length) return;
  cacheStore.set((cache) => {
    const next = { ...cache };
    for (const recipe of list) next[recipe.id] = recipe;
    return next;
  });
}

/** Finds a recipe anywhere Pulse knows about it, fetching community recipes by id if needed. */
export function useRecipe(id) {
  const cached = useStore(cacheStore, (c) => c[id]);
  const created = useStore(createdStore, (list) => list.find((r) => r.id === id));
  const saved = useStore(savedStore, (s) => s[id]?.recipe);
  const cooked = useStore(cookedStore, (c) => c[id]?.recipe);
  const recipe = cached || SEED_BY_ID[id] || created || saved || cooked || null;
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (recipe) return undefined;
    if (!/^\d+$/.test(id)) {
      setMissing(true);
      return undefined;
    }
    let cancelled = false;
    setMissing(false);
    fetchRecipe(id)
      .then((r) => !cancelled && cacheRecipes([normalizeRecipe(r)]))
      .catch(() => !cancelled && setMissing(true));
    return () => {
      cancelled = true;
    };
  }, [id, recipe]);

  return { recipe, status: recipe ? 'ready' : missing ? 'missing' : 'loading' };
}

/* ------------------------------------------------------------------ community feed */

/** status: idle | loading | ready | offline */
export const feedStore = createStore({ status: 'idle', recipes: [], hasMore: false, persistent: null, loadingMore: false });

const dedupe = (list) => {
  const seen = new Set();
  return list.filter((r) => (seen.has(r.id) ? false : seen.add(r.id)));
};

export async function loadFeed({ more = false } = {}) {
  const state = feedStore.get();
  if (state.status === 'loading' || state.loadingMore) return;
  feedStore.set({ ...state, ...(more ? { loadingMore: true } : { status: 'loading' }) });
  try {
    const before = more ? state.recipes.at(-1)?.id : undefined;
    const data = await fetchFeed({ before });
    const recipes = (data.recipes || []).map((r) => normalizeRecipe(r));
    cacheRecipes(recipes);
    feedStore.set((s) => ({
      status: 'ready',
      recipes: more ? dedupe([...s.recipes, ...recipes]) : recipes,
      hasMore: Boolean(data.hasMore),
      persistent: Boolean(data.persistent),
      loadingMore: false,
    }));
  } catch {
    feedStore.set((s) => ({ ...s, status: s.recipes.length ? 'ready' : 'offline', loadingMore: false }));
  }
}

export function addToFeed(recipe) {
  if (!/^\d+$/.test(recipe.id)) return;
  feedStore.set((s) => ({ ...s, recipes: dedupe([recipe, ...s.recipes]) }));
}

/** Everything to browse on the home page: community recipes, your device-only creations, then Pulse classics. */
export function useDiscoverRecipes() {
  const feed = useStore(feedStore);
  const created = useStore(createdStore);
  const recipes = useMemo(() => {
    const local = created.filter((r) => !/^\d+$/.test(r.id));
    const community = [...feed.recipes, ...local].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
    );
    return dedupe([...community, ...SEED_RECIPES]);
  }, [feed.recipes, created]);
  return { recipes, feed };
}
