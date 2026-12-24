// POST /api/generate
// Body: { prompt, maxMinutes?, servings?, preferences?, remix?: { recipe, instruction } }
// Streams newline-delimited JSON events:
//   { type: "stage", stage: "writing" | "photo" | "saving" }
//   { type: "delta", text }      raw model output, for live previews
//   { type: "done", recipe }
//   { type: "error", error }
import { normalizeRecipe, parseModelJson } from '../shared/recipe.js';
import { databaseConfigured, insertRecipe } from './_lib/db.js';
import { HttpError, cleanText, rateLimit, readJson, sendJson, startEventStream } from './_lib/http.js';
import { aiConfigured, streamChat } from './_lib/ai.js';
import { findPhoto } from './_lib/photos.js';
import { buildRecipeMessages } from './_lib/prompts.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });

  let body;
  try {
    body = await readJson(req);
  } catch {
    return sendJson(res, 400, { error: 'That request could not be read.' });
  }

  const prompt = cleanText(body.prompt, 600);
  const instruction = cleanText(body.remix?.instruction, 300);
  const baseRecipe = body.remix?.recipe && typeof body.remix.recipe === 'object' ? normalizeRecipe(body.remix.recipe) : null;
  const remix = baseRecipe && instruction && baseRecipe.ingredients.length ? { recipe: baseRecipe, instruction } : null;

  if (!prompt && !remix) return sendJson(res, 400, { error: 'Tell Pulse what you feel like cooking.' });
  if (!aiConfigured(req)) {
    return sendJson(res, 503, { error: 'No AI provider is available: check AI_PROVIDERS in the server environment.' });
  }
  if (!rateLimit(req, { name: 'generate', limit: 15, windowMs: 10 * 60_000 })) {
    return sendJson(res, 429, { error: "You're cooking up a storm! Give it a few minutes before creating another recipe." });
  }

  const send = startEventStream(res);
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) controller.abort();
  });

  try {
    send({ type: 'stage', stage: 'writing' });
    const messages = buildRecipeMessages({
      prompt,
      maxMinutes: body.maxMinutes,
      servings: body.servings,
      preferences: body.preferences,
      remix,
    });

    let text = '';
    for await (const delta of streamChat({
      req,
      messages,
      json: true,
      temperature: remix ? 0.6 : 0.8,
      maxTokens: 3000,
      signal: controller.signal,
      budgetMs: 70_000,
      onWait: (ms) =>
        send({
          type: 'notice',
          text: ms
            ? `The free kitchen is busy. Your order is next, in about ${Math.ceil(ms / 1000)} seconds.`
            : 'The free kitchen is busy. Your order is in the queue and will start printing shortly.',
        }),
    })) {
      text += delta;
      send({ type: 'delta', text: delta });
    }

    const raw = parseModelJson(text);
    let recipe = raw && normalizeRecipe({
      ...raw,
      prompt: remix ? instruction : prompt,
      remixOf: remix ? { id: body.remix.recipe.id, title: baseRecipe.title } : null,
      createdAt: new Date().toISOString(),
    });
    if (!recipe || recipe.ingredients.length < 2 || recipe.steps.length < 2) {
      throw new HttpError(502, 'That recipe came out of the oven a little burnt. Please try again.');
    }

    send({ type: 'stage', stage: 'photo' });
    const photo = await findPhoto(recipe.photoQuery, recipe.title);
    if (photo) recipe = { ...recipe, ...photo };

    if (databaseConfigured()) {
      send({ type: 'stage', stage: 'saving' });
      try {
        recipe = await insertRecipe(recipe);
      } catch (error) {
        console.error('Could not save recipe:', error);
      }
    }
    if (!recipe.id) recipe.id = `local-${Date.now().toString(36)}`;

    send({ type: 'done', recipe });
  } catch (error) {
    if (controller.signal.aborted) return res.end();
    console.error('Generation failed:', error);
    send({
      type: 'error',
      error: error instanceof HttpError ? error.message : 'Something went wrong in the kitchen. Please try again.',
    });
  }
  res.end();
}
