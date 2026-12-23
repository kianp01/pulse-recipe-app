import { Heart } from 'lucide-react';
import { savedStore, toggleSaved } from '../lib/library.js';
import { navigate } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { toast } from '../lib/toast.js';

export default function SaveButton({ recipe, className = '', variant = 'icon' }) {
  const saved = useStore(savedStore, (s) => Boolean(s[recipe.id]));

  const onClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const nowSaved = toggleSaved(recipe);
    toast(nowSaved ? 'Saved to your recipes' : 'Removed from saved', {
      action: nowSaved ? { label: 'View saved', onClick: () => navigate('/saved') } : undefined,
    });
  };

  const label = saved ? `Remove ${recipe.title} from saved` : `Save ${recipe.title}`;

  if (variant === 'button') {
    return (
      <button type="button" className={`btn btn-outline save-btn ${saved ? 'is-saved' : ''} ${className}`} onClick={onClick} aria-pressed={saved} aria-label={label}>
        <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
        {saved ? 'Saved' : 'Save'}
      </button>
    );
  }

  return (
    <button type="button" className={`icon-btn save-btn ${saved ? 'is-saved' : ''} ${className}`} onClick={onClick} aria-pressed={saved} aria-label={label}>
      <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}
