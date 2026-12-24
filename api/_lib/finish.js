import { normalizeRecipe, parseModelJson } from '../../shared/recipe.js';
import { databaseConfigured, insertRecipe } from './db.js';
import { HttpError } from './http.js';
import { findPhoto } from './photos.js';

/**
 * Turns the model's raw JSON into a finished recipe: checks it, adds a photo and saves it to
 * the shared feed. Used by /api/generate and by /api/save (recipes written in the browser).
 */
export async function finishRecipe(text, { prompt, remixOf = null, onStage } = {}) {
  const raw = parseModelJson(text);
  let recipe = raw && normalizeRecipe({ ...raw, prompt, remixOf, createdAt: new Date().toISOString() });
  if (!recipe || recipe.ingredients.length < 2 || recipe.steps.length < 2) {
    throw new HttpError(422, 'That recipe came out of the oven a little burnt. Please try again.');
  }

  onStage?.('photo');
  const photo = await findPhoto(recipe.photoQuery, recipe.title);
  if (photo) recipe = { ...recipe, ...photo };

  if (databaseConfigured()) {
    onStage?.('saving');
    try {
      recipe = await insertRecipe(recipe);
    } catch (error) {
      console.error('Could not save recipe:', error);
    }
  }
  if (!recipe.id) recipe.id = `local-${Date.now().toString(36)}`;
  return recipe;
}
