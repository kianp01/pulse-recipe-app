// GET /api/recipes            → newest community recipes ({ recipes, hasMore })
// GET /api/recipes?before=42  → the page after recipe 42
// GET /api/recipes?id=42      → one recipe ({ recipe })
import { databaseConfigured, getRecipe, listRecipes } from './_lib/db.js';
import { getQuery, sendJson } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });

  const { id, before, limit } = getQuery(req);
  if (!databaseConfigured()) {
    // Pulse still works without a database: recipes are kept on the device instead.
    if (id) return sendJson(res, 404, { error: 'Recipe not found' });
    return sendJson(res, 200, { recipes: [], hasMore: false, persistent: false });
  }

  try {
    if (id) {
      const recipe = await getRecipe(id);
      if (!recipe) return sendJson(res, 404, { error: 'Recipe not found' });
      return sendJson(res, 200, { recipe }, { cache: 'public, s-maxage=3600, stale-while-revalidate=86400' });
    }
    const page = await listRecipes({ limit, before });
    return sendJson(res, 200, { ...page, persistent: true }, { cache: 'public, s-maxage=5, stale-while-revalidate=60' });
  } catch (error) {
    console.error('Failed to load recipes:', error);
    return sendJson(res, 500, { error: 'Could not load recipes right now.' });
  }
}
