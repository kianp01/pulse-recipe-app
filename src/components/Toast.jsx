import { useStore } from '../lib/store.js';
import { dismissToast, toastStore } from '../lib/toast.js';

export default function Toast() {
  const current = useStore(toastStore);
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {current && (
        <div className="toast" key={current.id}>
          <span>{current.message}</span>
          {current.action && (
            <button
              type="button"
              onClick={() => {
                current.action.onClick();
                dismissToast();
              }}
            >
              {current.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
