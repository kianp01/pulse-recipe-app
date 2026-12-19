import { ArrowRight, Flame, Loader2, Search, X } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import Composer from '../components/Composer.jsx';
import Link from '../components/Link.jsx';
import RecipeCard, { RecipeCardSkeleton } from '../components/RecipeCard.jsx';
import { mealQuestion } from '../lib/format.js';
import { draftStore, generationStore, startGeneration } from '../lib/generation.js';
import { useDocumentTitle } from '../lib/hooks.js';
import { loadFeed, useDiscoverRecipes } from '../lib/recipes.js';
import { navigate } from '../lib/router.js';
import { useStore } from '../lib/store.js';

const hasTag = (recipe, ...words) => recipe.tags.some((t) => words.includes(t.toLowerCase()));

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'quick', label: 'Under 30 min', test: (r) => r.totalMinutes != null && r.totalMinutes <= 30 },
  { id: 'vegetarian', label: 'Vegetarian', test: (r) => r.diets.includes('vegetarian') },
  { id: 'vegan', label: 'Vegan', test: (r) => r.diets.includes('vegan') },
  { id: 'protein', label: 'High protein', test: (r) => (r.nutrition?.protein ?? 0) >= 25 || hasTag(r, 'high protein') },
  { id: 'comfort', label: 'Comfort', test: (r) => hasTag(r, 'comfort', 'cozy', 'comfort food') },
  { id: 'breakfast', label: 'Breakfast', test: (r) => r.course === 'Breakfast' || hasTag(r, 'breakfast', 'brunch') },
  { id: 'dessert', label: 'Dessert', test: (r) => r.course === 'Dessert' || hasTag(r, 'dessert', 'baking') },
];

const haystacks = new WeakMap();
function haystack(recipe) {
  let text = haystacks.get(recipe);
  if (!text) {
    text = [
      recipe.title, recipe.description, recipe.cuisine, recipe.course, ...recipe.tags, ...recipe.diets,
      ...recipe.ingredients.map((i) => i.name),
    ].join(' ').toLowerCase();
    haystacks.set(recipe, text);
  }
  return text;
}

const isNew = (recipe) => recipe.createdAt && Date.now() - new Date(recipe.createdAt).getTime() < 36 * 3600 * 1000;

export default function Home({ onOpenSettings }) {
  useDocumentTitle(null);
  const { recipes, feed } = useDiscoverRecipes();
  const running = useStore(generationStore, (s) => (s.status === 'running' ? s.request : null));
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const results = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter)?.test;
    const terms = deferredQuery.split(/\s+/).filter(Boolean);
    return recipes.filter((r) => (!test || test(r)) && terms.every((t) => haystack(r).includes(t)));
  }, [recipes, filter, deferredQuery]);

  const firstLoad = (feed.status === 'idle' || feed.status === 'loading') && feed.recipes.length === 0;

  const createFromSearch = () => {
    const prompt = query.trim();
    draftStore.set((d) => ({ ...d, prompt }));
    startGeneration({ prompt, maxMinutes: null, servings: null });
    navigate('/new');
  };

  return (
    <div className="page home">
      <section className="hero container">
        <div className="hero__copy">
          <h1 className="hero__title">{mealQuestion()}</h1>
          <p className="hero__lede">
            Tell the kitchen what you&rsquo;re craving, what&rsquo;s in the fridge or how long you&rsquo;ve got. Pulse writes the recipe
            while you watch, then talks you through it with timers that run themselves.
          </p>
        </div>
        <div className="hero__ticket">
          <Composer onOpenSettings={onOpenSettings} />
        </div>
      </section>

      {running && (
        <div className="container">
          <Link to="/new" className="cooking-banner">
            <Loader2 size={18} className="spin" aria-hidden="true" />
            <span>
              Pulse is cooking up <strong>{running.remix ? `${running.remix.recipe.title} (${running.remix.label.toLowerCase()})` : `“${running.prompt}”`}</strong>
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      )}

      <section className="discover container" aria-labelledby="discover-title">
        <div className="discover__head">
          <div>
            <h2 id="discover-title">Fresh off the pass</h2>
            <p className="muted">
              {feed.persistent
                ? 'What everyone has been cooking on Pulse, newest first, then a few house regulars.'
                : 'House regulars, plus everything you order up.'}
            </p>
          </div>
          <div className="search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search dishes or ingredients"
              aria-label="Search recipes"
            />
            {query && (
              <button type="button" className="icon-btn icon-btn-sm" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="filters" role="group" aria-label="Filter recipes">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip ${filter === f.id ? 'is-active' : ''}`}
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {firstLoad ? (
          <div className="grid">
            {Array.from({ length: 6 }, (_, i) => (
              <RecipeCardSkeleton key={i} />
            ))}
          </div>
        ) : results.length ? (
          <div className="grid">
            {results.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} badge={isNew(recipe) ? 'New' : null} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <p className="empty__title">{query ? 'Not on the menu. Yet.' : 'Nothing on the rail.'}</p>
            <p>
              {query
                ? `Nobody has cooked “${query.trim()}” on Pulse so far. Fire the order and it will be ready in about a minute.`
                : 'Nothing matches that filter right now. Try another, or order something new.'}
            </p>
            {query ? (
              <button type="button" className="btn btn-primary" onClick={createFromSearch}>
                <Flame size={18} aria-hidden="true" /> Fire “{query.trim()}”
              </button>
            ) : (
              <button type="button" className="btn btn-outline" onClick={() => setFilter('all')}>
                Show everything
              </button>
            )}
          </div>
        )}

        {feed.hasMore && !query && filter === 'all' && (
          <div className="load-more">
            <button type="button" className="btn btn-outline" onClick={() => loadFeed({ more: true })} disabled={feed.loadingMore}>
              {feed.loadingMore ? <Loader2 size={18} className="spin" /> : null}
              {feed.loadingMore ? 'Loading' : 'Load more recipes'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
