import { BellOff, Pause, Play, Plus, X } from 'lucide-react';
import { useEffect } from 'react';
import { formatClock } from '../lib/format.js';
import { useStore } from '../lib/store.js';
import { addTime, clockStore, remainingMs, removeTimer, timerStore, toggleTimer } from '../lib/timers.js';

function Ring({ fraction }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <div className="timer__ring" aria-hidden="true">
      <svg viewBox="0 0 34 34">
        <circle cx="17" cy="17" r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3.5" />
        <circle
          cx="17" cy="17" r={r} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - fraction)}
        />
      </svg>
    </div>
  );
}

export default function TimerTray({ cooking = false }) {
  const timers = useStore(timerStore);
  const now = useStore(clockStore);
  const ringing = timers.some((t) => t.done);

  useEffect(() => {
    if (!ringing) return undefined;
    const original = document.title;
    let flip = false;
    const id = setInterval(() => {
      flip = !flip;
      document.title = flip ? "⏰ Time's up!" : original;
    }, 1000);
    return () => {
      clearInterval(id);
      document.title = original;
    };
  }, [ringing]);

  if (!timers.length) return null;

  return (
    <div className={`timer-tray ${cooking ? 'is-cooking' : ''}`} aria-label="Kitchen timers">
      {timers.map((t) => {
        const left = remainingMs(t, now);
        const paused = !t.done && t.endsAt == null;
        return (
          <div key={t.id} className={`timer ${t.done ? 'is-done' : ''}`} role={t.done ? 'alert' : undefined}>
            <Ring fraction={t.done ? 1 : left / t.duration} />
            <div className="timer__body">
              <span className="timer__time">{t.done ? "Time's up!" : formatClock(left)}</span>
              <span className="timer__label">
                {t.label}
                {t.recipeTitle ? ` · ${t.recipeTitle}` : ''}
              </span>
            </div>
            {t.done ? (
              <>
                <button type="button" className="icon-btn" onClick={() => addTime(t.id, 60)} aria-label="Add one more minute">
                  <Plus size={18} />
                </button>
                <button type="button" className="icon-btn" onClick={() => removeTimer(t.id)} aria-label="Stop timer">
                  <BellOff size={18} />
                </button>
              </>
            ) : (
              <>
                <button type="button" className="icon-btn" onClick={() => toggleTimer(t.id)} aria-label={paused ? 'Resume timer' : 'Pause timer'}>
                  {paused ? <Play size={18} /> : <Pause size={18} />}
                </button>
                <button type="button" className="icon-btn" onClick={() => removeTimer(t.id)} aria-label="Cancel timer">
                  <X size={18} />
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
