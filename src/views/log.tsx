import { BellRing, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import type { ISO, Med } from '../types';
import { Bubble, lookOf, takeOff } from '../bubble';
import { addDays, DAYS_SHORT, MONTHS, PART_NAMES, PARTS, weekday } from '../lib/dates';
import { add, dayOf, index, running, stateOf, tally, weakest, zero } from '../lib/doses';
import { fullDay, num } from '../lib/words';
import { Quilt } from '../quilt';
import { goMed } from '../route';
import { useStore } from '../store';
import { PART_CLASS } from '../strip';
import { useNow } from '../ui';
import { colourOf, Days, useMeds } from './meds';

function Month({ meds, day, today, now, onDay }: { meds: Med[]; day: ISO; today: ISO; now: number; onDay: (d: ISO) => void }) {
  const log = useStore((s) => s.log);
  const byDay = useMemo(() => index(log), [log]);
  const [key, setKey] = useState(today.slice(0, 7));
  const first = `${key}-01`;
  const next = addDays(first, 32).slice(0, 7);
  const lead = (weekday(first) + 1) % 7;
  const list: ISO[] = [];
  for (let d = first; d.startsWith(key); d = addDays(d, 1)) list.push(d);
  return (
    <section className="month" aria-label="الشهر">
      <header>
        <h2 className="h2">{MONTHS[+key.slice(5) - 1]} {num(+key.slice(0, 4))}</h2>
        <div className="row">
          <button type="button" className="round" aria-label="الشهر يلي قبله" onClick={() => setKey(addDays(first, -1).slice(0, 7))}><ChevronRight aria-hidden /></button>
          <button type="button" className="round" aria-label="الشهر يلي بعده" disabled={key >= today.slice(0, 7)} onClick={() => setKey(next)}><ChevronLeft aria-hidden /></button>
        </div>
      </header>
      <ol key={key}>
        {[6, 0, 1, 2, 3, 4, 5].map((d) => <li key={`h${d}`} className="dow xs" aria-hidden>{DAYS_SHORT[d]}</li>)}
        {list.map((d, i) => {
          const groups = dayOf(meds, d, log, byDay);
          const doses = groups.flatMap((g) => g.doses);
          const t = zero();
          for (const x of doses) add(t, x, now);
          const open = doses.some((x) => ['now', 'late', 'later'].includes(stateOf(x, now)));
          const say = !doses.length ? 'ما في أدوية' : d > today ? 'لسا' : t.missed ? (t.taken ? `انأخد ${num(t.taken)} من ${num(t.due)}` : 'ما انأخد شي') : open ? 'لسا مفتوح' : t.taken === t.due ? 'انأخدوا كلهم' : t.taken ? `انأخد ${num(t.taken)}، وتخطّيت ${num(t.skipped)}` : 'تخطّيتهم';
          return (
            <li key={d} style={{ ...(i ? {} : { gridColumnStart: lead + 1 }), '--i': Math.min(i, 31) } as CSSProperties}>
              <button type="button" aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => onDay(d)} aria-label={`${fullDay(d)}، ${say}`}><Quilt groups={groups} now={now} /><span className="xs num">{num(+d.slice(8))}</span></button>
            </li>
          );
        })}
      </ol>
      <ul className="legend s dim">{PARTS.map((p) => <li key={p} className={PART_CLASS[p]}><i />{PART_NAMES[p]}</li>)}<li><i className="gone" />فات</li><li>لون فاتح: نقص منه شي</li></ul>
    </section>
  );
}

export function LogPage({ day, onDay }: { day: ISO; onDay: (d: ISO) => void }) {
  const log = useStore((s) => s.log);
  const { meds } = useMeds();
  const { now, today } = useNow();
  const from = addDays(today, -29);
  const key = meds.map((m) => m.id).join();
  const { t, weak, parts, each } = useMemo(() => {
    const byDay = index(log);
    const parts = new Map(PARTS.map((p) => [p, zero()]));
    for (let d = from; d <= today; d = addDays(d, 1)) for (const g of dayOf(meds, d, log, byDay)) for (const x of g.doses) add(parts.get(g.part)!, x, now);
    return { t: tally(meds, from, today, log, now), weak: weakest(meds, from, today, log, now), parts: [...parts].filter(([, x]) => x.due), each: meds.map((m) => ({ m, t: tally([m], from, today, log, now) })).filter((x) => x.t.due > 0) };
  }, [key, meds.length, from, today, log, now]);
  const pct = t.due ? Math.round((t.taken / t.due) * 100) : 0;
  return (
    <div className="log">
      <header className="page-head"><h1 className="h0">السجل</h1><a className="btn soft sm" href="#/doctor"><FileText aria-hidden />ورقة للدكتور</a></header>
      <Month meds={meds} day={day} today={today} now={now} onDay={onDay} />
      {t.due > 0 ? (
        <section className="sum">
          <div><h2 className="h1 num">خدت {num(t.taken)} من {num(t.due)} جرعة</h2>
            <p className="s dim num">بآخر {num(30)} يوم{t.due >= 10 && `، يعني ${num(pct)}٪`}. {t.taken > 0 && `${t.onTime === t.taken ? 'كلهم' : `منهم ${num(t.onTime)}`} بوقتهم`}{t.skipped > 0 && `، وتخطّيت ${num(t.skipped)}`}{t.missed > 0 && `، وفات ${num(t.missed)}`}.</p></div>
          <ul className="bars">{parts.map(([p, x], i) => <li key={p} className={PART_CLASS[p]}><p className="line"><span className="t">{PART_NAMES[p]}</span><span className="ss num dim">{num(x.taken)} من {num(x.due)}</span></p><span className="bar" aria-hidden><i style={{ transform: `scaleX(${x.taken / x.due})`, '--i': i } as CSSProperties} /></span></li>)}</ul>
          {weak && <p className={`note ${PART_CLASS[weak.part]} tinted`}><BellRing aria-hidden /><span className="s num">أكتر شي عم ينتسى دوا {PART_NAMES[weak.part]}: فات {num(weak.missed)} من {num(weak.due)}. جرّب تشغّل إله التنبيه القوي، أو اسأل دكتورك إذا بيزبط تغيّر وقته.</span></p>}
        </section>
      ) : <p className="b dim">لسا ما في شي ينعد. أول ما تبلّش تاخد أدويتك، بيبان هون كيف ماشي الحال.</p>}
      {each.length > 0 && (
        <section className="each">
          <h2 className="h2">دوا دوا</h2>
          <ul>
            {each.map(({ m, t: x }) => (
              <li key={m.id} className={colourOf(m, today)}>
                <button type="button" onClick={(e) => { takeOff(m.id, e.currentTarget.querySelector('.bub')); goMed(m.id); }}><Bubble mini look={lookOf(m)} state={running(m, today) ? 'in' : 'off'} /><b className="h3">{m.name}</b><span className="ss num dim">{num(x.taken)} من {num(x.due)}</span></button>
                <Days m={m} from={from} to={today} now={now} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
