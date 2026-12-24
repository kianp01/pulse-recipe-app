// Helpers for OpenAI-compatible chat streams, used by the server and the browser.

/** Reads a server-sent event stream and yields the text deltas. */
export async function* readChatDeltas(response, { onChunkError } = {}) {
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
      if (chunk.error) {
        const detail = JSON.stringify(chunk.error);
        throw onChunkError ? onChunkError(detail) : new Error(detail);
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

// "Your previous request is still running" carries no wait time; check back after this long.
export const BUSY_RETRY_MS = 6_000;

/**
 * If a response means "busy, come back later", how long to wait (ms); otherwise null.
 * Pollinations says "Retry after 20s" in the body; others use the Retry-After header.
 */
export function rateLimitWait(status, detail = '', retryAfterHeader = null) {
  if (status !== 429 && !/FREE_LIMIT|RATE_LIMITED|rate.?limit/i.test(detail)) return null;
  const seconds = Number(retryAfterHeader) || Number(/retry after (\d+)\s*s/i.exec(detail)?.[1]);
  return seconds > 0 ? seconds * 1000 : BUSY_RETRY_MS;
}

export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason || new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}
