import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { ISO } from './types';
import { useDrag } from './drag';
import { addDays, daysBetween, DAYS_SHORT, MONTHS, weekday } from './lib/dates';
import { days, fullDay, num } from './lib/words';
import { knock } from './motion';
import { Popup } from './popup';

/** The last day of a medicine, on the strip's own card: the days it runs are one band, and the last is the one to press. */
function Calendar({ value, start, min, onPick, close }: { value?: ISO; start: ISO; min: ISO; onPick: (d: ISO) => void; close: () => void }) {
  const [last, setLast] = useState(value);
  // Where the keyboard stands; its month is the one shown.
  const [at, setAt] = useState(value && value > min ? value : min);
  const grid = useRef<HTMLOListElement>(null);
  const byKey = useRef(false);
  useEffect(() => { if (byKey.current) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(); byKey.current = false; }, [at]);

  const key = at.slice(0, 7);
  const first = `${key}-01`;
  const list: ISO[] = [];
  for (let d = first; d.startsWith(key); d = addDays(d, 1)) list.push(d);
  const go = (d: ISO) => setAt(d < min ? min : d);
  const isFirst = key <= min.slice(0, 7);
  const back = () => { if (!isFirst) go(`${addDays(first, -1).slice(0, 7)}-01`); };
  const on = () => go(`${addDays(first, 32).slice(0, 7)}-01`);
  const pick = (d: ISO) => { knock(); setLast(d); setAt(d); };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
    if (!by) return;
    e.preventDefault();
    byKey.current = true;
    go(addDays(at, by));
  };
  // A finger to the right goes on, as everywhere in the app.
  const drag = useDrag({ can: (axis) => axis === 'x', move: () => {}, end: (d) => { if (d > 40) on(); else if (d < -40) back(); } });

  return (
    <>
      <div className="until" aria-live="polite"><b className="h2">{last ? fullDay(last) : 'اختار يوم'}</b><span>{last ? days(daysBetween(start, last) + 1) : `من ${fullDay(start)}`}</span></div>
      <div className="cal" {...drag}>
        <header>
          <button type="button" className="round" aria-label="الشهر يلي قبله" disabled={isFirst} onClick={back}><ChevronRight aria-hidden /></button>
          <h3 className="h3">{MONTHS[+key.slice(5) - 1]} {num(+key.slice(0, 4))}</h3>
          <button type="button" className="round" aria-label="الشهر يلي بعده" onClick={on}><ChevronLeft aria-hidden /></button>
        </header>
        <ol key={key} ref={grid} onKeyDown={keys}>
          {[6, 0, 1, 2, 3, 4, 5].map((d) => <li key={`h${d}`} className="dow" aria-hidden>{DAYS_SHORT[d]}</li>)}
          {list.map((d, i) => (
            <li key={d} style={i ? undefined : { gridColumnStart: ((weekday(first) + 1) % 7) + 1 }} data-in={(last && d >= start && d <= last) || undefined} data-row={!i || weekday(d) === 6 ? (weekday(d) === 5 ? 'both' : 'start') : weekday(d) === 5 || i === list.length - 1 ? 'end' : undefined} data-from={d === start || undefined} data-to={d === last || undefined}>
              <button type="button" tabIndex={d === at ? 0 : -1} disabled={d < min} aria-pressed={d === last} aria-current={d === min ? 'date' : undefined} aria-label={fullDay(d)} onClick={() => pick(d)}>{num(+d.slice(8))}</button>
            </li>
          ))}
        </ol>
      </div>
      <div className="row"><button type="button" className="btn main f1" disabled={!last} onClick={() => { if (last !== value) onPick(last!); close(); }}>تمام</button><button type="button" className="btn soft" onClick={close}>رجوع</button></div>
    </>
  );
}

/** «لتاريخ», among the lengths a medicine may run. */
export function UntilChip({ value, on, start, min, onChange }: { value?: ISO; on: boolean; start: ISO; min: ISO; onChange: (d: ISO) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-pressed={on} onClick={() => setOpen(true)}>لتاريخ</button>
      {open && <Popup title="آخر يوم بتاخده فيه" onClose={() => setOpen(false)}>{(close) => <Calendar value={value} start={start} min={min} onPick={onChange} close={close} />}</Popup>}
    </>
  );
}
