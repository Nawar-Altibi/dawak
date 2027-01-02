import { useRef, type PointerEvent } from 'react';
import type { Med, UnitId } from './types';
import { Bubble, lookOf } from './bubble';
import { knock } from './motion';
import { num } from './lib/words';

/** What is counted one by one. A bottle or a pen is not drawn as thirty of itself. */
export const COUNTED: UnitId[] = ['tab', 'cap', 'sachet', 'shot'];
const MOST = 30;
const ROW = 10;

/** The box as the strip inside it: every pill that is left. With `onFill`, a finger over it says how many there are. */
export function Box({ med, left, onFill, label, hollow }: { med: Pick<Med, 'form' | 'c1' | 'c2'>; left: number; onFill?: (n: number) => void; label: string; /** Not counted yet: places with nothing in them. */ hollow?: boolean }) {
  const on = useRef(false);
  const said = useRef(left);
  const all = onFill ? MOST : ROW * Math.ceil(Math.max(1, Math.min(MOST, left)) / ROW);
  const fill = (e: PointerEvent) => {
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cell]');
    const n = cell && Number(cell.dataset.cell);
    if (n && n !== said.current) { said.current = n; knock(3); onFill!(n); }
  };
  return (
    <div
      className="box" role="img" aria-label={label} data-fill={!!onFill || undefined}
      {...(onFill && {
        onPointerDown: (e: PointerEvent) => { on.current = true; said.current = left; fill(e); },
        onPointerMove: (e: PointerEvent) => { if (on.current) fill(e); },
        onPointerUp: () => { on.current = false; },
        onPointerCancel: () => { on.current = false; },
        onPointerLeave: () => { on.current = false; },
      })}
    >
      {Array.from({ length: all }, (_, i) => {
        const here = left - i;
        return <span key={i} data-cell={i + 1}><Bubble mini look={hollow ? undefined : lookOf(med, here > 0 && here < 1 ? 0.5 : 1)} state={here > 0 || hollow ? 'in' : 'out'} /></span>;
      })}
      {left > MOST && <p className="s num" aria-hidden>و{num(left - MOST)} غيرهم</p>}
    </div>
  );
}
