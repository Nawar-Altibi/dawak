import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ISO, Med } from '../types';
import { MedWell } from '../blister';
import { addDays, DAYS_SHORT, MONTHS, PART_NAMES, weekday } from '../lib/dates';
import { add, dosesOf, index, running, stateOf, tally, weakest, zero } from '../lib/doses';
import { fullDay, medsOf, num } from '../lib/words';
import { openSheet, usePerson, useStore } from '../store';
import { useNow } from '../ui';
import { Days } from './meds';

function Month({ meds, today, now, onDay }: { meds: Med[]; today: ISO; now: number; onDay: (d: ISO) => void }) {
  const log = useStore((s) => s.log);
  const byDay = useMemo(() => index(log), [log]);
  const [key, setKey] = useState(today.slice(0, 7));
  const first = `${key}-01`;
  const next = addDays(first, 32).slice(0, 7);
  const lead = (weekday(first) + 1) % 7;
  const list: ISO[] = [];
  for (let d = first; d.startsWith(key); d = addDays(d, 1)) list.push(d);
  return (
    <section className="blister month" aria-label="الشهر">
      <header>
        <button type="button" className="icon-btn" aria-label="الشهر يلي قبله" onClick={() => setKey(addDays(first, -1).slice(0, 7))}><ChevronRight aria-hidden /></button>
        <h2>{MONTHS[+key.slice(5) - 1]} {num(+key.slice(0, 4))}</h2>
        <button type="button" className="icon-btn" aria-label="الشهر يلي بعده" disabled={key >= today.slice(0, 7)} onClick={() => setKey(next)}><ChevronLeft aria-hidden /></button>
      </header>
      <ol className="grid">
        {[6, 0, 1, 2, 3, 4, 5].map((d) => <li key={`h${d}`} className="dow" aria-hidden>{DAYS_SHORT[d]}</li>)}
        {list.map((d, i) => {
          const t = zero();
          const doses = meds.flatMap((m) => dosesOf(m, d, log, byDay));
          for (const x of doses) add(t, x, now);
          const open = doses.some((x) => ['now', 'late', 'later'].includes(stateOf(x, now)));
          const s = !doses.length ? 'none' : d > today ? 'later' : t.missed ? (t.taken ? 'part' : 'missed') : open ? 'open' : t.taken ? 'full' : 'skipped';
          const say = { none: 'ما في أدوية', later: 'لسا', open: 'لسا مفتوح', full: 'انأخدوا كلهم', part: `انأخد ${num(t.taken)} من ${num(t.due)}`, missed: 'ما انأخد شي', skipped: 'تخطّيتهم' }[s];
          return (
            <li key={d} style={i ? undefined : { gridColumnStart: lead + 1 }}>
              <button type="button" data-s={s} aria-current={d === today ? 'date' : undefined} onClick={() => onDay(d)} aria-label={`${fullDay(d)}، ${say}`}
                style={s === 'part' ? { '--p': `${(t.taken / t.due) * 100}%` } as React.CSSProperties : undefined}><i /><span>{num(+d.slice(8))}</span></button>
            </li>
          );
        })}
      </ol>
      <ul className="key"><li data-s="full"><i />كلهم</li><li data-s="part" style={{ '--p': '60%' } as React.CSSProperties}><i />شوي منهم</li><li data-s="missed"><i />ولا واحد</li></ul>
    </section>
  );
}

export function LogPage({ onDay }: { onDay: (d: ISO) => void }) {
  const { meds: all, log } = useStore();
  const me = usePerson();
  const { now, today } = useNow();
  const meds = useMemo(() => all.filter((m) => m.personId === me?.id), [all, me?.id]);
  const from = addDays(today, -29);
  const t = useMemo(() => tally(meds, from, today, log, now), [meds, from, today, log, now]);
  const weak = useMemo(() => weakest(meds, from, today, log, now), [meds, from, today, log, now]);
  const each = meds.map((m) => ({ m, t: tally([m], from, today, log, now) })).filter((x) => x.t.due > 0);
  const pct = t.due ? Math.round((t.taken / t.due) * 100) : 0;
  return (
    <div className="log">
      <header className="page-head"><h1>سجل {medsOf(me?.name)}</h1><a className="btn soft" href="#/doctor"><FileText aria-hidden />ورقة للدكتور</a></header>
      <Month meds={meds} today={today} now={now} onDay={onDay} />
      {t.due > 0 ? (
        <section className="plain">
          <h2 className="spaced">آخر ٣٠ يوم</h2>
          <div className="panel sum">
          <span className="meter" aria-hidden><i style={{ '--p': `${pct}%` } as React.CSSProperties} /></span>
          <p className="big-line">خدت {num(t.taken)} من {num(t.due)} جرعة{t.due >= 10 && `، يعني ${num(pct)}٪`}.</p>
          {t.taken > 0 && <p className="muted">{t.onTime === t.taken ? 'كلهم' : `منهم ${num(t.onTime)}`} بوقتهم{t.skipped > 0 && `، وتخطّيت ${num(t.skipped)}`}{t.missed > 0 && `، وفات ${num(t.missed)}`}.</p>}
          </div>
          {weak && <p className="advice">أكتر شي عم ينتسى دوا {PART_NAMES[weak.part]}: فات {num(weak.missed)} من {num(weak.due)}. جرّب تشغّل إله التنبيه القوي، أو اسأل دكتورك إذا بيزبط تغيّر وقته.</p>}
          <ul className="each panel">
            {each.map(({ m, t: x }) => (
              <li key={m.id}>
                <button type="button" onClick={() => openSheet({ type: 'med', id: m.id })}><MedWell med={m} className="small" state={running(m, today) ? 'in' : 'off'} /><b>{m.name}</b><span>{num(x.taken)} من {num(x.due)}</span></button>
                <Days m={m} from={from} to={today} now={now} />
              </li>
            ))}
          </ul>
        </section>
      ) : <p className="muted">لسا ما في شي ينعد. أول ما تبلّش تاخد أدويتك، بيبان هون كيف ماشي الحال.</p>}
    </div>
  );
}
