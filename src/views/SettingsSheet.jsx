import { Monitor, Moon, Sun } from 'lucide-react';
import { DIETS } from '../../shared/recipe.js';
import ServingsStepper from '../components/ServingsStepper.jsx';
import Sheet from '../components/Sheet.jsx';
import { prefsStore, setPrefs } from '../lib/library.js';
import { useStore } from '../lib/store.js';

export default function SettingsSheet({ onClose }) {
  const prefs = useStore(prefsStore);

  const toggleDiet = (id) => {
    setPrefs({ diets: prefs.diets.includes(id) ? prefs.diets.filter((d) => d !== id) : [...prefs.diets, id] });
  };

  return (
    <Sheet title="Your kitchen" onClose={onClose} labelledBy="settings-title">
      <div className="settings">
        <section>
          <h3>Dietary needs</h3>
          <p className="muted small">Every new recipe and remix will respect these.</p>
          <div className="settings__chips">
            {DIETS.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`chip ${prefs.diets.includes(d.id) ? 'is-active' : ''}`}
                aria-pressed={prefs.diets.includes(d.id)}
                onClick={() => toggleDiet(d.id)}
              >
                {d.label}
              </button>
            ))}
          </div>
        </section>

        <section>
          <label htmlFor="avoid-input">
            <h3>Never use</h3>
          </label>
          <p className="muted small">Allergies, or things you just can&rsquo;t stand.</p>
          <input
            id="avoid-input"
            className="field"
            value={prefs.avoid}
            onChange={(event) => setPrefs({ avoid: event.target.value.slice(0, 200) })}
            placeholder="e.g. cilantro, mushrooms, shellfish"
          />
        </section>

        <section className="settings__row">
          <div>
            <h3>Measurements</h3>
            <p className="muted small">For new recipes.</p>
          </div>
          <div className="segmented" role="group" aria-label="Measurements">
            <button type="button" aria-pressed={prefs.units === 'us'} onClick={() => setPrefs({ units: 'us' })}>
              US
            </button>
            <button type="button" aria-pressed={prefs.units === 'metric'} onClick={() => setPrefs({ units: 'metric' })}>
              Metric
            </button>
          </div>
        </section>

        <section className="settings__row">
          <div>
            <h3>Usually cooking for</h3>
            <p className="muted small">The starting point for new recipes.</p>
          </div>
          <ServingsStepper value={prefs.servings} onChange={(servings) => setPrefs({ servings })} max={12} label="People" unit={prefs.servings === 1 ? 'person' : 'people'} />
        </section>

        <section className="settings__row">
          <div>
            <h3>Appearance</h3>
          </div>
          <div className="segmented" role="group" aria-label="Appearance">
            {[
              ['system', 'Auto', Monitor],
              ['light', 'Light', Sun],
              ['dark', 'Dark', Moon],
            ].map(([value, label, Icon]) => (
              <button key={value} type="button" aria-pressed={prefs.theme === value} onClick={() => setPrefs({ theme: value })}>
                <Icon size={15} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
                {label}
              </button>
            ))}
          </div>
        </section>

        <p className="settings__privacy muted small">
          No account needed. Your preferences, saved recipes and grocery list stay on this device. Recipe requests and
          questions go to the free AI at Pollinations.ai, and the recipes it writes are shared in the Pulse feed.
        </p>
        <button type="button" className="btn btn-ink btn-block" onClick={onClose}>
          Done
        </button>
      </div>
    </Sheet>
  );
}
