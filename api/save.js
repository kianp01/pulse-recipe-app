// POST /api/save   Body: { text, prompt?, remixOf?: { id, title } }
// The browser writes recipes with the free AI itself, so every cook gets their own quota. This
// endpoint checks what it wrote, adds a photo and saves it to the shared feed.
// Responds { recipe } or { error }.
import { cleanText, HttpError, rateLimit, readJson, sendJson } from './_lib/http.js';
import { finishRecipe } from './_lib/finish.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });

  let body;
  try {
    body = await readJson(req);
  } catch {
    return sendJson(res, 400, { error: 'That request could not be read.' });
  }

  const text = typeof body.text === 'string' ? body.text.slice(0, 30_000) : '';
  if (!text) return sendJson(res, 400, { error: 'There was no recipe to save.' });
  if (!rateLimit(req, { name: 'save', limit: 20, windowMs: 10 * 60_000 })) {
    return sendJson(res, 429, { error: "You're cooking up a storm! Give it a few minutes before creating another recipe." });
  }

  const remixId = cleanText(String(body.remixOf?.id ?? ''), 60);
  const remixTitle = cleanText(body.remixOf?.title, 120);
  try {
    const recipe = await finishRecipe(text, {
      prompt: cleanText(body.prompt, 600),
      remixOf: remixId && remixTitle ? { id: remixId, title: remixTitle } : null,
    });
    return sendJson(res, 200, { recipe });
  } catch (error) {
    if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message });
    console.error('Save failed:', error);
    return sendJson(res, 500, { error: 'Something went wrong in the kitchen. Please try again.' });
  }
}
