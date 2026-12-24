import { HttpError } from './http.js';

// Pulse talks to OpenAI-compatible chat APIs, trying each provider in turn until one starts
// answering:
//
//   pollinations  Pollinations' anonymous tier. Free, no key and no sign-up, but limited to about
//                 one reply every 45 seconds per network. When it asks us to wait a little, Pulse
//                 waits and retries rather than failing.
//   gateway       Vercel AI Gateway with a free model. On Vercel the project's own OIDC token
//                 authenticates it (no key), but Vercel only releases free credit once the team
//                 has a card on file. Locally, set AI_GATEWAY_API_KEY or run `vercel env pull`.
//   mistral       Used only when MISTRAL_API_KEY is set.
//
// AI_PROVIDERS (e.g. "gateway,pollinations") overrides the order.

const PROVIDERS = {
  gateway: {
    name: 'Vercel AI Gateway',
    url: () => 'https://ai-gateway.vercel.sh/v1/chat/completions',
    token: (req) => process.env.AI_GATEWAY_API_KEY || req?.headers?.['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN,
    keyless: false,
    model: () => process.env.AI_GATEWAY_MODEL || 'nvidia/nemotron-3.5-lightning-free',
  },
  pollinations: {
    name: 'Pollinations',
    url: () => 'https://text.pollinations.ai/openai',
    token: () => process.env.POLLINATIONS_API_KEY,
    keyless: true,
    model: () => process.env.POLLINATIONS_MODEL || 'openai-fast',
    // The anonymous tier answers one request at a time per network and queues the rest
    // (up to ~45 s) instead of rejecting them, so give it time before moving on.
    connectTimeoutMs: 55_000,
    // Pollinations caches identical requests; a fresh seed means "try again" gets a new recipe.
    extraBody: () => ({ seed: Math.floor(Math.random() * 2 ** 31) }),
  },
  mistral: {
    name: 'Mistral',
    // MISTRAL_BASE_URL lets you point at a proxy or a local mock.
    url: () => `${(process.env.MISTRAL_BASE_URL || 'https://api.mistral.ai').replace(/\/+$/, '')}/v1/chat/completions`,
    token: () => process.env.MISTRAL_API_KEY,
    keyless: false,
    model: () => process.env.MISTRAL_MODEL || 'mistral-small-2603',
  },
};

const DEFAULT_ORDER = ['pollinations', 'gateway', 'mistral'];
// How long to wait for a provider to start responding before moving on to the next one.
const CONNECT_TIMEOUT_MS = 20_000;
// When a keyless provider hasn't answered after this long, we're probably queued behind someone.
const QUEUE_NOTICE_MS = 4_000;
// "Your previous request is still running" carries no wait time; check back after this long.
const BUSY_RETRY_MS = 6_000;

function providerChain(req) {
  const order = (process.env.AI_PROVIDERS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((id) => PROVIDERS[id]);
  return (order.length ? order : DEFAULT_ORDER)
    .map((id) => ({ id, ...PROVIDERS[id], key: PROVIDERS[id].token(req) || '' }))
    .filter((p) => p.keyless || p.key);
}

export function aiConfigured(req) {
  return providerChain(req).length > 0;
}

/** Turns a provider's error response into something worth showing a cook. */
function providerError(provider, status, detail, retryAfterHeader) {
  console.error(`${provider.name} error ${status}: ${detail.slice(0, 500)}`);
  if (status === 429 || /FREE_LIMIT|rate.?limit/i.test(detail)) {
    const error = new HttpError(429, 'The free kitchen is slammed right now. Give it a minute and try again.');
    // Pollinations says "Retry after 20s"; others use the Retry-After header.
    const seconds = Number(retryAfterHeader) || Number(/retry after (\d+)\s*s/i.exec(detail)?.[1]);
    error.retryAfterMs = seconds > 0 ? seconds * 1000 : BUSY_RETRY_MS;
    return error;
  }
  if (status === 401 || status === 403) return new HttpError(502, `The AI kitchen rejected our credentials (${provider.name}).`);
  if (status === 402) return new HttpError(503, `The kitchen is closed: ${provider.name} wants payment for this request.`);
  return new HttpError(502, 'Could not reach the AI kitchen. Please try again.');
}

async function openStream(provider, { messages, json, temperature, maxTokens, signal, onWait, deadline }) {
  const attempt = new AbortController();
  const onAbort = () => attempt.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timeout = Math.min(provider.connectTimeoutMs || CONNECT_TIMEOUT_MS, Math.max(1_000, deadline - Date.now()));
  const timer = setTimeout(() => attempt.abort(), timeout);
  const queued = provider.keyless && onWait ? setTimeout(() => onWait(null), QUEUE_NOTICE_MS) : null;
  try {
    const response = await fetch(provider.url(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(provider.key ? { Authorization: `Bearer ${provider.key}` } : {}),
      },
      body: JSON.stringify({
        model: provider.model(),
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: true,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
        ...provider.extraBody?.(),
      }),
      signal: attempt.signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw providerError(provider, response.status, detail, response.headers.get('retry-after'));
    }
    return { response, cleanup: () => signal?.removeEventListener('abort', onAbort), attempt };
  } catch (error) {
    signal?.removeEventListener('abort', onAbort);
    if (signal?.aborted) throw error;
    if (error instanceof HttpError) throw error;
    console.error(`${provider.name} unreachable:`, error?.message || error);
    throw new HttpError(502, 'Could not reach the AI kitchen. Please try again.');
  } finally {
    clearTimeout(timer);
    clearTimeout(queued);
  }
}

/** Reads an OpenAI-style server-sent event stream, yielding the text deltas. */
async function* readDeltas(provider, response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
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
      if (chunk.error) throw providerError(provider, 502, JSON.stringify(chunk.error));
      const content = chunk.choices?.[0]?.delta?.content;
      if (typeof content === 'string' && content) yield content;
      else if (Array.isArray(content)) {
        const text = content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
        if (text) yield text;
      }
    }
  }
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason || new Error('aborted'));
      },
      { once: true },
    );
  });
}

