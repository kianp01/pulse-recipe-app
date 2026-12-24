// POST /api/ask   Body: { recipe, question, history? }
// Streams newline-delimited JSON: { type: "delta", text } … { type: "done" } | { type: "error", error }
import { normalizeRecipe } from '../shared/recipe.js';
import { HttpError, cleanText, rateLimit, readJson, sendJson, startEventStream } from './_lib/http.js';
import { aiConfigured, streamChat } from './_lib/ai.js';
import { buildAskMessages } from '../shared/prompts.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });

  let body;
  try {
    body = await readJson(req);
  } catch {
    return sendJson(res, 400, { error: 'That request could not be read.' });
  }

  const question = cleanText(body.question, 300);
  const recipe = body.recipe && typeof body.recipe === 'object' ? normalizeRecipe(body.recipe) : null;
  if (!question || !recipe) return sendJson(res, 400, { error: 'Ask a question about a recipe.' });
  if (!aiConfigured(req)) {
    return sendJson(res, 503, { error: 'No AI provider is available: check AI_PROVIDERS in the server environment.' });
  }
  if (!rateLimit(req, { name: 'ask', limit: 40, windowMs: 10 * 60_000 })) {
    return sendJson(res, 429, { error: 'Lots of questions! Give it a minute and ask again.' });
  }

  const send = startEventStream(res);
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) controller.abort();
  });

  try {
    for await (const delta of streamChat({
      req,
      messages: buildAskMessages({ recipe, question, history: body.history }),
      temperature: 0.4,
      maxTokens: 500,
      signal: controller.signal,
      budgetMs: 45_000,
      onWait: (ms) =>
        send({
          type: 'notice',
          text: ms ? `The free kitchen is busy. Answering in about ${Math.ceil(ms / 1000)} seconds…` : 'The free kitchen is busy. Your question is in the queue…',
        }),
    })) {
      send({ type: 'delta', text: delta });
    }
    send({ type: 'done' });
  } catch (error) {
    if (controller.signal.aborted) return res.end();
    console.error('Ask failed:', error);
    send({ type: 'error', error: error instanceof HttpError ? error.message : 'Could not get an answer. Please try again.' });
  }
  res.end();
}
