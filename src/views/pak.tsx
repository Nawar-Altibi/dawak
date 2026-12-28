import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import type { ISO } from '../types';
import { Well } from '../blister';
import { addDays, DAYS, MONTHS, PART_NAMES, PARTS, weekday, weekStart } from '../lib/dates';
import { dayOf, index, stateOf } from '../lib/doses';
import { fullDay, num } from '../lib/words';
import { usePerson, useStore } from '../store';
import { useNow } from '../ui';

/** The week as the pharmacist packs it: a column for each day, a row for each part of it. */
export function Pak({ day, onDay }: { day: ISO; onDay: (d: ISO) => void }) {
  const { meds: all, log } = useStore();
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
  return (
    <div className="pak-page">
      <header className="page-head">
        <h1>{from === weekStart(today) ? 'هالأسبوع' : title}</h1>
        <div className="row"><button type="button" className="icon-btn" aria-label="الأسبوع يلي قبله" onClick={() => onDay(addDays(day, -7))}><ChevronRight aria-hidden /></button><span>{title}</span><button type="button" className="icon-btn" aria-label="الأسبوع يلي بعده" onClick={() => onDay(addDays(day, 7))}><ChevronLeft aria-hidden /></button></div>
      </header>
      {!rows.length ? <p className="muted">ما في مواعيد هالأسبوع.</p> : (
        <div className="pak" style={{ '--rows': rows.length } as React.CSSProperties}>
          <div className="pak-names" aria-hidden><span />{rows.map((p) => <span key={p}>{PART_NAMES[p]}</span>)}</div>
          {week.map((d, i) => {
            const doses = cols[i].flatMap((g) => g.doses);
            const done = doses.filter((x) => x.entry?.s === 't').length;
            return (
              <button key={d} type="button" className="pak-day" aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => onDay(d)} aria-label={`${fullDay(d)}، ${doses.length ? `انأخد ${num(done)} من ${num(doses.length)}` : 'ما في أدوية'}`}>
                <span className="pak-head"><b>{DAYS[weekday(d)]}</b>{num(+d.slice(8))}</span>
                {rows.map((p) => {
                  const here = cols[i].filter((g) => g.part === p).flatMap((g) => g.doses);
                  return (
                    <span key={p} className="cavity" data-n={Math.min(here.length, 9)}>
                      {here.slice(0, 9).map((x) => { const s = stateOf(x, now); return <Well key={x.key} id={x.key} form={x.med.form} c1={x.med.c1} c2={x.med.c2} half={x.n === 0.5} state={s === 'taken' ? 'out' : s === 'skipped' ? 'off' : 'in'} className={s === 'missed' ? 'mini missed' : 'mini'} />; })}
                    </span>
                  );
                })}
              </button>
            );
          })}
        </div>
      )}
      <ul className="key"><li><i className="k-in" />لسا بمكانها</li><li><i className="k-out" />انأخدت</li><li><i className="k-miss" />فاتت</li></ul>
    </div>
  );
}
