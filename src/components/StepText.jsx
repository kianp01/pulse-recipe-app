import { Timer } from 'lucide-react';
import { useMemo } from 'react';
import { splitStepTimers } from '../../shared/recipe.js';
import { shortDuration } from '../lib/format.js';
import { startTimer } from '../lib/timers.js';

/** A step's text, with any durations turned into tap-to-start timers. */
export default function StepText({ text, stepNumber, recipe }) {
  const parts = useMemo(() => splitStepTimers(text), [text]);
  return (
    <>
      {parts.map((part, i) =>
        part.timer ? (
          <button
            key={i}
            type="button"
            className="timer-chip"
            onClick={() =>
              startTimer({
                seconds: part.timer.seconds,
                label: `Step ${stepNumber} · ${shortDuration(part.timer.seconds)}`,
                recipeId: recipe.id,
                recipeTitle: recipe.title,
              })
            }
            title={`Start a ${shortDuration(part.timer.seconds)} timer`}
          >
            <Timer size={14} aria-hidden="true" />
            {part.text}
          </button>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
