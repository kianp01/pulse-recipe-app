import { Pool } from '@neondatabase/serverless';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const pool = new Pool({
      connectionString: process.env.POSTGRES_URL,
    });

    // Retrieve all recipes from the database
    const result = await pool.query('SELECT * FROM recipes ORDER BY created_at DESC');

    await pool.end();

    return res.status(200).json({ success: true, recipes: result.rows });
  } catch (error) {
    console.error('Error fetching recipes:', error);
    return res.status(500).json({ error: 'Failed to fetch recipes' });
  }
}