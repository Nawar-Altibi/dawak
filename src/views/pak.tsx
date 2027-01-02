import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { ISO } from '../types';
import { Bubble, lookOf } from '../bubble';
import { addDays, DAYS, MONTHS, PART_NAMES, PARTS, partOf, weekday, weekStart } from '../lib/dates';
import { dayOf, index, stateOf } from '../lib/doses';
import { clock, fullDay, num } from '../lib/words';
import { OUT, still } from '../motion';
import { openForm } from '../route';
import { usePerson, useStore } from '../store';
import { looks, PART_CLASS, press } from '../strip';
import { useNow } from '../ui';

/** The week as the pharmacist packs it: a column for each day, a row for each part of it. Today's column is pressed like the strip. */
export function Pak({ day, onDay }: { day: ISO; onDay: (d: ISO) => void }) {
  const { meds: all, log, settings } = useStore();
  const me = usePerson();
  const { now, today } = useNow();
  const meds = useMemo(() => all.filter((m) => m.personId === me?.id), [all, me?.id]);
  const byDay = useMemo(() => index(log), [log]);
  const from = weekStart(day);
  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const cols = week.map((d) => dayOf(meds, d, log, byDay));
  const rows = PARTS.filter((p) => cols.some((c) => c.some((g) => g.part === p)));
  const end = week[6];
  const title = from.slice(5, 7) === end.slice(5, 7) ? `${num(+from.slice(8))} لـ${num(+end.slice(8))} ${MONTHS[+end.slice(5, 7) - 1]}` : `${num(+from.slice(8))} ${MONTHS[+from.slice(5, 7) - 1]} لـ${num(+end.slice(8))} ${MONTHS[+end.slice(5, 7) - 1]}`;
  // Another week comes in from its own side, a column after the other.
  const grid = useRef<HTMLDivElement>(null);
  const was = useRef(from);
  useLayoutEffect(() => {
    const way = from > was.current ? -1 : 1;
    const same = was.current === from;
    was.current = from;
    if (same || still()) return;
    grid.current?.querySelectorAll<HTMLElement>('[data-col]').forEach((c) => c.animate([{ opacity: 0, transform: `translateX(${way * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: +c.dataset.col! * 14, easing: OUT, fill: 'backwards' }));
  }, [from]);
  // The usual hour of a part, unless this person's pills in it all have another.
  const hour = (p: (typeof PARTS)[number]) => { const ts = new Set(cols.flatMap((c) => c.filter((g) => g.part === p).map((g) => g.t))); return ts.size === 1 ? [...ts][0] : ts.has(settings.slots[p]) && partOf(settings.slots[p]) === p ? settings.slots[p] : null; };

  if (!meds.length) return (
    <div className="nothing">
      <div className="pn"><Bubble look={{ form: 'capsule', c1: 'coral', c2: 'white' }} /></div>
      <h1 className="h0">{all.length ? `ضيف دوا ${me?.name === 'أنا' ? 'إلك' : `لـ${me?.name}`}` : 'ضيف أول دوا'}</h1>
      <p className="b">اسمه، شكله، وإيمتى بيتاخد. دقيقة وحدة، وبيطلع بظرف كل يوم.</p>
      <button type="button" className="btn main" onClick={() => openForm()}><Plus aria-hidden />ضيف دوا</button>
    </div>
  );
  return (
    <div className="pak-page">
      <header className="page-head">
        <h1 className="h0">{from === weekStart(today) ? 'هالأسبوع' : title}</h1>
        <div className="row">
          <button type="button" className="round" aria-label="الأسبوع يلي قبله" onClick={() => onDay(addDays(day, -7))}><ChevronRight aria-hidden /></button>
          <button type="button" className="round" aria-label="الأسبوع يلي بعده" onClick={() => onDay(addDays(day, 7))}><ChevronLeft aria-hidden /></button>
        </div>
      </header>
      {!rows.length ? <p className="b dim">ما في مواعيد هالأسبوع.</p> : (
        <div ref={grid} className="pak" style={{ '--rows': rows.length } as CSSProperties}>
          <span />
          {week.map((d, i) => {
            const doses = cols[i].flatMap((g) => g.doses);
            return (
              <button key={d} type="button" className="pak-day" data-col={i} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => onDay(d)} aria-label={`${fullDay(d)}، ${doses.length ? `انأخد ${num(doses.filter((x) => x.entry?.s === 't').length)} من ${num(doses.length)}` : 'ما في أدوية'}`}>
                <span className="xs">{DAYS[weekday(d)]}</span><b className="h3 num">{num(+d.slice(8))}</b>
              </button>
            );
          })}
          {rows.map((p) => [
            <div key={p} className={`pak-name ${PART_CLASS[p]}`}><b className="h3">{PART_NAMES[p]}</b>{hour(p) && <span className="s num">{clock(hour(p)!)}</span>}</div>,
            ...week.map((d, i) => {
              const here = cols[i].filter((g) => g.part === p).flatMap((g) => g.doses);
              return (
                <div key={`${p}${i}`} className={`pak-cell ${PART_CLASS[p]}`} data-col={i} data-now={d === today || undefined} data-n={Math.min(here.length, 5)}>
                  {here.map((x) => {
                    const s = stateOf(x, now);
                    const b = <Bubble id={x.key} mini look={lookOf(x.med, x.n)} state={looks(s)} missed={s === 'missed'} />;
                    return d === today ? <button key={x.key} type="button" className="push" title={x.med.name} aria-label={`${x.med.name}، ${clock(x.t)}${s === 'taken' ? '، انأخد' : ''}`} onClick={() => press(x, s)}>{b}</button> : <span key={x.key} title={x.med.name}>{b}</span>;
                  })}
                </div>
              );
            }),
          ])}
        </div>
      )}
      <ul className="key s dim">
        <li><span className="pn"><Bubble mini look={{ form: 'round', c1: 'pink', c2: 'pink' }} /></span>لسا بمكانها</li><li><Bubble mini state="out" />انأخدت</li><li><i className="ring" />فاتت</li>
        <li className="end">اضغط يوم لتشوف ظرفه</li>
      </ul>
    </div>
  );
}
