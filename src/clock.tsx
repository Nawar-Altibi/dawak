import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { HM } from './types';
import { knock } from './drag';
import { Popup } from './popup';
import { PART_NAMES, partOf } from './lib/dates';
import { angle, join, pointed, split, stepped, typedIn, type Hand } from './lib/dial';
import { clock, clockLong, readNumber } from './lib/words';
import { Choice } from './ui';

const TWELVE = Array.from({ length: 12 }, (_, i) => i);

/** Our own clock: the medicine card made round, in whatever colours the page wears. The phone's picker keeps its own. */
function Clock({ value, onPick, close }: { value: HM; onPick: (t: HM) => void; close: () => void }) {
  const [t, setT] = useState(value);
  const [hand, setHand] = useState<Hand>('h');
  const [h, m] = split(t);
  const [hh, mm] = clock(t).split(':');
  const turn = useRef(0);
  turn.current = angle(t, hand, turn.current);

  const done = () => { if (t !== value) onPick(t); close(); };

  const finger = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const follow = (e: PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    const next = pointed(t, hand, e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2, !finger.current!.moved);
    if (next !== t) { knock(); setT(next); }
  };

  const typed = useRef({ text: '', at: 0 });
  const go = (to: Hand) => { typed.current.text = ''; setHand(to); };
  const keys = (e: KeyboardEvent, on: Hand) => {
    if (e.key === 'Enter') { e.preventDefault(); done(); return; }
    const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (by) { e.preventDefault(); setT(stepped(t, on, by)); return; }
    const digit = e.key.length === 1 ? readNumber(e.key) : null;
    if (digit === null) return;
    const was = typed.current;
    const two = e.timeStamp - was.at < 1500 && was.text.length === 1 ? typedIn(t, on, was.text + digit) : null;
    const next = two ?? typedIn(t, on, String(digit));
    typed.current = { text: two ? '' : String(digit), at: e.timeStamp };
    if (next) setT(next);
  };
  const part = (which: Hand, text: string, now: number, max: number, name: string) => (
    <button
      type="button" role="spinbutton" aria-label={name} aria-valuenow={now} aria-valuemin={0} aria-valuemax={max} aria-valuetext={which === 'h' ? clockLong(t) : text}
      data-on={hand === which || undefined} onFocus={() => go(which)} onClick={() => go(which)} onKeyDown={(e) => keys(e, which)}
    >{text}</button>
  );

  return (
    <>
      <div className="reads">
        <div dir="ltr">{part('h', hh, h, 23, 'الساعة')}<i aria-hidden>:</i>{part('m', mm, m, 59, 'الدقيقة')}</div>
        <span>{PART_NAMES[partOf(t)]}</span>
      </div>
      <Choice label="أي نص من اليوم" value={h < 12 ? 'am' : 'pm'} options={[['am', 'قبل الضهر'], ['pm', 'بعد الضهر']]} onChange={(v) => { knock(); setT(join((h % 12) + (v === 'pm' ? 12 : 0), m)); }} />
      <div
        className="dial" aria-hidden
        onPointerDown={(e) => { if (!e.isPrimary || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); finger.current = { x: e.clientX, y: e.clientY, moved: false }; follow(e); }}
        onPointerMove={(e) => { const f = finger.current; if (!f || !e.isPrimary) return; if (!f.moved && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 9) return; f.moved = true; follow(e); }}
        onPointerUp={() => { if (finger.current && hand === 'h') go('m'); finger.current = null; }}
        onPointerCancel={() => { finger.current = null; }}
      >
        <div className="hand" style={{ rotate: `${turn.current}deg` }}><i data-between={(hand === 'm' && m % 5 > 0) || undefined} /></div>
        <div key={hand} className="hours">
          {TWELVE.map((i) => {
            const at = { left: `${50 + 40 * Math.sin((i * Math.PI) / 6)}%`, top: `${50 - 40 * Math.cos((i * Math.PI) / 6)}%` };
            const on = hand === 'h' ? h % 12 === i : m === i * 5;
            return <span key={i} style={at} data-on={on || undefined}>{clock(hand === 'h' ? join(i, 0) : join(1, i * 5)).split(':')[hand === 'h' ? 0 : 1]}</span>;
          })}
        </div>
      </div>
      <div className="row"><button type="button" className="btn quiet" onClick={close}>رجوع</button><button type="button" className="btn main" onClick={done}>تمام</button></div>
    </>
  );
}

/** A time in our own words, «٨:٠٠ الصبح», that opens our own clock. */
export function TimeField({ value, onChange, label }: { value: HM; onChange: (t: HM) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="input time" aria-haspopup="dialog" aria-label={`${label}: ${clockLong(value)}`} onClick={() => setOpen(true)}>{clockLong(value)}</button>
      {open && <Popup title={label} onClose={() => setOpen(false)}>{(close) => <Clock value={value} onPick={onChange} close={close} />}</Popup>}
    </>
  );
}
