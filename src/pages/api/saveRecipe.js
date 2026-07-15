import { Pool } from '@neondatabase/serverless';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { recipe } = req.body;
  
  if (!recipe) {
    return res.status(400).json({ error: 'Recipe data is required' });
  }

  try {
    const pool = new Pool({
      connectionString: process.env.POSTGRES_URL,
    });

    // Create the recipes table if it doesn't exist
    await pool.query(`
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
      );
    `);

    // Insert the recipe into the database
    const result = await pool.query(
      'INSERT INTO recipes (title, description, image, time, servings, difficulty, tags, ingredients, steps) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *',
      [
        recipe.title,
        recipe.description,
        recipe.image,
        recipe.time,
        recipe.servings,
        recipe.difficulty,
        recipe.tags,
        recipe.ingredients,
        recipe.steps,
      ]
    );

    await pool.end();

    return res.status(200).json({ success: true, recipe: result.rows[0] });
  } catch (error) {
    console.error('Error saving recipe:', error);
    return res.status(500).json({ error: 'Failed to save recipe' });
  }
}