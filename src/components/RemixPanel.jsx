import { ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { startGeneration } from '../lib/generation.js';
import { navigate } from '../lib/router.js';

const REMIXES = [
  { label: 'Make it vegetarian', instruction: 'make it vegetarian', skip: (r) => r.diets.includes('vegetarian') },
  { label: 'Make it vegan', instruction: 'make it fully vegan', skip: (r) => r.diets.includes('vegan') },
  { label: 'Make it faster', instruction: 'make it faster: 30 minutes or less in total, with fewer steps', skip: (r) => (r.totalMinutes ?? 99) <= 20 },
  { label: 'Spicier', instruction: 'make it noticeably spicier and bolder' },
  { label: 'More protein', instruction: 'make it higher in protein (at least 35 g per serving)' },
  { label: 'Lighter', instruction: 'make it lighter and healthier without losing what makes it delicious' },
  { label: 'Kid-friendly', instruction: 'make it kid-friendly: milder, simpler and fun to eat' },
  { label: 'One pan', instruction: 'make it a one-pan or one-pot recipe with minimal washing up', skip: (r) => r.course === 'Dessert' },
  { label: 'Gluten-free', instruction: 'make it gluten-free', skip: (r) => r.diets.includes('gluten-free') },
];

export default function RemixPanel({ recipe }) {
  const [custom, setCustom] = useState('');
  const options = REMIXES.filter((r) => !r.skip?.(recipe));

  const remix = (label, instruction) => {
    startGeneration({
      prompt: '',
      servings: recipe.servings,
      remix: { recipe, instruction, label },
    });
    navigate('/new');
  };

  return (
    <div className="remix rise" id="remix-panel">
      <p className="remix__intro">
        Love it, but want to change something? Pulse will rework the whole recipe for you.
      </p>
      <div className="remix__options">
        {options.map((o) => (
          <button key={o.label} type="button" className="chip" onClick={() => remix(o.label, o.instruction)}>
            {o.label}
          </button>
        ))}
      </div>
      <form
        className="remix__custom"
        onSubmit={(event) => {
          event.preventDefault();
          const text = custom.trim();
          if (text) remix('Your twist', text);
        }}
      >
        <input
          className="field"
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          placeholder="Or describe your twist, e.g. no oven, or use chicken instead"
          maxLength={300}
          aria-label="Describe your own twist"
        />
        <button type="submit" className="btn btn-primary" disabled={!custom.trim()} aria-label="Remix">
          <ArrowUp size={18} />
        </button>
      </form>
    </div>
  );
}
