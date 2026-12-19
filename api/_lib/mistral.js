import { HttpError } from './http.js';

// MISTRAL_BASE_URL lets you point at a proxy or a local mock; it defaults to Mistral's API.
const baseUrl = () => (process.env.MISTRAL_BASE_URL || 'https://api.mistral.ai').replace(/\/+$/, '');

export function mistralConfigured() {
  return Boolean(process.env.MISTRAL_API_KEY);
}

/** Streams text deltas from Mistral's chat completions API. */
export async function* streamChat({ messages, json = false, temperature = 0.7, maxTokens = 2000, signal }) {
  const key = process.env.MISTRAL_API_KEY;
  if (!key) throw new HttpError(503, 'Recipe generation is not set up yet: add MISTRAL_API_KEY to the server environment.');

  const response = await fetch(`${baseUrl()}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: process.env.MISTRAL_MODEL || 'mistral-small-2603',
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: true,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error(`Mistral API error ${response.status}: ${detail.slice(0, 500)}`);
    if (response.status === 401) throw new HttpError(502, 'The AI kitchen rejected our credentials (check MISTRAL_API_KEY).');
    if (response.status === 402) {
      throw new HttpError(503, 'The kitchen is closed: the Mistral account behind Pulse has no active API plan yet.');
    }
    if (response.status === 429) throw new HttpError(429, 'The AI kitchen is slammed right now. Give it a few seconds and try again.');
    if (/model/i.test(detail) && response.status < 500) {
      throw new HttpError(502, 'The configured Mistral model was not accepted (check MISTRAL_MODEL).');
    }
    throw new HttpError(502, 'Could not reach the AI kitchen. Please try again.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline;
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') return;
      let chunk;
      try {
        chunk = JSON.parse(payload);
      } catch {
        continue;
      }
      const content = chunk.choices?.[0]?.delta?.content;
      if (typeof content === 'string' && content) yield content;
      else if (Array.isArray(content)) {
        const text = content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
        if (text) yield text;
      }
    }
  }
}
