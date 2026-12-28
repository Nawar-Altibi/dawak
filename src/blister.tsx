import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useRef, type ReactNode } from 'react';
import type { FormId, Med, Paint } from './types';
import { knock, still } from './drag';
import { Pill } from './pill';
import { useUi } from './store';

/* The strip the medicine comes in. A pill still under its dome is still to be taken; torn foil is one that was. */

/* Foil gives way in a rough round, and what was over it stands up around the edge in sharp folds, one side in the light. */
const HOLE = 'M49 22L58 21L66 27L74 29L77 38L81 46L79 56L78 65L70 71L64 78L54 77L45 80L37 75L28 72L25 63L20 55L23 46L23 36L31 31L38 24Z';
const TEARS: [at: number, reach: number, wide: number, lean: number][] = [[-74, 39, 29, 7], [-16, 42, 31, -9], [38, 37, 27, 11], [86, 42, 28, -6], [140, 38, 29, 8], [190, 42, 27, -9], [238, 38, 26, 5]];
const dot = (deg: number, r: number) => `${(50 + r * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(50 + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
const FOLDS = TEARS.flatMap(([at, reach, wide, lean]) => [`M${dot(at - wide, 27)}L${dot(at + lean, reach)}L${dot(at + lean / 2, 25)}Z`, `M${dot(at + lean / 2, 25)}L${dot(at + lean, reach)}L${dot(at + wide, 27)}Z`]);

/** Foil flies off where the pill went through. */
function flecks(well: HTMLElement, delay: number) {
  if (still()) return;
  for (let i = 0; i < 8; i++) {
    const f = document.createElement('i');
    f.className = 'fleck';
    well.append(f);
    const a = (i / 8) * Math.PI * 2 + Math.random() * 0.6;
    const r = 34 + Math.random() * 30;
    const spin = (Math.random() - 0.5) * 540;
    f.animate([
      { transform: 'translate(-50%, -50%) scale(0.9)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r - 12}px)) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * r * 1.25}px), calc(-50% + ${Math.sin(a) * r + 38}px)) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 560 + Math.random() * 160, delay, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' }).onfinish = () => f.remove();
  }
}

interface WellProps { id: string; form: FormId; c1: Paint; c2: Paint; half?: boolean; state: 'in' | 'out' | 'off'; className?: string; children?: ReactNode }
/** One square of foil with its dome. */
export function Well({ id, form, c1, c2, half, state, className = '', children }: WellProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const order = useUi((u) => u.burst.indexOf(id));
  const delay = Math.max(0, order) * 0.09;
  const was = useRef(state);
  if (was.current !== state) {
    if (state === 'out' && was.current === 'in') queueMicrotask(() => {
      if (ref.current) flecks(ref.current, delay * 1000 + 40);
      setTimeout(knock, delay * 1000);
    });
    was.current = state;
  }
  return (
    <span ref={ref} className={`well ${className}`} data-state={state} style={{ '--d': `${delay}s` } as React.CSSProperties}>
      <svg className="torn" viewBox="0 0 100 100" aria-hidden>
        {FOLDS.map((d) => <path key={d} className="fold" d={d} />)}
        <path className="hole" d={HOLE} />
        <path className="tick" d="M37 51L46.5 60.5L64 41" pathLength="1" />
      </svg>
      <AnimatePresence initial={false}>
        {state !== 'out' && (
          <motion.span
            key="pill" className="in"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: 0, transition: { duration: 0.2 } }}
            exit={reduce ? { opacity: 0, transition: { duration: 0.15, delay } } : {
              y: [0, -22, 58], x: [0, 4, 16], scale: [1, 1.34, 1.16], rotate: [0, -10, 34], opacity: [1, 1, 0],
              transition: { duration: 0.56, times: [0, 0.32, 1], ease: [[0.23, 1, 0.32, 1], [0.5, 0, 0.9, 0.6]], delay },
            }}
          ><Pill form={form} c1={c1} c2={c2} half={half} /></motion.span>
        )}
      </AnimatePresence>
      <span className="dome" />
      {children}
    </span>
  );
}

export const MedWell = ({ med, n = 1, state = 'in', id = '', className }: { med: Pick<Med, 'form' | 'c1' | 'c2'>; n?: number; state?: 'in' | 'out' | 'off'; id?: string; className?: string }) =>
  <Well id={id} form={med.form} c1={med.c1} c2={med.c2} half={n === 0.5} state={state} className={className} />;
