const OFFLINE_MESSAGE = "Pulse's kitchen isn't reachable right now. Check your connection and try again.";

async function errorMessage(response) {
  try {
    const data = await response.json();
    if (data?.error) return data.error;
  } catch {
    /* not JSON */
  }
  return response.status === 404 ? OFFLINE_MESSAGE : `Something went wrong (error ${response.status}).`;
}

async function* readNdjson(response) {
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
      if (line) yield JSON.parse(line);
    }
  }
  if (buffer.trim()) yield JSON.parse(buffer);
}

/** POST to a streaming endpoint and hand each event to `onEvent`. Throws on error events. */
export async function streamEvents(path, body, { signal, onEvent }) {
  let response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(OFFLINE_MESSAGE);
  }
  if (!response.ok) throw new Error(await errorMessage(response));
  if (!(response.headers.get('content-type') || '').includes('ndjson')) throw new Error(OFFLINE_MESSAGE);

  let finished = false;
  for await (const event of readNdjson(response)) {
    if (event.type === 'error') throw new Error(event.error);
    if (event.type === 'done') finished = true;
    onEvent(event);
  }
  if (!finished) throw new Error('The connection dropped before Pulse finished. Please try again.');
}

export async function fetchFeed({ before } = {}) {
  const response = await fetch(`/api/recipes${before ? `?before=${encodeURIComponent(before)}` : ''}`);
  if (!response.ok || !(response.headers.get('content-type') || '').includes('json')) {
    throw new Error(await errorMessage(response));
  }
  return response.json();
}

export async function fetchRecipe(id) {
  const response = await fetch(`/api/recipes?id=${encodeURIComponent(id)}`);
  if (!response.ok || !(response.headers.get('content-type') || '').includes('json')) {
    throw new Error(await errorMessage(response));
  }
  return (await response.json()).recipe;
}

/** Hands a recipe the browser wrote to the server to check, illustrate and save. */
export async function saveGenerated(body, { signal } = {}) {
  let response;
  try {
    response = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw Object.assign(new Error(OFFLINE_MESSAGE), { status: 0 });
  }
  const isJson = (response.headers.get('content-type') || '').includes('json');
  if (!response.ok || !isJson) {
    throw Object.assign(new Error(isJson ? await errorMessage(response) : OFFLINE_MESSAGE), { status: isJson ? response.status : 0 });
  }
  return (await response.json()).recipe;
}
