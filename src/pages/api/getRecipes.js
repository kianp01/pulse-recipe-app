import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Retrieve all recipe IDs from Upstash Redis
    const recipeIds = await redis.lrange('recipes', 0, -1);
    
    // Fetch each recipe by ID
    const recipes = await Promise.all(
      recipeIds.map(async (id) => {
        const recipe = await redis.hgetall(`recipe:${id}`);
        return { id, ...recipe };
      })
    );

    return res.status(200).json({ success: true, recipes });
  } catch (error) {
    console.error('Error fetching recipes:', error);
    return res.status(500).json({ error: 'Failed to fetch recipes' });
  }
}