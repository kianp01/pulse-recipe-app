import { Pencil, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatIngredient, normalizeRecipe } from '../../shared/recipe.js';
import { startNewRecipe } from '../lib/compose.js';
import { formatMinutes, ticketTime } from '../lib/format.js';
import { cancelGeneration, generationStore, retryGeneration } from '../lib/generation.js';
import { useDocumentTitle } from '../lib/hooks.js';
import { goBack, navigate, recipePath } from '../lib/router.js';
import { useStore } from '../lib/store.js';

// The signature moment: the recipe prints out like a kitchen order ticket as the model
// writes it, then gets stamped "order up" and opens.

const STAGES = [
  { id: 'writing', label: 'Writing it up' },
  { id: 'photo', label: 'Plating' },
  { id: 'saving', label: 'To the pass' },
];

const WAITING_LINES = ['Heating the pans…', 'Checking the walk-in…', 'Sharpening knives…', 'Tasting for salt…'];

function WaitingLine() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % WAITING_LINES.length), 1300);
    return () => clearInterval(id);
  }, []);
  return <p className="ticket__waiting">{WAITING_LINES[i]}</p>;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Keep the print head in view while the ticket grows, unless the reader has scrolled away. */
function useFollow(dep) {
  const ref = useRef(null);
  const userMoved = useRef(false);
  useEffect(() => {
    const stop = () => {
      userMoved.current = true;
    };
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchmove', stop, { passive: true });
    return () => {
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
    };
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || userMoved.current) return;
    const { bottom } = el.getBoundingClientRect();
    if (bottom > window.innerHeight - 24) {
      window.scrollBy({ top: bottom - window.innerHeight + 120, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  }, [dep]);
  return ref;
}

export default function Generating() {
  const gen = useStore(generationStore);
  useDocumentTitle(gen.status === 'error' ? 'Order 86’d' : gen.status === 'done' ? 'Order up' : 'Printing your recipe');

  useEffect(() => {
    if (gen.status === 'idle') navigate('/', { replace: true, transition: false });
    if (gen.status === 'done' && gen.recipe) {
      const id = setTimeout(
        () => navigate(recipePath(gen.recipe.id), { replace: true }),
        reducedMotion() ? 250 : 1150,
      );
      return () => clearTimeout(id);
    }
    return undefined;
  }, [gen.status, gen.recipe]);

  const preview = useMemo(() => (gen.preview ? normalizeRecipe(gen.preview) : null), [gen.preview]);
  const raw = gen.preview || {};
  const followRef = useFollow(gen.preview);

  const request = gen.request || {};
  const failed = gen.status === 'error';
  const done = gen.status === 'done';
  const stageIndex = done ? STAGES.length : STAGES.findIndex((s) => s.id === gen.stage);
  const title = typeof raw.title === 'string' ? raw.title : '';
  const hasTime = raw.prep_minutes != null || raw.cook_minutes != null;
  const meta = preview
    ? [
        raw.cuisine && preview.cuisine,
        hasTime && preview.totalMinutes != null && formatMinutes(preview.totalMinutes),
        raw.servings != null && `serves ${preview.servings}`,
        raw.difficulty && preview.difficulty.toLowerCase(),
      ].filter(Boolean)
    : [];

  return (
    <div className="pass">
      <div className="container pass__inner">
        <aside className="pass__side">
          <p className="pass__label">{request.remix ? 'Remix order' : 'New order'}</p>
          {failed ? (
            <>
              <h1 className="pass__title">This order got 86&rsquo;d.</h1>
              <p className="pass__note">{gen.error}</p>
              <div className="pass__actions">
                <button type="button" className="btn btn-primary" onClick={retryGeneration}>
                  <RotateCcw size={18} aria-hidden="true" /> Fire it again
                </button>
                <button
                  type="button"
                  className="btn btn-on-dark"
                  onClick={() => {
                    cancelGeneration();
                    startNewRecipe();
                  }}
                >
                  <Pencil size={18} aria-hidden="true" /> Change the order
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="pass__title">{done ? 'Order up.' : 'Printing your recipe.'}</h1>
              {gen.notice && !done && (
                <p className="pass__notice" role="status">
                  {gen.notice}
                </p>
              )}
              <ol className="pass__stages" aria-label="Progress">
                {STAGES.map((stage, i) => {
                  const state = i < stageIndex ? 'done' : i === stageIndex ? 'active' : 'pending';
                  return (
                    <li key={stage.id} className={`is-${state}`}>
                      <span aria-hidden="true" />
                      {stage.label}
                      <span className="visually-hidden">{state === 'done' ? ' (done)' : state === 'active' ? ' (in progress)' : ''}</span>
                    </li>
                  );
                })}
              </ol>
              {!done && (
                <button
                  type="button"
                  className="btn btn-on-dark btn-sm"
                  onClick={() => {
                    cancelGeneration();
                    goBack('/');
                  }}
                >
                  <X size={16} aria-hidden="true" /> Cancel order
                </button>
              )}
            </>
          )}
        </aside>

        <div className="printer">
          <div className="printer__slot" aria-hidden="true" />
          <article className={`ticket ticket--print ${done ? 'is-done' : ''}`} aria-live="polite" aria-busy={!done && !failed}>
            <div className="ticket__head">
              <span>Pulse kitchen</span>
              <span>Order №{String(gen.orderNumber || 1).padStart(3, '0')}</span>
            </div>
            <p className="ticket__time">{ticketTime(new Date(gen.startedAt || Date.now()))}</p>
            <hr className="ticket__rule" />
            <p className="ticket__request">
              {request.remix ? (
                <>
                  {request.remix.recipe.title}
                  <br />
                  &rarr; {request.remix.label.toLowerCase()}
                </>
              ) : (
                <>&ldquo;{request.prompt}&rdquo;</>
              )}
            </p>
            <hr className="ticket__rule" />

            {title ? <h2 className="ticket__title">{title}</h2> : !failed && <WaitingLine />}
            {meta.length > 0 && <p className="ticket__meta print-line">{meta.join(' · ')}</p>}
            {raw.description && <p className="ticket__desc">{raw.description}</p>}

            {preview?.ingredients.length > 0 && (
              <>
                <hr className="ticket__rule" />
                <ul className="ticket__items">
                  {preview.ingredients.map((ing, i) => {
                    const f = formatIngredient(ing);
                    return (
                      <li key={i} className="print-line">
                        <span className="ticket__qty">{f.amount || '·'}</span>
                        <span>{f.name}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {preview?.steps.length > 0 && (
              <>
                <hr className="ticket__rule" />
                <ol className="ticket__steps">
                  {preview.steps.map((step, i) => (
                    <li key={i} className="print-line">
                      {step}
                    </li>
                  ))}
                </ol>
              </>
            )}

            {!done && !failed && <span className="ticket__cursor" ref={followRef} aria-hidden="true" />}
            {done && (
              <div className="stamp" aria-hidden="true">
                Order up
              </div>
            )}
            {failed && (
              <div className="stamp stamp--void" aria-hidden="true">
                86&rsquo;d
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
