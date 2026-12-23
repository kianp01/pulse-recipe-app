import {
  ArrowLeft, ChefHat, Clock, Flame, Gauge, Lightbulb, Play, Printer, Share2, ShoppingBasket, Users, Wand2,
} from 'lucide-react';
import { useState } from 'react';
import { DIETS, formatIngredient, ingredientToText } from '../../shared/recipe.js';
import AskPulse from '../components/AskPulse.jsx';
import Link from '../components/Link.jsx';
import RecipeCover from '../components/RecipeCover.jsx';
import RemixPanel from '../components/RemixPanel.jsx';
import SaveButton from '../components/SaveButton.jsx';
import ServingsStepper from '../components/ServingsStepper.jsx';
import StepText from '../components/StepText.jsx';
import { formatMinutes, relativeTime } from '../lib/format.js';
import { useDocumentTitle } from '../lib/hooks.js';
import { addRecipeToGroceries, cookedStore } from '../lib/library.js';
import { useRecipe } from '../lib/recipes.js';
import { goBack, navigate, recipePath } from '../lib/router.js';
import { EMPTY_CHECKS, checkedStore, servingsStore, setServings, toggleChecked } from '../lib/session.js';
import { useStore } from '../lib/store.js';
import { toast } from '../lib/toast.js';
import NotFound from './NotFound.jsx';

const dietLabel = Object.fromEntries(DIETS.map((d) => [d.id, d.label]));
const isShareable = (id) => /^\d+$/.test(id) || id.startsWith('seed-');

function recipeAsText(recipe, factor = 1) {
  return [
    recipe.title,
    recipe.description,
    '',
    'Ingredients',
    ...recipe.ingredients.map((i) => `• ${ingredientToText(i, factor)}`),
    '',
    'Method',
    ...recipe.steps.map((s, n) => `${n + 1}. ${s}`),
    '',
    'Made with Pulse',
  ].join('\n');
}

async function shareRecipe(recipe) {
  const url = isShareable(recipe.id) ? `${window.location.origin}${recipePath(recipe.id)}` : null;
  const text = url ? recipe.description : recipeAsText(recipe);
  if (navigator.share) {
    try {
      await navigator.share({ title: recipe.title, text, ...(url ? { url } : {}) });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url || text);
    toast(url ? 'Link copied. Send it to someone hungry!' : 'Recipe copied to your clipboard');
  } catch {
    toast("Couldn't access the clipboard");
  }
}

export default function RecipeView({ id }) {
  const { recipe, status } = useRecipe(id);
  useDocumentTitle(recipe?.title);

  if (!recipe) {
    if (status === 'missing') return <NotFound title="That ticket’s gone missing." body="It may have been created on another device. Recipes are kept on the device that made them unless Pulse has a database connected." />;
    return (
      <div className="page container recipe" aria-busy="true">
        <div className="skeleton recipe-hero" style={{ marginTop: 16 }} />
        <div className="skeleton" style={{ height: 44, width: '60%', marginTop: 28 }} />
        <div className="skeleton" style={{ height: 18, width: '80%', marginTop: 16 }} />
      </div>
    );
  }
  return <Recipe recipe={recipe} />;
}

