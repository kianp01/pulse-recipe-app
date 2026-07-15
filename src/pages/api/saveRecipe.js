import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { recipe } = req.body;
  
  if (!recipe) {
    return res.status(400).json({ error: 'Recipe data is required' });
  }

  try {
    // Save the recipe to Upstash Redis
    const recipeId = Date.now().toString();
    await redis.hset(`recipe:${recipeId}`, recipe);
    await redis.lpush('recipes', recipeId);
    
    return res.status(200).json({ success: true, recipe: { ...recipe, id: recipeId } });
  } catch (error) {
    console.error('Error saving recipe:', error);
    return res.status(500).json({ error: 'Failed to save recipe' });
  }
}