import { Minus, Plus } from 'lucide-react';

export default function ServingsStepper({ value, onChange, min = 1, max = 24, label = 'Servings', unit }) {
  const noun = unit || (value === 1 ? 'serving' : 'servings');
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}>
        <Minus size={16} />
      </button>
      <output aria-live="polite">
        {value} {noun}
      </output>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}>
        <Plus size={16} />
      </button>
    </div>
  );
}
