// Talks to Pollinations' free, keyless AI straight from the browser. Its anonymous tier answers
// one request at a time per network, so calling it from each cook's own browser gives everyone
// their own quota, instead of every visitor sharing the server's.
import { rateLimitWait, readChatDeltas, sleep } from '../../shared/chat-stream.js';

const ENDPOINT = 'https://text.pollinations.ai/openai';
const MODEL = 'openai-fast';
// Busy requests wait in Pollinations' queue (up to ~45 s) rather than being rejected.
const CONNECT_TIMEOUT_MS = 55_000;
// No response after this long means we're queued behind an earlier request.
const QUEUE_NOTICE_MS = 4_000;

// Pollinations asks browsers on localhost for a Turnstile (anti-bot) token, so in local
// development Pulse goes straight to the server, which calls Pollinations without an origin.
const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/;

/** The free AI couldn't help this time; callers fall back to the server. */
export class FreeAiError extends Error {
  constructor(message, waitMs = null) {
    super(message);
    this.name = 'FreeAiError';
    this.waitMs = waitMs;
  }
}

async function open(body, { signal, onWait, deadline }) {
  const attempt = new AbortController();
  const onAbort = () => attempt.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => attempt.abort(), Math.min(CONNECT_TIMEOUT_MS, Math.max(1_000, deadline - Date.now())));
  const queued = onWait ? setTimeout(() => onWait(null), QUEUE_NOTICE_MS) : null;
  const cleanup = () => signal?.removeEventListener('abort', onAbort);
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: attempt.signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new FreeAiError(`Pollinations ${response.status}: ${detail.slice(0, 200)}`, rateLimitWait(response.status, detail, response.headers.get('retry-after')));
    }
    return { response, attempt, cleanup };
  } catch (error) {
    cleanup();
    if (signal?.aborted || error instanceof FreeAiError) throw error;
    throw new FreeAiError(`Pollinations unreachable: ${error.message}`);
  } finally {
    clearTimeout(timer);
    clearTimeout(queued);
  }
}

/**
 * Streams text deltas from the free AI. Waits and retries when it says it's busy, within
 * budgetMs; throws FreeAiError if it can't produce an answer (so the caller can fall back).
 */
export async function* streamFreeAi({ messages, json = false, temperature = 0.7, maxTokens = 2000, signal, onWait, budgetMs = 70_000 }) {
  if (LOCAL_HOST.test(window.location.hostname)) throw new FreeAiError('Pollinations needs a Turnstile token on localhost.');
  const deadline = Date.now() + budgetMs;
  for (;;) {
    const body = {
      model: MODEL,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: true,
      // Pollinations caches identical requests; a fresh seed means "try again" gets a new answer.
      seed: Math.floor(Math.random() * 2 ** 31),
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    };

    let opened;
    try {
      opened = await open(body, { signal, onWait, deadline });
    } catch (error) {
      if (signal?.aborted) throw error;
      if (error.waitMs && Date.now() + error.waitMs + 5_000 < deadline) {
        onWait?.(error.waitMs);
        await sleep(error.waitMs + 500, signal);
        continue;
      }
      throw error;
    }

    let produced = false;
    try {
      for await (const text of readChatDeltas(opened.response, { onChunkError: (detail) => new FreeAiError(detail) })) {
        produced = true;
        yield text;
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      throw error instanceof FreeAiError ? error : new FreeAiError(error.message);
    } finally {
      opened.cleanup();
      if (!produced) opened.attempt.abort();
    }
    if (!produced) throw new FreeAiError('The free AI sent back an empty answer.');
    return;
  }
}

export function waitNotice(ms, what = 'order') {
  if (!ms) return `The free kitchen is busy. Your ${what} is in the queue and will start shortly.`;
  return `The free kitchen is busy. Your ${what} is next, in about ${Math.ceil(ms / 1000)} seconds.`;
}
