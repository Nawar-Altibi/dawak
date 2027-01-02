import { ChevronRight, CirclePause, Hand, Info, PackagePlus, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import type { Med } from '../types';
import { Box, COUNTED } from '../box';
import { Bubble, land, lookOf, takeOff } from '../bubble';
import { addDays, DAYS, daysBetween, PART_NAMES, partOf, toHM } from '../lib/dates';
import { dosesOf, goneBy, index, leftIn, needOf, planOn, running, runsOut, stateOf, tally, twin } from '../lib/doses';
import { amount, clock, dayMonth, days, foodHint, fullDay, hours, medsOf, num, planWords } from '../lib/words';
import { goBack, goMed, openForm } from '../route';
import { openSheet, undoable, usePerson, useStore } from '../store';
import { PART_CLASS } from '../strip';
import { Sure, useNow } from '../ui';

/** Today's plan, or the last there was before it was stopped. */
const planNow = (m: Med, today: string) => { const p = planOn(m, today); return p && p.kind !== 'off' ? p : [...m.plans].reverse().find((x) => x.kind !== 'off') ?? m.plans[0]; };
/** The colour a medicine wears: that of its first hour. */
export const colourOf = (m: Med, today: string) => { const p = planNow(m, today); return p.kind === 'need' || !p.slots.length || !running(m, today) ? 'px' : PART_CLASS[partOf(p.slots[0].t)]; };

function Times({ m, today }: { m: Med; today: string }) {
  const p = planNow(m, today);
  if (p.kind === 'need') return <span className="tags"><span className="tag-chip px ss"><Hand aria-hidden />عند اللزوم</span></span>;
  return <span className="tags">{p.slots.map((s) => <span key={s.t} className={`tag-chip ss num ${PART_CLASS[partOf(s.t)]}`}>{PART_NAMES[partOf(s.t)]} {clock(s.t)}</span>)}</span>;
}

export function useMeds() {
  const all = useStore((s) => s.meds);
  const me = usePerson();
  return { me, meds: all.filter((m) => m.personId === me?.id).sort((a, b) => a.order - b.order) };
}

/** All of them, each with the days its box still lasts. On a laptop the one chosen is open beside the list. */
export function Meds({ chosen, wide }: { chosen?: string; wide?: boolean }) {
  const { log, settings } = useStore();
  const { me, meds } = useMeds();
  const { now, today } = useNow();
  const groups = [
    ['بمواعيد', meds.filter((m) => running(m, today) && planOn(m, today)?.kind !== 'need')],
    ['عند اللزوم', meds.filter((m) => running(m, today) && planOn(m, today)?.kind === 'need')],
    ['واقفة أو خالصة', meds.filter((m) => !running(m, today))],
  ] as const;
  const open = wide ? meds.find((m) => m.id === chosen) ?? groups.flatMap(([, l]) => l)[0] : undefined;
  return (
    <div className="meds" data-two={!!open || undefined} data-chosen={(!!open && open.id === chosen) || undefined}>
      <header className="page-head"><h1 className="h0">{medsOf(me?.name)}</h1><button type="button" className="btn main sm" onClick={() => openForm()}><Plus aria-hidden />ضيف دوا</button></header>
      {!meds.length && <p className="b dim">ما في شي لسا. ضيف أول دوا، وبيطلع بظرف اليوم لحاله.</p>}
      <div className="shelf">
        {groups.map(([name, list]) => list.length > 0 && (
          <section key={name}>
            <h2 className="ss dim"><span>{name}</span>{list.some((m) => runsOut(m, log, now) || leftIn(m, log) === 0) && <span aria-hidden>بيكفّوا</span>}</h2>
            <ul>
              {list.map((m) => {
                const left = leftIn(m, log);
                const end = runsOut(m, log, now);
                const n = left === 0 ? 0 : end ? daysBetween(today, end) : null;
                const on = running(m, today);
                const p = planOn(m, today) ?? m.plans[0];
                return (
                  <li key={m.id}>
                    <button type="button" className={`med-row ${colourOf(m, today)}`} aria-current={m === open || undefined} onClick={(e) => { takeOff(m.id, e.currentTarget.querySelector('.bub')); goMed(m.id); }}>
                      <Bubble look={lookOf(m)} state={on ? 'in' : 'off'} />
                      <span className="who">
                        <span className="title"><b className="h3">{m.name}</b>{m.strength && <span className="s dim num">{m.strength}</span>}</span>
                        {on ? <Times m={m} today={today} /> : <span className="s dim">{p.until && p.until < today ? `خلص ${dayMonth(p.until)}` : 'وقّفته'}</span>}
                      </span>
                      {n !== null && <span className="lasts" data-low={n <= settings.warn || undefined} aria-label={n ? `العلبة بتكفي ${days(n)}` : left ? 'ما بيكفوا اليوم' : 'العلبة فاضية'}>{n ? <><b className="h2 num">{num(n)}</b><span className="xs">{n > 2 && n < 11 ? 'أيام' : 'يوم'}</span></> : <b className="ss">{left ? 'ما بيكفي' : 'فاضية'}</b>}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {open && <MedPage key={open.id} m={open} beside />}
    </div>
  );
}

/** A row of days, each a small piece of the strip. */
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

const lil = (w: string) => (w.startsWith('ال') ? `لل${w.slice(2)}` : `لـ${w}`);

/** Everything about one medicine: a page on the phone, half a page beside the list on a laptop. */
export function MedPage({ m, beside }: { m: Med; beside?: boolean }) {
  const { log, meds, settings, setPlan, removeMed, mark } = useStore();
  const { now, today } = useNow();
  const hero = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => land(m.id, hero.current), [m.id]);
  const plan = planNow(m, today);
  const on = running(m, today);
  const left = leftIn(m, log);
  const end = runsOut(m, log, now);
  const lasts = end ? daysBetween(today, end) : null;
  const other = twin(m, meds, today);
  const need = on && plan.kind === 'need' ? needOf(m, today, log, now) : null;
  const first = m.plans[0].id > addDays(today, -13) ? m.plans[0].id : addDays(today, -13);
  const t = tally([m], first, today, log, now);
  const again = () => {
    const { until: _until, gone: _gone, ...rest } = plan;
    undoable(`رجع ${m.name}`, () => setPlan(m.id, { ...rest, id: today, anchor: today, gone: goneBy(plan.slots, null, now) }));
  };
  const over = planOn(m, today)?.until;
  const when = !on ? (over && over < today ? `خلص ${dayMonth(over)}` : 'واقف')
    : plan.kind === 'need' ? [amount(plan.dose ?? 1, m.unit), plan.gap && `كل ${hours(plan.gap)} أو أكتر`, plan.max && `لحد ${amount(plan.max, m.unit)} باليوم`].filter(Boolean).join('، ')
    : [plan.kind === 'daily' ? '' : plan.kind === 'days' ? (plan.days ?? []).map((d) => DAYS[d]).join(' و') : planWords({ ...plan, slots: [] }).replace(/، $/, ''),
      plan.slots.every((s) => s.n === plan.slots[0].n) ? amount(plan.slots[0]?.n ?? 1, m.unit) : plan.slots.map((s) => `${amount(s.n, m.unit)} ${PART_NAMES[partOf(s.t)]}`).join('، '),
      plan.until && `لحد ${dayMonth(plan.until)}`].filter(Boolean).join('، ');
  const Title = beside ? 'h2' : 'h1';
  return (
    <article className={`med-page ${colourOf(m, today)}`} data-beside={beside || undefined}>
      <div className="stage">
        <button type="button" className="round" data-narrow={beside || undefined} aria-label="رجوع" onClick={() => goBack('meds')}><ChevronRight aria-hidden /></button>
        <div ref={hero} className="hero"><Bubble look={lookOf(m, plan.slots[0]?.n)} state={on ? 'in' : 'off'} /></div>
      </div>
      <header>
        <div className="title"><Title className="h0">{m.name}</Title>{m.strength && <span className="t dim num">{m.strength}</span>}</div>
        {(m.why || foodHint(m)) && <p className="b">{[m.why && lil(m.why), foodHint(m)].filter(Boolean).join('، ')}</p>}
        <p className="s dim num">{[m.ingredient, when].filter(Boolean).join('، ')}</p>
        {on && <Times m={m} today={today} />}
      </header>
      {other && <p className="note bad-note"><Info aria-hidden /><span className="s">في كمان {other.name} بنفس المادة ({m.ingredient}). ممكن يكون نفس الدوا مرتين، فاسأل الصيدلي.</span></p>}
      {m.note && <p className="b"><b className="bb">ملاحظة:</b> {m.note}</p>}

      <section>
        <div className="line">
          <div><h3 className="h2">{left === null ? 'شو بالعلبة؟' : left ? `ضل ${amount(left, m.unit)}` : 'العلبة فاضية'}</h3>
            {left === null ? <p className="b dim">ما عم نعدّها.</p> : lasts !== null && left > 0 && <p className="b num" data-low={lasts <= settings.warn || undefined}>{lasts ? `بيكفّوا ${days(lasts)}` : 'ما بيكفوا اليوم'}</p>}</div>
          <button type="button" className="btn soft sm" onClick={() => openSheet({ type: 'stock', med: m.id })}><PackagePlus aria-hidden />{left === null ? 'عدّها' : 'جبت علبة'}</button>
        </div>
        {left !== null && (COUNTED.includes(m.unit) ? <Box med={m} left={left} label={left ? `ضل ${amount(left, m.unit)}` : 'العلبة فاضية'} />
          : lasts !== null && <span className="bar" aria-hidden><i style={{ transform: `scaleX(${Math.min(1, lasts / 30)})` }} /></span>)}
      </section>

      {need ? need.today.length > 0 && (
        <section><h3 className="h2">اليوم</h3>
          <ul className="takes">{need.today.map(({ key, entry }) => <li key={key} className="line"><span className="t num">{clock(toHM(new Date(entry.at)))}، {amount(entry.n, m.unit)}</span><button type="button" className="link" onClick={() => undoable('انمسحت', () => mark({ [key]: null }))}>امسحها</button></li>)}</ul>
        </section>
      ) : t.due > 0 && (
        <section>
          <div className="line"><h3 className="h2">آخر أسبوعين</h3><span className="t num">{num(t.taken)} من {num(t.due)}</span></div>
          <Days m={m} from={first} to={today} now={now} />
          <p className="line s dim num" aria-hidden><span>{dayMonth(first)}</span><span>اليوم</span></p>
        </section>
      )}

      <div className="acts">
        <button type="button" className="btn main sm" onClick={() => openForm(m.id)}><Pencil aria-hidden />عدّل</button>
        {on ? <button type="button" className="btn soft sm" onClick={() => openSheet({ type: 'stop', med: m.id })}><CirclePause aria-hidden />وقّفه</button>
          : <button type="button" className="btn soft sm" onClick={again}><RotateCcw aria-hidden />رجّعه من اليوم</button>}
        <Sure ask={`بينحذف ${m.name} وكل سجلّه. إذا بس بطّلت تاخده، وقّفه أحسن.`} yes="احذف" onYes={() => { if (!beside) goBack('meds'); undoable(`انحذف ${m.name}`, () => removeMed(m.id)); }}>{(ask) => <button type="button" className="btn red sm" onClick={ask}><Trash2 aria-hidden />احذفه</button>}</Sure>
      </div>
    </article>
  );
}
