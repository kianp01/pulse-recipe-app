import { ChevronLeft, ChevronRight, ListChecks, Sun, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatIngredient, ingredientsForStep } from '../../shared/recipe.js';
import SaveButton from '../components/SaveButton.jsx';
import ServingsStepper from '../components/ServingsStepper.jsx';
import StepText from '../components/StepText.jsx';
import { useDocumentTitle, useWakeLock } from '../lib/hooks.js';
import { markCooked } from '../lib/library.js';
import { useRecipe } from '../lib/recipes.js';
import { goBack, recipePath } from '../lib/router.js';
import { EMPTY_CHECKS, checkedStore, servingsStore, setServings, toggleChecked } from '../lib/session.js';
import { useStore } from '../lib/store.js';
import { toast } from '../lib/toast.js';
import NotFound from './NotFound.jsx';

export default function CookMode({ id }) {
  const { recipe, status } = useRecipe(id);
  if (!recipe) {
    if (status === 'missing') return <NotFound title="That ticket’s gone missing." body="It may have been created on another device. Recipes are kept on the device that made them unless Pulse has a database connected." />;
    return <div className="cook" aria-busy="true" />;
  }
  return <CookSession recipe={recipe} />;
}

function CookSession({ recipe }) {
  useDocumentTitle(`Cooking: ${recipe.title}`);
  const awake = useWakeLock(true);
  const servings = useStore(servingsStore, (s) => s[recipe.id]) ?? recipe.servings;
  const checked = useStore(checkedStore, (c) => c[recipe.id]) ?? EMPTY_CHECKS;
  const factor = servings / recipe.servings;
  const stepCount = recipe.steps.length;
  const last = stepCount + 1; // 0 = gather ingredients, 1…n = steps, n+1 = finished
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [made, setMade] = useState(false);
  const stageRef = useRef(null);

  const go = useCallback((delta) => {
    const target = Math.max(0, Math.min(last, index + delta));
    if (target === index) return;
    setDirection(delta > 0 ? 1 : -1);
    setIndex(target);
  }, [index, last]);

  const exit = useCallback(() => goBack(recipePath(recipe.id)), [recipe.id]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest?.('input, textarea, select')) return;
      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault();
        go(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        go(-1);
      } else if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        exit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, exit]);

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 });
  }, [index]);

  // Swipe left/right to move between steps.
  const swipe = useRef(null);
  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse') return;
    swipe.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  const stepIngredients = useMemo(
    () => recipe.steps.map((step) => ingredientsForStep(step, recipe.ingredients)),
    [recipe],
  );

  const finish = () => {
    const count = markCooked(recipe);
    setMade(true);
    toast(count === 1 ? 'Added to your cooked recipes' : `That's ${count} times you've made this!`);
  };

  const gathered = recipe.ingredients.filter((_, i) => checked[i]).length;
  const nextLabel = index === 0 ? "Let's cook" : index === stepCount ? 'Finish' : 'Next';

  return (
    <div className="cook">
      <header className="cook__top">
        <button type="button" className="icon-btn" onClick={exit} aria-label="Exit cook mode">
          <X size={24} />
        </button>
        <div className="cook__title">{recipe.title}</div>
        <span className={`cook__awake ${awake ? 'is-on' : ''}`} title={awake ? 'Your screen will stay on while you cook' : undefined}>
          {awake && (
            <>
              <Sun size={16} aria-hidden="true" /> <span className="hide-mobile">Screen stays on</span>
            </>
          )}
        </span>
      </header>

      <div className="cook__progress" aria-hidden="true">
        {Array.from({ length: stepCount }, (_, i) => (
          <span key={i} className={i < index ? 'is-done' : ''} />
        ))}
      </div>

      <main
        className="cook__stage"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        <div key={index} className={`cook__slide ${direction > 0 ? 'from-right' : 'from-left'}`}>
          {index === 0 && (
            <section className="cook-gather" aria-labelledby="gather-title">
              <p className="cook-step__num">
                <ListChecks size={18} aria-hidden="true" /> Before you start
              </p>
              <h1 id="gather-title">Gather your ingredients</h1>
              <div className="cook-gather__servings">
                <ServingsStepper value={servings} onChange={(n) => setServings(recipe.id, n)} max={Math.max(24, recipe.servings * 4)} />
                <span className="muted">
                  {gathered} of {recipe.ingredients.length} ready
                </span>
              </div>
              <ul className="ingredient-list cook-gather__list">
                {recipe.ingredients.map((ing, i) => {
                  const f = formatIngredient(ing, factor);
                  return (
                    <li key={i}>
                      <label className={`ingredient ${checked[i] ? 'is-checked' : ''}`}>
                        <input type="checkbox" className="check" checked={Boolean(checked[i])} onChange={() => toggleChecked(recipe.id, i)} />
                        <span className="ingredient__qty">{f.amount}</span>
                        <span className="ingredient__name">
                          {f.name}
                          {f.note && <span className="ingredient__note">, {f.note}</span>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {index > 0 && index <= stepCount && (
            <section className="cook-step" aria-live="polite">
              <p className="cook-step__num">
                <span className="cook-step__numeral" aria-hidden="true">
                  {index}
                </span>
                <span>
                  Step {index} of {stepCount}
                </span>
              </p>
              <p className="cook-step__text">
                <StepText text={recipe.steps[index - 1]} stepNumber={index} recipe={recipe} />
              </p>
              {stepIngredients[index - 1].length > 0 && (
                <div className="cook-step__uses">
                  <h2>For this step</h2>
                  <ul>
                    {stepIngredients[index - 1].map((i) => {
                      const f = formatIngredient(recipe.ingredients[i], factor);
                      return (
                        <li key={i}>
                          {f.amount && <strong>{f.amount}</strong>} {f.name}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          )}

          {index === last && (
            <section className="cook-done">
              {made && (
                <div className="stamp stamp--served" aria-hidden="true">
                  Served
                </div>
              )}
              <h1>Bon appétit.</h1>
              <p className="muted">
                You just made <strong>{recipe.title}</strong>. Enjoy every bite.
              </p>
              <div className="cook-done__actions">
                {made ? (
                  <button type="button" className="btn btn-primary btn-lg" onClick={exit}>
                    Back to the recipe
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary btn-lg" onClick={finish}>
                    I made this
                  </button>
                )}
                <SaveButton recipe={recipe} variant="button" className="btn-lg" />
              </div>
            </section>
          )}
        </div>
      </main>

      <footer className="cook__nav">
        <button type="button" className="btn btn-outline btn-lg" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous step">
          <ChevronLeft size={20} /> <span className="hide-mobile">Back</span>
        </button>
        <span className="cook__count" aria-hidden="true">
          {index === 0 ? 'Prep' : index === last ? 'Done' : `${index} / ${stepCount}`}
        </span>
        {index < last ? (
          <button type="button" className="btn btn-primary btn-lg" onClick={() => go(1)}>
            {nextLabel} <ChevronRight size={20} />
          </button>
        ) : (
          <button type="button" className="btn btn-outline btn-lg" onClick={exit}>
            Close
          </button>
        )}
      </footer>
    </div>
  );
}
