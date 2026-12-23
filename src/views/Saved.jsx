import { Flame } from 'lucide-react';
import { useMemo, useState } from 'react';
import { startNewRecipe } from '../lib/compose.js';
import Link from '../components/Link.jsx';
import RecipeCard from '../components/RecipeCard.jsx';
import { useDocumentTitle } from '../lib/hooks.js';
import { cookedStore, createdStore, savedStore } from '../lib/library.js';
import { useStore } from '../lib/store.js';

const EMPTY = {
  saved: {
    title: 'Nothing saved yet.',
    body: 'Tap the heart on any recipe to keep it here, ready for the next time you need it.',
  },
  created: {
    title: 'No orders yet.',
    body: 'Every recipe you order from Pulse is kept on this device, so you can always find it again.',
  },
  cooked: {
    title: 'Nothing served yet.',
    body: 'Cook any recipe in cook mode and tap “I made this” at the end. Your wins pile up here.',
  },
};

export default function Saved() {
  useDocumentTitle('Your recipes');
  const saved = useStore(savedStore);
  const created = useStore(createdStore);
  const cooked = useStore(cookedStore);
  const [tab, setTab] = useState('saved');

  const lists = useMemo(
    () => ({
      saved: Object.values(saved).sort((a, b) => b.savedAt - a.savedAt).map((s) => ({ recipe: s.recipe })),
      created: created.map((recipe) => ({ recipe })),
      cooked: Object.values(cooked)
        .sort((a, b) => b.lastCookedAt - a.lastCookedAt)
        .map((c) => ({ recipe: c.recipe, badge: c.count > 1 ? `Made ${c.count}×` : 'Made it' })),
    }),
    [saved, created, cooked],
  );

  const tabs = [
    ['saved', 'Saved'],
    ['created', 'Created'],
    ['cooked', 'Cooked'],
  ];
  const items = lists[tab];
  const empty = EMPTY[tab];

  return (
    <div className="page container library">
      <header className="page-head">
        <h1>Your recipes</h1>
        <p className="muted">Saved, created and cooked, all on this device.</p>
      </header>
      <div className="segmented" role="tablist" aria-label="Recipe collections">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label} <span className="segmented__count">{lists[id].length}</span>
          </button>
        ))}
      </div>

      {items.length ? (
        <div className="grid" role="tabpanel">
          {items.map(({ recipe, badge }, i) => (
            <RecipeCard key={recipe.id} recipe={recipe} index={i} badge={badge} />
          ))}
        </div>
      ) : (
        <div className="empty" role="tabpanel">
          <p className="empty__title">{empty.title}</p>
          <p>{empty.body}</p>
          {tab === 'created' ? (
            <button type="button" className="btn btn-primary" onClick={startNewRecipe}>
              <Flame size={18} aria-hidden="true" /> Fire an order
            </button>
          ) : (
            <Link to="/" className="btn btn-outline">
              Browse recipes
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
