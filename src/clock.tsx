import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { HM } from './types';
import { Bubble } from './bubble';
import { knock } from './motion';
import type { Look } from './pictures';
import { PART_CLASS } from './strip';
import { Popup } from './popup';
import { PART_NAMES, partOf } from './lib/dates';
import { angle, join, pointed, pulled, split, stepped, typedIn, type Hand } from './lib/dial';
import { clock, clockLong, readNumber } from './lib/words';
import { Choice } from './ui';

const TWELVE = Array.from({ length: 12 }, (_, i) => i);
const PLAIN: Look = { form: 'round', c1: 'white', c2: 'white' };

/** Our own clock, in the colour of the hour it shows: the pill is its hand. Round the hours it goes by quarters; the minutes, pressed, go one by one. */
function Clock({ value, look = PLAIN, onPick, close }: { value: HM; look?: Look; onPick: (t: HM) => void; close: () => void }) {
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
    const at = [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2] as const;
    const next = hand === 'h' && finger.current!.moved ? pulled(t, ...at) : pointed(t, hand, ...at, !finger.current!.moved);
    if (next !== t) { knock(3); setT(next); }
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

  const [held, setHeld] = useState(false);
  return (
    <>
      <Choice label="أي نص من اليوم" value={h < 12 ? 'am' : 'pm'} options={[['am', 'قبل الضهر'], ['pm', 'بعد الضهر']]} onChange={(v) => { knock(); setT(join((h % 12) + (v === 'pm' ? 12 : 0), m)); }} />
      <div className={`dial ${PART_CLASS[partOf(t)]}`} data-held={held || undefined}>
        <div
          className="face" aria-hidden
          onPointerDown={(e) => { if (!e.isPrimary || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); finger.current = { x: e.clientX, y: e.clientY, moved: false }; setHeld(true); follow(e); }}
          onPointerMove={(e) => { const f = finger.current; if (!f || !e.isPrimary) return; if (!f.moved && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 9) return; f.moved = true; follow(e); }}
          onPointerUp={() => { finger.current = null; setHeld(false); }}
          onPointerCancel={() => { finger.current = null; setHeld(false); }}
        >
          <div key={hand} className="hours">
            {TWELVE.map((i) => {
              const at = { left: `${50 + 37.5 * Math.sin((i * Math.PI) / 6)}%`, top: `${50 - 37.5 * Math.cos((i * Math.PI) / 6)}%` };
              return <span key={i} className="t num" style={at}>{clock(hand === 'h' ? join(i, 0) : join(1, i * 5)).split(':')[hand === 'h' ? 0 : 1]}</span>;
            })}
          </div>
          <div className="hand" style={{ rotate: `${turn.current}deg` }}><div style={{ rotate: `${-turn.current}deg` }}><Bubble look={look} mini /></div></div>
        </div>
        <div className="reads">
          <div dir="ltr" className="n2 num">{part('h', hh, h, 23, 'الساعة')}<i aria-hidden>:</i>{part('m', mm, m, 59, 'الدقيقة')}</div>
          <span className="t" aria-live="polite">{PART_NAMES[partOf(t)]}</span>
        </div>
      </div>
      <p className="s dim">{hand === 'h' ? 'اسحب الحبة حوالين الساعة. للدقيقة بالظبط، اضغط الدقايق.' : 'هلق الحبة عالدقايق. لترجع للساعة، اضغطها.'}</p>
      <div className="row"><button type="button" className="btn main f1" onClick={done}>تمام</button><button type="button" className="btn soft" onClick={close}>رجوع</button></div>
    </>
  );
}

/** A time in our own words, «٨:٠٠ الصبح», in the colour of its part of the day. It opens our own clock. */
export function TimeField({ value, onChange, label, look, className = '', children }: { value: HM; onChange: (t: HM) => void; label: string; look?: Look; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`time ${PART_CLASS[partOf(value)]} ${className}`} aria-haspopup="dialog" aria-label={`${label}: ${clockLong(value)}`} onClick={() => setOpen(true)}>{children ?? <span className="num">{clockLong(value)}</span>}</button>
      {open && <Popup title={label} onClose={() => setOpen(false)}>{(close) => <Clock value={value} look={look} onPick={onChange} close={close} />}</Popup>}
    </>
  );
}
