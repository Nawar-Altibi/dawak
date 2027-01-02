import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { ISO } from './types';
import { useDrag, useKeyboard } from './drag';
import { toISO } from './lib/dates';
import { num, readNumber } from './lib/words';
import { knock, still } from './motion';
import { useUi } from './store';
import { Thumb } from './thumb';

/** The time, looked at again every few seconds and whenever the app comes back. */
export function useNow(): { now: number; today: ISO } {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const look = () => set(Date.now());
    const t = setInterval(look, 15_000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, []);
  // A dose just written is later than the last look at the clock.
  return { now, today: toISO(new Date(now)) };
}

export function useMedia(query: string): boolean {
  const [on, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const f = () => set(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [query]);
  return on;
}
/** From here on today stands beside the page. Below it, the phone's own layout. */
export const useWide = () => useMedia('(min-width: 1000px)');

/* ---------- form pieces ---------- */

export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{v === value && <Thumb />}{text}</button>)}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (on: boolean) => void; label: string; hint?: ReactNode }) {
  const id = useId();
  return (
    <div className="switch-row">
      <div><span id={id} className="t">{label}</span>{hint && <small>{hint}</small>}</div>
      <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby={id} onClick={() => { knock(); onChange(!on); }}><i /></button>
    </div>
  );
}

/** A number with a hand on each side. `say` writes it out: «حبة ونص». */
export function Stepper({ value, step = 1, min = 0, max = 9999, onChange, say, label }: { value: number; step?: number; min?: number; max?: number; onChange: (n: number) => void; say?: (n: number) => string; label: string }) {
  const [text, setText] = useState<string | null>(null);
  const to = (n: number) => { const v = Math.min(max, Math.max(min, +n.toFixed(2))); if (v !== value) { knock(); onChange(v); } };
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label="أكتر" disabled={value >= max} onClick={() => to(value + step)}><Plus aria-hidden /></button>
      {say ? <output aria-live="polite">{say(value)}</output> : (
        <input
          type="text" inputMode="decimal" autoComplete="off" aria-label={label} value={text ?? num(value)}
          onFocus={(e) => { setText(num(value)); e.target.select(); }}
          onChange={(e) => { setText(e.target.value); const n = readNumber(e.target.value); if (n !== null && n >= min && n <= max) onChange(n); }}
          onBlur={() => setText(null)}
        />
      )}
      <button type="button" aria-label="أقل" disabled={value <= min} onClick={() => to(value - step)}><Minus aria-hidden /></button>
    </div>
  );
}

/** Asks once more, in place, before something that cannot be taken back. */
export function Sure({ ask, yes, children, onYes }: { ask: string; yes: string; children: (open: () => void) => ReactNode; onYes: () => void }) {
  const [on, set] = useState(false);
  if (!on) return children(() => set(true));
  return (
    <div className="sure" role="alertdialog" aria-label={ask}>
      <p>{ask}</p>
      <div className="row"><button type="button" className="btn danger" onClick={onYes}>{yes}</button><button type="button" className="btn quiet" autoFocus onClick={() => set(false)}>لا، خليه</button></div>
    </div>
  );
}

/* ---------- layers ---------- */

/** Settles with a little give. */
const SPRING = 'linear(0, 0.13, 0.39, 0.65, 0.85, 0.97, 1.03, 1.045, 1.035, 1.02, 1.01, 1)';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  useKeyboard(ref, true);
  const close = () => ref.current?.close();
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []); // or it would take the next sheet with it
  // On a phone the sheet is pulled down by its head, and goes on from where the finger left it.
  const held = useRef(0);
  const drag = useDrag({
    can: (axis, way) => axis === 'y' && (way === 1 || !!held.current) && !matchMedia('(min-width: 640px)').matches,
    move: (d) => { const to = held.current + d; ref.current!.style.translate = `0 ${to > 0 ? to : to * 0.12}px`; },
    end: (d, v) => {
      const el = ref.current!;
      const at = held.current + d;
      held.current = 0;
      el.style.translate = '';
      if (d && (at > 110 || (at > 24 && v > 0.5))) {
        knock();
        el.style.setProperty('--leave', `${Math.round(Math.min(260, Math.max(120, (el.offsetHeight - at) / Math.max(1.2, v))))}ms`);
        if (!still()) el.animate({ translate: [`0 ${at}px`, '0 0'] }, { duration: 260, easing: 'ease-out' });
        close();
      } else if (!still()) el.animate({ translate: [`0 ${at}px`, '0 0'] }, { duration: 420, easing: SPRING, id: 'back' });
    },
  });
  const grab = {
    ...drag,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const back = ref.current!.getAnimations().find((a) => a.id === 'back');
      if (back) { held.current = parseFloat(getComputedStyle(ref.current!).translate.split(' ')[1] ?? '0') || 0; back.cancel(); ref.current!.style.translate = `0 ${held.current}px`; }
      drag.onPointerDown(e);
    },
    onPointerUp: () => { drag.onPointerUp(); if (held.current) { held.current = 0; ref.current!.style.translate = ''; } },
  };
  return (
    <dialog
      ref={ref} className="sheet" aria-labelledby={id}
      onClose={() => { leaving.current = window.setTimeout(onClose, 220); }} // lets the way out play
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="sheet-in">
        <header {...grab}><i className="grab" /><h2 id={id} className="h1">{title}</h2><button type="button" className="round" aria-label="سكّر" onClick={close}><X aria-hidden /></button></header>
        {children(close)}
      </div>
    </dialog>
  );
}

export function Toast() {
  const t = useUi((u) => u.toast);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!t) return;
    // A popover sits above an open sheet, which nothing else can do.
    ref.current?.showPopover?.();
    const timer = setTimeout(() => useUi.setState({ toast: null }), t.undo ? 7000 : 4000);
    return () => clearTimeout(timer);
  }, [t]);
  return (
    <div className="live" role="status">
      {t && (
        <div key={t.id} ref={ref} className="toast" popover="manual">
          <span>{t.text}</span>
          {t.undo && <button type="button" onClick={() => { t.undo!(); useUi.setState({ toast: null }); }}>رجّعها</button>}
        </div>
      )}
    </div>
  );
}
