import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** A small card over whatever is open, for choosing one thing: a time, a day. */
export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []);
  const close = () => ref.current?.close();
  // Outside the form it was opened from, or a press here would count as a press on the field's label.
  return createPortal(
    <dialog
      ref={ref} className="popup" aria-labelledby={id}
      onClose={(e) => { e.stopPropagation(); leaving.current = window.setTimeout(onClose, 220); }} // or the sheet it was opened from would close too
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="popup-in"><h2 id={id} className="h1">{title}</h2>{children(close)}</div>
    </dialog>,
    document.body,
  );
}
