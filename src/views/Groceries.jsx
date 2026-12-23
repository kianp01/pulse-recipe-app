import { Plus, Share, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AISLES, formatIngredient } from '../../shared/recipe.js';
import Link from '../components/Link.jsx';
import { ticketTime } from '../lib/format.js';
import { useDocumentTitle } from '../lib/hooks.js';
import {
  addGroceryText, clearCheckedGroceries, clearGroceries, groceryStore, removeGrocery, restoreGroceries, toggleGrocery,
} from '../lib/library.js';
import { recipePath } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { toast } from '../lib/toast.js';

function itemText(item) {
  const f = formatIngredient(item);
  return [f.amount, f.name].filter(Boolean).join(' ');
}

function listAsText(groups) {
  return groups
    .map((g) => [g.label.toUpperCase(), ...g.items.filter((i) => !i.checked).map((i) => `• ${itemText(i)}`)].join('\n'))
    .filter((block) => block.includes('•'))
    .join('\n\n');
}

export default function Groceries() {
  useDocumentTitle('Grocery list');
  const items = useStore(groceryStore);
  const [text, setText] = useState('');

  const groups = useMemo(
    () =>
      AISLES.map((aisle) => ({
        ...aisle,
        items: items.filter((i) => (i.aisle || 'other') === aisle.id).sort((a, b) => Number(a.checked) - Number(b.checked)),
      })).filter((g) => g.items.length),
    [items],
  );

  const recipes = useMemo(() => {
    const seen = new Map();
    for (const item of items) for (const s of item.sources) if (!seen.has(s.id)) seen.set(s.id, s);
    return [...seen.values()];
  }, [items]);

  const remaining = items.filter((i) => !i.checked).length;
  const done = items.length - remaining;

  const share = async () => {
    const body = listAsText(groups);
    if (!body) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Grocery list', text: body });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(body);
      toast('List copied. Paste it anywhere.');
    } catch {
      toast("Couldn't access the clipboard");
    }
  };

  const clearAll = () => {
    const previous = items;
    clearGroceries();
    toast('List cleared', { action: { label: 'Undo', onClick: () => restoreGroceries(previous) } });
  };

  return (
    <div className="page container groceries">
      <header className="page-head page-head--row">
        <div>
          <h1>Grocery list</h1>
          <p className="muted">
            {items.length === 0
              ? 'Sorted by aisle, so you can shop in one loop.'
              : remaining === 0
                ? 'All done. Nice shopping!'
                : `${remaining} item${remaining === 1 ? '' : 's'} to get`}
          </p>
        </div>
        {items.length > 0 && (
          <div className="page-head__actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={share} disabled={!remaining}>
              <Share size={16} /> Share
            </button>
            {done > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearCheckedGroceries}>
                Clear {done} checked
              </button>
            )}
            <button type="button" className="icon-btn" onClick={clearAll} aria-label="Clear the whole list" title="Clear list">
              <Trash2 size={18} />
            </button>
          </div>
        )}
      </header>

      <form
        className="grocery-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          addGroceryText(text);
          setText('');
        }}
      >
        <input
          className="field"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Add an item, e.g. 2 lemons"
          aria-label="Add an item"
        />
        <button type="submit" className="btn btn-ink" disabled={!text.trim()}>
          <Plus size={18} /> Add
        </button>
      </form>

      {items.length === 0 ? (
        <div className="empty">
          <p className="empty__title">Your list is blank.</p>
          <p>Open any recipe and tap &ldquo;Add to list&rdquo;. Amounts follow your servings, and everything is sorted by aisle.</p>
          <Link to="/" className="btn btn-outline">
            Find something to cook
          </Link>
        </div>
      ) : (
        <div className="receipt-wrap">
          <article className="ticket receipt" aria-label="Grocery list">
            <header className="receipt__head">
              <p className="receipt__store">Pulse market run</p>
              <p>{ticketTime()}</p>
              {recipes.length > 0 && (
                <p className="receipt__for">
                  For{' '}
                  {recipes.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 && ', '}
                      <Link to={recipePath(r.id)}>{r.title}</Link>
                    </span>
                  ))}
                </p>
              )}
            </header>
            {groups.map((group) => (
              <section key={group.id} className="aisle" aria-labelledby={`aisle-${group.id}`}>
                <h2 id={`aisle-${group.id}`}>{group.label}</h2>
                <ul>
                  {group.items.map((item) => {
                    const f = formatIngredient(item);
                    return (
                      <li key={item.id} className={`grocery-item ${item.checked ? 'is-checked' : ''}`}>
                        <label>
                          <input type="checkbox" className="check" checked={item.checked} onChange={() => toggleGrocery(item.id)} />
                          <span className="grocery-item__qty">{f.amount}</span>
                          <span className="grocery-item__text">
                            <span>{f.name}</span>
                            {item.sources.length > 1 && <small>for {item.sources.length} recipes</small>}
                          </span>
                        </label>
                        <button type="button" className="icon-btn icon-btn-sm" onClick={() => removeGrocery(item.id)} aria-label={`Remove ${item.name}`}>
                          <X size={16} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <footer className="receipt__foot">
              <p>
                <span>Items</span>
                <span>{items.length}</span>
              </p>
              <p>
                <span>In the basket</span>
                <span>{done}</span>
              </p>
              <p className="receipt__thanks">Thank you, chef.</p>
            </footer>
          </article>
        </div>
      )}
    </div>
  );
}
