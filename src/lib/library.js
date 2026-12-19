// Everything personal lives on the device: preferences, saved recipes, things you've
// created or cooked, and your grocery list. No account needed.
import { guessAisle, parseIngredient } from '../../shared/recipe.js';
import { createStore, uid } from './store.js';

export const prefsStore = createStore(
  { diets: [], avoid: '', units: 'us', servings: 2, theme: 'system' },
  { persist: 'pulse:prefs' },
);

/** id → { recipe, savedAt } */
export const savedStore = createStore({}, { persist: 'pulse:saved' });

/** Recipes created on this device, newest first. */
export const createdStore = createStore([], { persist: 'pulse:created' });

/** id → { recipe, count, lastCookedAt } */
export const cookedStore = createStore({}, { persist: 'pulse:cooked' });

/** [{ id, name, quantity, quantityMax, unit, aisle, checked, sources: [{ id, title }] }] */
export const groceryStore = createStore([], { persist: 'pulse:groceries' });

export function setPrefs(patch) {
  prefsStore.set((p) => ({ ...p, ...patch }));
}

export function toggleSaved(recipe) {
  const wasSaved = Boolean(savedStore.get()[recipe.id]);
  savedStore.set((saved) => {
    const next = { ...saved };
    if (wasSaved) delete next[recipe.id];
    else next[recipe.id] = { recipe, savedAt: Date.now() };
    return next;
  });
  return !wasSaved;
}

export function rememberCreated(recipe) {
  createdStore.set((list) => [recipe, ...list.filter((r) => r.id !== recipe.id)].slice(0, 150));
}

export function markCooked(recipe) {
  cookedStore.set((cooked) => {
    const prev = cooked[recipe.id];
    return { ...cooked, [recipe.id]: { recipe, count: (prev?.count || 0) + 1, lastCookedAt: Date.now() } };
  });
  return cookedStore.get()[recipe.id].count;
}

/* ------------------------------------------------------------------ groceries */

const itemKey = (name, unit) => `${String(name).trim().toLowerCase()}|${unit || ''}`;

function sum(a, b) {
  if (a == null) return b;
  if (b == null) return a;
  return a + b;
}

/** Adds a recipe's ingredients (scaled by `factor`), merging with matching unchecked items. Returns how many were added. */
export function addRecipeToGroceries(recipe, factor = 1) {
  let added = 0;
  groceryStore.set((items) => {
    const next = [...items];
    const source = { id: recipe.id, title: recipe.title };
    for (const ing of recipe.ingredients) {
      const quantity = ing.quantity != null ? ing.quantity * factor : null;
      const quantityMax = ing.quantityMax != null ? ing.quantityMax * factor : null;
      const key = itemKey(ing.name, ing.unit);
      const index = next.findIndex((it) => !it.checked && itemKey(it.name, it.unit) === key);
      if (index >= 0) {
        const it = next[index];
        if (it.sources.some((s) => s.id === recipe.id)) continue;
        const hasRange = it.quantityMax != null || quantityMax != null;
        next[index] = {
          ...it,
          quantity: sum(it.quantity, quantity),
          quantityMax: hasRange ? sum(it.quantityMax ?? it.quantity, quantityMax ?? quantity) : null,
          sources: [...it.sources, source],
        };
      } else {
        next.push({
          id: uid(),
          name: ing.name,
          quantity,
          quantityMax,
          unit: ing.unit,
          aisle: ing.aisle || guessAisle(ing.name),
          checked: false,
          sources: [source],
        });
      }
      added += 1;
    }
    return added ? next : items;
  });
  return added;
}

export function addGroceryText(text) {
  const parsed = parseIngredient(text);
  if (!parsed.name) return;
  groceryStore.set((items) => [
    ...items,
    {
      id: uid(),
      name: parsed.note ? `${parsed.name} (${parsed.note})` : parsed.name,
      quantity: parsed.quantity,
      quantityMax: parsed.quantityMax,
      unit: parsed.unit,
      aisle: guessAisle(parsed.name),
      checked: false,
      sources: [],
    },
  ]);
}

export function toggleGrocery(id) {
  groceryStore.set((items) => items.map((it) => (it.id === id ? { ...it, checked: !it.checked } : it)));
}

export function removeGrocery(id) {
  groceryStore.set((items) => items.filter((it) => it.id !== id));
}

export function clearCheckedGroceries() {
  groceryStore.set((items) => items.filter((it) => !it.checked));
}

export function clearGroceries() {
  groceryStore.set([]);
}

export function restoreGroceries(items) {
  groceryStore.set(items);
}
