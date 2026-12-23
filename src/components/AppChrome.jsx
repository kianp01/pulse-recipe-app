import { Compass, Flame, Heart, ShoppingBasket, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { groceryStore } from '../lib/library.js';
import { startNewRecipe } from '../lib/compose.js';
import { useStore } from '../lib/store.js';
import Link from './Link.jsx';
import Logo from './Logo.jsx';

const useUncheckedCount = () => useStore(groceryStore, (items) => items.filter((i) => !i.checked).length);

export function AppHeader({ route, onOpenSettings }) {
  const groceries = useUncheckedCount();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const current = (name) => (route.name === name ? 'page' : undefined);

  return (
    <header className={`app-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container app-header__inner">
        <Link to="/" className="brand" aria-label="Pulse, home">
          <Logo />
          <span>Pulse</span>
        </Link>
        <nav className="top-nav" aria-label="Main">
          <Link to="/" aria-current={current('home')}>Discover</Link>
          <Link to="/saved" aria-current={current('saved')}>Saved</Link>
          <Link to="/list" aria-current={current('list')}>
            Groceries {groceries > 0 && <span className="count-dot">{groceries}</span>}
          </Link>
        </nav>
        <div className="header-actions">
          <button type="button" className="btn btn-primary btn-sm hide-mobile" onClick={startNewRecipe}>
            <Flame size={16} aria-hidden="true" /> New order
          </button>
          <button type="button" className="icon-btn" onClick={onOpenSettings} aria-label="Kitchen preferences">
            <SlidersHorizontal size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function TabBar({ route }) {
  const groceries = useUncheckedCount();
  const current = (name) => (route.name === name ? 'page' : undefined);
  return (
    <nav className="tabbar" aria-label="Main">
      <Link to="/" aria-current={current('home')}>
        <Compass size={22} />
        <span>Discover</span>
      </Link>
      <button type="button" className="tab-create" onClick={startNewRecipe}>
        <span>
          <Flame size={18} aria-hidden="true" />
        </span>
        <span>Order</span>
      </button>
      <Link to="/saved" aria-current={current('saved')}>
        <Heart size={22} />
        <span>Saved</span>
      </Link>
      <Link to="/list" aria-current={current('list')}>
        <ShoppingBasket size={22} />
        {groceries > 0 && <span className="count-dot">{groceries}</span>}
        <span>Groceries</span>
      </Link>
    </nav>
  );
}