function Recipe({ recipe }) {
  const servings = useStore(servingsStore, (s) => s[recipe.id]) ?? recipe.servings;
  const checked = useStore(checkedStore, (c) => c[recipe.id]) ?? EMPTY_CHECKS;
  const cooked = useStore(cookedStore, (c) => c[recipe.id]?.count ?? 0);
  const [remixOpen, setRemixOpen] = useState(false);
  const factor = servings / recipe.servings;
  const servingNoun = recipe.course === 'Dessert' && recipe.servings > 8 ? 'pieces' : undefined;

  const addToList = () => {
    const added = addRecipeToGroceries(recipe, factor);
    toast(added ? `Added ${added} ingredient${added === 1 ? '' : 's'} to your list` : 'These are already on your list', {
      action: { label: 'View list', onClick: () => navigate('/list') },
    });
  };

  const facts = [
    recipe.totalMinutes != null && { icon: Clock, label: 'Total', value: formatMinutes(recipe.totalMinutes) },
    recipe.prepMinutes != null && { icon: ChefHat, label: 'Hands-on', value: formatMinutes(recipe.prepMinutes) },
    { icon: Users, label: 'Serves', value: `${recipe.servings}${servingNoun ? ` ${servingNoun}` : ''}` },
    { icon: Gauge, label: 'Level', value: recipe.difficulty },
    recipe.nutrition?.calories && { icon: Flame, label: 'Per serving', value: `${recipe.nutrition.calories} kcal` },
  ].filter(Boolean);

  return (
    <div className="page recipe">
      <div className="container">
        <div className="recipe-toolbar no-print">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => goBack('/')}>
            <ArrowLeft size={18} /> Back
          </button>
          <div className="recipe-toolbar__actions">
            <button type="button" className="icon-btn" onClick={() => window.print()} aria-label="Print recipe" title="Print">
              <Printer size={20} />
            </button>
            <button type="button" className="icon-btn" onClick={() => shareRecipe(recipe)} aria-label="Share recipe" title="Share">
              <Share2 size={20} />
            </button>
            <SaveButton recipe={recipe} />
          </div>
        </div>

        <RecipeCover
          recipe={recipe}
          width={1600}
          sizes="(max-width: 1180px) 100vw, 1120px"
          eager
          className="recipe-hero"
          fallback={false}
        />
        {recipe.imageCredit && (
          <p className="photo-credit">
            Photo by{' '}
            <a href={recipe.imageCredit.url} target="_blank" rel="noreferrer noopener">
              {recipe.imageCredit.name}
            </a>{' '}
            on Pexels
          </p>
        )}

        <header className="recipe-header">
          <p className="recipe-kicker">{[recipe.cuisine, recipe.course].filter(Boolean).join(' · ') || 'Recipe'}</p>
          <h1 className="recipe-title">{recipe.title}</h1>
          {recipe.description && <p className="recipe-description">{recipe.description}</p>}
          {recipe.remixOf && (
            <p className="recipe-origin">
              <Wand2 size={15} aria-hidden="true" /> A remix of{' '}
              {recipe.remixOf.id ? <Link to={recipePath(recipe.remixOf.id)}>{recipe.remixOf.title}</Link> : recipe.remixOf.title}
              {recipe.prompt ? <> ({recipe.prompt.toLowerCase()})</> : null}
            </p>
          )}

          <dl className="facts">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="fact">
                <dt>
                  <Icon size={15} aria-hidden="true" /> {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          {(recipe.diets.length > 0 || recipe.tags.length > 0 || cooked > 0) && (
            <div className="recipe-badges">
              {cooked > 0 && <span className="badge badge-ink">Made it {cooked === 1 ? 'once' : `${cooked} times`}</span>}
              {recipe.diets.map((d) => (
                <span key={d} className="badge badge-herb">
                  {dietLabel[d]}
                </span>
              ))}
              {recipe.tags.map((t) => (
                <span key={t} className="badge">
                  {t}
                </span>
              ))}
            </div>
          )}

          <div className="recipe-actions no-print">
            <Link to={`${recipePath(recipe.id)}/cook`} className="btn btn-primary btn-lg">
              <Play size={18} fill="currentColor" /> Start cooking
            </Link>
            <button type="button" className="btn btn-outline btn-lg" onClick={addToList}>
              <ShoppingBasket size={18} /> Add to list
            </button>
            <button
              type="button"
              className={`btn btn-lg ${remixOpen ? 'btn-ink' : 'btn-outline'}`}
              onClick={() => setRemixOpen((o) => !o)}
              aria-expanded={remixOpen}
              aria-controls="remix-panel"
            >
              <Wand2 size={18} /> Remix
            </button>
          </div>
          {remixOpen && <RemixPanel recipe={recipe} />}
        </header>

        <div className="recipe-body">
          <aside className="ingredients" aria-labelledby="ingredients-title">
            <div className="ingredients__head">
              <h2 id="ingredients-title">Ingredients</h2>
              <ServingsStepper value={servings} onChange={(n) => setServings(recipe.id, n)} max={Math.max(24, recipe.servings * 4)} unit={servingNoun} />
            </div>
            {factor !== 1 && (
              <p className="ingredients__scaled">
                Scaled from {recipe.servings} to {servings}.{' '}
                <button type="button" onClick={() => setServings(recipe.id, recipe.servings)}>
                  Reset
                </button>
              </p>
            )}
            <ul className="ingredient-list">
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
            <button type="button" className="btn btn-outline btn-block no-print" onClick={addToList}>
              <ShoppingBasket size={18} /> Add all to grocery list
            </button>
          </aside>

          <div className="method">
            <section aria-labelledby="method-title">
              <h2 id="method-title">Method</h2>
              <ol className="steps">
                {recipe.steps.map((step, i) => (
                  <li key={i} className="step">
                    <span className="step__num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <p>
                      <StepText text={step} stepNumber={i + 1} recipe={recipe} />
                    </p>
                  </li>
                ))}
              </ol>
              <p className="method__hint no-print">Tip: tap any time in the steps to start a timer.</p>
            </section>

            {recipe.tips.length > 0 && (
              <section className="tips" aria-labelledby="tips-title">
                <h2 id="tips-title">
                  <Lightbulb size={20} aria-hidden="true" /> Cook&rsquo;s notes
                </h2>
                <ul>
                  {recipe.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </section>
            )}

            {recipe.nutrition && (
              <section className="nutrition" aria-labelledby="nutrition-title">
                <h2 id="nutrition-title">Nutrition per serving</h2>
                <dl>
                  {[
                    ['Calories', recipe.nutrition.calories, ''],
                    ['Protein', recipe.nutrition.protein, 'g'],
                    ['Carbs', recipe.nutrition.carbs, 'g'],
                    ['Fat', recipe.nutrition.fat, 'g'],
                  ]
                    .filter(([, v]) => v != null)
                    .map(([label, value, unit]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>
                          {value}
                          <small>{unit}</small>
                        </dd>
                      </div>
                    ))}
                </dl>
                <p className="muted small">Estimated by Pulse. Treat it as a guide, not gospel.</p>
              </section>
            )}

            <div className="no-print">
              <AskPulse recipe={recipe} />
            </div>

            {recipe.createdAt && (
              <p className="recipe-footnote muted small">
                Created {relativeTime(recipe.createdAt)}
                {recipe.prompt && !recipe.remixOf ? <> from &ldquo;{recipe.prompt}&rdquo;</> : null}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
