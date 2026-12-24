import { ArrowUp, MessageCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildAskMessages } from '../../shared/prompts.js';
import { streamEvents } from '../lib/api.js';
import { FreeAiError, streamFreeAi, waitNotice } from '../lib/freeAi.js';
import RichText from './RichText.jsx';

const BORING = /\b(salt|pepper|water|oil|ice)\b/i;

function suggestionsFor(recipe) {
  const star = recipe.ingredients.find((i) => i.aisle !== 'spices' && !BORING.test(i.name) && i.name.length < 30) || recipe.ingredients[0];
  const list = [];
  if (star) list.push(`What can I use instead of ${star.name.toLowerCase()}?`);
  list.push('Can I make this ahead?', 'What should I serve with it?', 'How do I store leftovers?');
  return list;
}

export default function AskPulse({ recipe }) {
  const [thread, setThread] = useState([]);
  const [question, setQuestion] = useState('');
  const controllerRef = useRef(null);
  const busy = thread.some((t) => t.status === 'streaming');
  const suggestions = useMemo(() => suggestionsFor(recipe), [recipe]);

  useEffect(() => () => controllerRef.current?.abort(), []);
  useEffect(() => {
    // New recipe, new conversation.
    controllerRef.current?.abort();
    setThread([]);
  }, [recipe.id]);

  const update = (index, patch) => setThread((t) => t.map((turn, i) => (i === index ? { ...turn, ...patch(turn) } : turn)));

  const ask = async (text) => {
    const q = text.trim();
    if (!q || busy) return;
    setQuestion('');
    const history = thread.filter((t) => t.status === 'done').map((t) => ({ question: t.q, answer: t.a }));
    const index = thread.length;
    setThread((t) => [...t, { q, a: '', status: 'streaming' }]);
    const controller = new AbortController();
    controllerRef.current = controller;
    const append = (text) => update(index, (turn) => ({ a: turn.a + text, notice: null }));
    try {
      let answered = false;
      try {
        // Ask the free AI straight from the browser, so each cook has their own quota.
        for await (const text of streamFreeAi({
          messages: buildAskMessages({ recipe, question: q.slice(0, 300), history }),
          temperature: 0.4,
          maxTokens: 500,
          signal: controller.signal,
          budgetMs: 60_000,
          onWait: (ms) => update(index, () => ({ notice: waitNotice(ms, 'question') })),
        })) {
          answered = true;
          append(text);
        }
      } catch (error) {
        if (answered || !(error instanceof FreeAiError)) throw error;
        console.warn('Free AI unavailable in the browser, asking the server instead:', error.message);
      }
      if (!answered) {
        await streamEvents('/api/ask', { recipe, question: q, history }, {
          signal: controller.signal,
          onEvent: (event) => {
            if (event.type === 'notice') update(index, () => ({ notice: event.text }));
            if (event.type === 'delta') append(event.text);
          },
        });
      }
      update(index, () => ({ status: 'done' }));
    } catch (error) {
      if (error.name === 'AbortError') return;
      update(index, () => ({ status: 'error', a: error.message }));
    }
  };

  return (
    <section className="ask" aria-labelledby="ask-title">
      <div className="ask__head">
        <span className="ask__icon" aria-hidden="true">
          <MessageCircle size={20} />
        </span>
        <div>
          <h2 id="ask-title">Ask Pulse</h2>
          <p className="muted">Out of something? Not sure about a step? Ask about this recipe.</p>
        </div>
      </div>

      {thread.length > 0 && (
        <div className="ask__thread">
          {thread.map((turn, i) => (
            <div key={i} className="ask__turn">
              <p className="ask__q">{turn.q}</p>
              <div className={`ask__a ${turn.status === 'error' ? 'is-error' : ''}`}>
                {turn.a ? (
                  <RichText text={turn.a} />
                ) : turn.notice ? (
                  <p className="ask__notice" role="status">
                    {turn.notice}
                  </p>
                ) : (
                  <span className="typing" aria-label="Pulse is typing">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {thread.length === 0 && (
        <div className="ask__suggestions">
          {suggestions.map((s) => (
            <button key={s} type="button" className="chip" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className="ask__form"
        onSubmit={(event) => {
          event.preventDefault();
          ask(question);
        }}
      >
        <input
          className="field"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="e.g. Can I use frozen spinach?"
          maxLength={300}
          aria-label="Your question"
        />
        <button type="submit" className="btn btn-ink" disabled={busy || !question.trim()} aria-label="Ask">
          <ArrowUp size={18} />
        </button>
      </form>
    </section>
  );
}
