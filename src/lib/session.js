// Per-recipe state for this visit, shared between the recipe page and cook mode.
import { createStore } from './store.js';

/** recipeId → servings chosen */
export const servingsStore = createStore({});
/** recipeId → { [ingredientIndex]: true } */
export const checkedStore = createStore({});

export const EMPTY_CHECKS = Object.freeze({});

export function setServings(id, servings) {
  servingsStore.set((s) => ({ ...s, [id]: servings }));
}

export function toggleChecked(id, index) {
  checkedStore.set((s) => {
    const current = { ...(s[id] || {}) };
    if (current[index]) delete current[index];
    else current[index] = true;
    return { ...s, [id]: current };
  });
}
