import { Clock, Dices, Flame, Leaf } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DIETS } from '../../shared/recipe.js';
import { draftStore, startGeneration } from '../lib/generation.js';
import { ticketTime } from '../lib/format.js';
import { createdStore, prefsStore } from '../lib/library.js';
import { navigate } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import ServingsStepper from './ServingsStepper.jsx';

const IDEAS = [
  { label: 'Use up my fridge', prompt: 'Use up what I have: ', open: true },
  { label: 'Weeknight pasta', prompt: 'A cozy weeknight pasta that comes together in about 20 minutes' },
  { label: 'Better than takeout', prompt: 'A better-than-takeout dish I can make at home tonight' },
  { label: 'High-protein lunch', prompt: 'A high-protein lunch that keeps well for meal prep' },
  { label: 'Date night', prompt: 'A special date-night dinner for two that feels restaurant-worthy but is relaxed to cook' },
  { label: 'Cozy one-pot', prompt: 'A cozy, warming one-pot meal for a cold evening' },
  { label: 'Fresh & bright', prompt: 'Something bright, fresh and vegetable-forward' },
  { label: 'Easy dessert', prompt: 'An easy but impressive dessert made from pantry staples' },
];

const PLACEHOLDERS = [
  'Something cozy with leeks, potatoes and a little cheddar…',
  'A 20-minute dinner that feels fancy…',
  "Use up: half a cabbage, eggs, yesterday's rice…",
  'Spicy noodles like my favorite takeout…',
  'A showstopper dessert for six people…',
  'Vegetarian lunch I can meal prep for the week…',
];

const SURPRISES = [
  'Surprise me with a dish from a cuisine most home cooks have never tried, made approachable',
  'Surprise me with a cozy seasonal dinner that has one clever twist',
  'Surprise me with a vibrant, colorful plant-based dinner',
  'Surprise me with a weekend project recipe that is completely worth the effort',
  'Surprise me with a beloved street-food classic made at home',
  'Surprise me with a comforting one-pot dish from somewhere in the world',
  'Surprise me with a fun brunch dish that would impress friends',
];

const TIME_OPTIONS = [
  ['', 'Any time'],
  ['15', '15 min'],
  ['30', '30 min'],
  ['45', '45 min'],
  ['60', '1 hour'],
];

const dietLabel = Object.fromEntries(DIETS.map((d) => [d.id, d.label]));

export default function Composer({ onOpenSettings }) {
  const draft = useStore(draftStore);
  const prefs = useStore(prefsStore);
  const [prompt, setPrompt] = useState(draft.prompt);
  const [maxMinutes, setMaxMinutes] = useState(draft.maxMinutes);
  const [servings, setServings] = useState(draft.servings ?? prefs.servings);
  const [placeholder, setPlaceholder] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const orderNumber = useStore(createdStore, (list) => list.length) + 1;
  const inputRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (prompt) return undefined;
    const id = setInterval(() => setPlaceholder((i) => (i + 1) % PLACEHOLDERS.length), 3800);
    return () => clearInterval(id);
  }, [prompt]);

  useEffect(() => {
    const onCompose = () => {
      const el = inputRef.current;
      if (!el) return;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      el.focus({ preventScroll: true });
    };
    window.addEventListener('pulse:compose', onCompose);
    return () => window.removeEventListener('pulse:compose', onCompose);
  }, []);

  useLayoutEffect(() => {
    const el = inputRef.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [prompt]);

  const submit = (text) => {
    const clean = text.trim();
    if (!clean) {
      inputRef.current?.focus();
      return;
    }
    draftStore.set({ prompt: text === prompt ? clean : prompt, maxMinutes, servings });
    startGeneration({ prompt: clean, maxMinutes: Number(maxMinutes) || null, servings });
    navigate('/new');
  };

  const applyIdea = (idea) => {
    setPrompt(idea.prompt);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const dietSummary = [...prefs.diets.map((d) => dietLabel[d]), prefs.avoid && `no ${prefs.avoid}`].filter(Boolean).join(' · ');

  return (
    <div className="composer-wrap">
      <form
        className="composer ticket"
        onSubmit={(event) => {
          event.preventDefault();
          submit(prompt);
        }}
      >
        <div className="ticket__head" aria-hidden="true">
          <span>Order №{String(orderNumber).padStart(3, '0')}</span>
          <span>{ticketTime(now)}</span>
        </div>
        <label htmlFor="composer-input" className="visually-hidden">
          What do you feel like cooking? Describe a craving, ingredients you have, or a mood.
        </label>
        <textarea
          id="composer-input"
          ref={inputRef}
          rows={2}
          value={prompt}
          maxLength={600}
          placeholder={PLACEHOLDERS[placeholder]}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit(prompt);
            }
          }}
        />
        <div className="composer__bar">
          <div className="composer__options">
            <label className="pill-select">
              <Clock size={16} aria-hidden="true" />
              <span className="visually-hidden">Time available</span>
              <select value={maxMinutes} onChange={(event) => setMaxMinutes(event.target.value)}>
                {TIME_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <ServingsStepper value={servings} onChange={setServings} />
            <button type="button" className="pill-select" onClick={onOpenSettings} title="Dietary preferences">
              <Leaf size={16} aria-hidden="true" />
              <span className="pill-select__text">{dietSummary || 'Any diet'}</span>
            </button>
          </div>
          <div className="composer__actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => submit(SURPRISES[Math.floor(Math.random() * SURPRISES.length)])}
              aria-label="Surprise me"
              title="Surprise me"
            >
              <Dices size={22} />
            </button>
            <button type="submit" className="btn btn-primary composer__submit">
              <Flame size={18} aria-hidden="true" />
              Fire it
            </button>
          </div>
        </div>
      </form>
      <div className="ideas" aria-label="Ideas to get started">
        <span className="ideas__label">Regulars:</span>
        {IDEAS.map((idea) => (
          <button key={idea.label} type="button" className="chip" onClick={() => applyIdea(idea)}>
            {idea.label}
          </button>
        ))}
      </div>
    </div>
  );
}
