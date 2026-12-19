import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** A modal sheet built on <dialog>: focus trapping, Escape and backdrop clicks come for free. */
export default function Sheet({ title, onClose, children, labelledBy = 'sheet-title' }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="sheet__header">
        <h2 id={labelledBy}>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={22} />
        </button>
      </div>
      <div className="sheet__body">{children}</div>
    </dialog>
  );
}
