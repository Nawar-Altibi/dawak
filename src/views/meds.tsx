import { Pencil, Plus } from 'lucide-react';
import type { Med } from '../types';
import { MedWell } from '../blister';
import { addDays, daysBetween, toHM } from '../lib/dates';
import { dosesOf, goneBy, index, leftIn, needOf, planOn, running, runsOut, stateOf, tally, twin } from '../lib/doses';
import { amount, clock, dayMonth, days, foodHint, fullDay, medsOf, num, planWords } from '../lib/words';
import { openForm, openSheet, undoable, usePerson, useStore } from '../store';
import { Sure, useNow } from '../ui';

function stockWords(m: Med, left: number | null, end: string | null, today: string): string {
  if (left === null) return '';
  if (left === 0) return 'العلبة فاضية';
  const n = end ? daysBetween(today, end) : null;
  return `ضل ${amount(left, m.unit)}${n === null ? '' : n === 0 ? '، ما بيكفوا اليوم' : `، بيكفوا ${days(n)}`}`;
}

export function Meds() {
  const { meds: all, log, settings } = useStore();
  const me = usePerson();
  const { now, today } = useNow();
  const meds = all.filter((m) => m.personId === me?.id).sort((a, b) => a.order - b.order);
  const groups = [
    ['بمواعيد', meds.filter((m) => running(m, today) && planOn(m, today)?.kind !== 'need')],
    ['عند اللزوم', meds.filter((m) => running(m, today) && planOn(m, today)?.kind === 'need')],
    ['واقفة أو خالصة', meds.filter((m) => !running(m, today))],
  ] as const;
  return (
    <div className="meds">
      <header className="page-head"><h1>{medsOf(me?.name)}</h1><button type="button" className="btn main" onClick={() => openForm({})}><Plus aria-hidden />ضيف دوا</button></header>
      {!meds.length && <p className="muted">ما في شي لسا. ضيف أول دوا، وبيطلع بظرف اليوم لحاله.</p>}
      {groups.map(([name, list]) => list.length > 0 && (
        <section key={name} className="plain">
          <h2>{name}</h2>
          <ul className="boxes">
            {list.map((m) => {
              const left = leftIn(m, log);
              const end = runsOut(m, log, now);
              const low = left === 0 || (!!end && end <= addDays(today, settings.warn));
              const plan = planOn(m, today) ?? m.plans[0];
              return (
                <li key={m.id}>
                  <button type="button" onClick={() => openSheet({ type: 'med', id: m.id })}>
                    <MedWell med={m} state={running(m, today) ? 'in' : 'off'} />
                    <span className="who">
                      <b>{m.name}{m.strength && <em>{m.strength}</em>}</b>
                      <span>{plan.until && plan.until < today ? `خلص ${dayMonth(plan.until)}` : planWords(plan)}</span>
                      {left !== null && <small data-wait={low ? '' : undefined}>{stockWords(m, left, end, today)}</small>}
                      {(end || left === 0) && <span className="gauge" data-low={low || undefined} aria-hidden><i style={{ width: `${left && end ? Math.min(100, Math.max(6, (daysBetween(today, end) / 30) * 100)) : 0}%` }} /></span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** A row of days, each a small blister. */
export function Days({ m, from, to, now }: { m: Med; from: string; to: string; now: number }) {
  const log = useStore((s) => s.log);
  const byDay = index(log);
  const list = Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));
  return (
    <ol className="days">
      {list.map((d) => {
        const st = dosesOf(m, d, log, byDay).map((x) => stateOf(x, now));
        const s = !st.length ? 'none' : st.every((x) => x === 'taken') ? 'full' : st.includes('missed') ? (st.includes('taken') ? 'part' : 'missed') : st.includes('skipped') ? 'skipped' : 'open';
        const say = { none: 'ما إله دوا', full: 'انأخد', missed: 'فات', part: 'انأخد شوي', skipped: 'تخطّى', open: 'لسا' }[s];
        return <li key={d} data-s={s} title={`${fullDay(d)}: ${say}`}><span className="sr">{fullDay(d)}: {say}</span></li>;
      })}
    </ol>
  );
}

/** Everything about one medicine, in a sheet. */
export function MedPage({ m, close }: { m: Med; close: () => void }) {
  const { log, meds, setPlan, removeMed, mark } = useStore();
  const { now, today } = useNow();
  const plan = planOn(m, today) ?? m.plans[0];
  const on = running(m, today);
  const left = leftIn(m, log);
  const end = runsOut(m, log, now);
  const other = twin(m, meds, today);
  const need = plan.kind === 'need' ? needOf(m, today, log, now) : null;
  const first = m.plans[0].id > addDays(today, -13) ? m.plans[0].id : addDays(today, -13);
  const t = tally([m], first, today, log, now);
  const last = [...m.plans].reverse().find((p) => p.kind !== 'off');
  const again = () => {
    if (!last) return;
    const { until: _until, gone: _gone, ...rest } = last;
    undoable(`رجع ${m.name}`, () => setPlan(m.id, { ...rest, id: today, anchor: today, gone: goneBy(last.slots, null, now) }));
  };
  return (
    <div className="med-page">
      <div className="dose-head">
        <div className="wells"><MedWell med={m} n={plan.slots[0]?.n} state={on ? 'in' : 'off'} /></div>
        <div>
          <p><b>{[m.strength, m.ingredient].filter(Boolean).join('، ') || 'بلا اسم علمي'}</b></p>
          <p>{plan.until && plan.until < today ? `خلص ${dayMonth(plan.until)}` : planWords(plan)}</p>
          {plan.kind !== 'need' && plan.kind !== 'off' && <p>{[amount(plan.slots[0]?.n ?? 1, m.unit), foodHint(m)].filter(Boolean).join('، ')}{plan.until && plan.until >= today && `، لحد ${dayMonth(plan.until)}`}</p>}
        </div>
      </div>
      {other && <p className="advice">في كمان {other.name} بنفس المادة ({m.ingredient}). ممكن يكون نفس الدوا مرتين، فاسأل الصيدلي.</p>}
      {m.why && <p className="fact"><b>لشو؟</b> {m.why}</p>}
      {m.note && <p className="fact"><b>ملاحظة:</b> {m.note}</p>}

      <div className="box-line">
        <p>{left === null ? 'ما عم نعدّ شو بالعلبة' : stockWords(m, left, end, today)}</p>
        <button type="button" className="btn soft" onClick={() => openSheet({ type: 'stock', med: m.id })}>{left === null ? 'عدّها' : 'جبت علبة'}</button>
      </div>

      {need ? need.today.length > 0 && (
        <section><h3>اليوم</h3>
          <ul className="takes">{need.today.map(({ key, entry }) => <li key={key}><span>{clock(toHM(new Date(entry.at)))}، {amount(entry.n, m.unit)}</span><button type="button" className="link" onClick={() => undoable('انمسحت', () => mark({ [key]: null }))}>امسحها</button></li>)}</ul>
        </section>
      ) : t.due > 0 && (
        <section>
          <h3>آخر أسبوعين: {num(t.taken)} من {num(t.due)}</h3>
          <Days m={m} from={first} to={today} now={now} />
          <p className="ends" aria-hidden><span>{dayMonth(first)}</span><span>اليوم</span></p>
        </section>
      )}

      <div className="stack">
        <button type="button" className="btn main" onClick={() => { close(); openForm({ id: m.id }); }}><Pencil aria-hidden />عدّل</button>
        {on ? (
          <Sure ask={`بيوقف ${m.name} من اليوم، وبيضل سجلّه. اسأل دكتورك قبل ما توقف دوا دايم.`} yes="وقّفه" onYes={() => { close(); undoable(`وقف ${m.name}`, () => setPlan(m.id, { id: today, kind: 'off', slots: [] })); }}>{(open) => <button type="button" className="btn quiet" onClick={open}>وقّف هالدوا</button>}</Sure>
        ) : <button type="button" className="btn soft" onClick={again}>رجّعه من اليوم</button>}
        <Sure ask={`بينحذف ${m.name} وكل سجلّه. إذا بس بطّلت تاخده، وقّفه أحسن.`} yes="احذف" onYes={() => { close(); undoable(`انحذف ${m.name}`, () => removeMed(m.id)); }}>{(open) => <button type="button" className="btn quiet" onClick={open}>احذفه</button>}</Sure>
      </div>
    </div>
  );
}