/** Streams from one provider. Resolves to true if it produced text; throws if it failed before that. */
async function* streamFrom(provider, options) {
  const opened = await openStream(provider, options);
  let produced = false;
  try {
    for await (const text of readDeltas(provider, opened.response)) {
      produced = true;
      yield text;
    }
  } catch (error) {
    if (produced) throw error;
    throw Object.assign(error, { beforeOutput: true });
  } finally {
    opened.cleanup();
    if (!produced) opened.attempt.abort();
  }
  if (!produced) {
    console.error(`${provider.name} returned an empty answer`);
    throw Object.assign(new HttpError(502, 'The AI kitchen sent back an empty plate. Please try again.'), { beforeOutput: true });
  }
}

/**
 * Streams text deltas from the first provider that answers. A provider that fails before
 * producing any text hands over to the next one; once text has been streamed, errors surface.
 * If every provider fails and one of them only asked us to wait, Pulse waits and tries that one
 * again. budgetMs bounds all the waiting and queueing before the answer starts, so the function
 * keeps enough time to stream it. onWait(ms | null) lets the caller tell the cook.
 */
export async function* streamChat({ req, messages, json = false, temperature = 0.7, maxTokens = 2000, signal, budgetMs = 30_000, onWait }) {
  const chain = providerChain(req);
  if (!chain.length) throw new HttpError(503, 'No AI provider is available: check AI_PROVIDERS in the server environment.');
  const deadline = Date.now() + budgetMs;
  const options = { messages, json, temperature, maxTokens, signal, onWait, deadline };
  const errors = [];
  let retry = null;

  // Yields from one provider; returns true on success, false if it failed before any output.
  async function* attempt(provider) {
    let produced = false;
    try {
      for await (const text of streamFrom(provider, options)) {
        produced = true;
        yield text;
      }
      return true;
    } catch (error) {
      if (produced || signal?.aborted) throw error;
      errors.push(error);
      retry = error.retryAfterMs ? { provider, waitMs: error.retryAfterMs } : retry;
      return false;
    }
  }

  for (const provider of chain) {
    if (yield* attempt(provider)) return;
  }
  while (retry && Date.now() + retry.waitMs + 5_000 < deadline) {
    const { provider, waitMs } = retry;
    retry = null;
    console.log(`Waiting ${waitMs} ms for ${provider.name}`);
    onWait?.(waitMs);
    await sleep(waitMs + 500, signal);
    if (yield* attempt(provider)) return;
  }
  // Report the most useful failure: "busy, try again" beats an unrelated provider's complaint.
  throw errors.findLast((e) => e.status === 429) || errors[0];
}
