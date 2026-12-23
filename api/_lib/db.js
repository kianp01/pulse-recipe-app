import { neon } from '@neondatabase/serverless';
import { ingredientToText, normalizeRecipe } from '../../shared/recipe.js';

// Vercel's Neon integration can add its variables under a custom prefix (this project uses PULSE_DB_).
const DB_ENV_NAMES = ['DATABASE_URL', 'POSTGRES_URL', 'PULSE_DB_DATABASE_URL', 'PULSE_DB_POSTGRES_URL'];
const connectionString = () => DB_ENV_NAMES.map((name) => process.env[name]).find(Boolean) || '';

export function databaseConfigured() {
  return Boolean(connectionString());
}

let client;
function sql() {
  client ??= neon(connectionString());
  return client;
}

let schemaReady;
function ensureSchema() {
  schemaReady ??= (async () => {
    const q = sql();
    // The original columns are kept so existing rows (and anything else reading them) keep working.
    // The full recipe now lives in `data`.
    await q`
      CREATE TABLE IF NOT EXISTS recipes (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        image TEXT,
        time TEXT,
        servings INTEGER,
        difficulty TEXT,
        tags TEXT[],
        ingredients TEXT[],
        steps TEXT[],
        created_at TIMESTAMP DEFAULT NOW()
      )`;
    await q`ALTER TABLE recipes ADD COLUMN IF NOT EXISTS data JSONB`;
  })().catch((error) => {
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
}

function rowToRecipe(row) {
  const base = row.data && typeof row.data === 'object'
    ? row.data
    : {
        title: row.title,
        description: row.description,
        image: row.image,
        time: row.time,
        servings: row.servings,
        difficulty: row.difficulty,
        tags: row.tags,
        ingredients: row.ingredients,
        steps: row.steps,
      };
  return normalizeRecipe({ ...base, id: String(row.id), createdAt: row.created_at });
}

export async function listRecipes({ limit = 24, before } = {}) {
  await ensureSchema();
  const q = sql();
  const take = Math.min(Math.max(Number(limit) || 24, 1), 60);
  const cursor = Number(before);
  const rows = Number.isInteger(cursor) && cursor > 0
    ? await q`SELECT * FROM recipes WHERE id < ${cursor} ORDER BY id DESC LIMIT ${take + 1}`
    : await q`SELECT * FROM recipes ORDER BY id DESC LIMIT ${take + 1}`;
  return {
    recipes: rows.slice(0, take).map(rowToRecipe),
    hasMore: rows.length > take,
  };
}

export async function getRecipe(id) {
  if (!/^\d{1,12}$/.test(String(id))) return null;
  await ensureSchema();
  const rows = await sql()`SELECT * FROM recipes WHERE id = ${Number(id)} LIMIT 1`;
  return rows[0] ? rowToRecipe(rows[0]) : null;
}

export async function insertRecipe(recipe) {
  await ensureSchema();
  const { id: _id, createdAt: _createdAt, ...data } = recipe;
  const rows = await sql()`
    INSERT INTO recipes (title, description, image, time, servings, difficulty, tags, ingredients, steps, data)
    VALUES (
      ${recipe.title},
      ${recipe.description},
      ${recipe.image || null},
      ${recipe.totalMinutes != null ? `${recipe.totalMinutes} min` : null},
      ${recipe.servings},
      ${recipe.difficulty},
      ${[...recipe.diets, ...recipe.tags]},
      ${recipe.ingredients.map((i) => ingredientToText(i))},
      ${recipe.steps},
      ${JSON.stringify(data)}
    )
    RETURNING *`;
  return rowToRecipe(rows[0]);
}
