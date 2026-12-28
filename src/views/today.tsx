import { BellRing, CalendarDays, Check, ChevronLeft, ChevronRight, PackageOpen, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ISO, Med } from '../types';
import { MedWell } from '../blister';
import { addDays, DAYS_SHORT, PART_NAMES, partOf, toHM, weekday, weekStart } from '../lib/dates';
import { dayOf, index, leftIn, needOf, planOn, running, runsOut, stateOf, type Dose, type Group, type State } from '../lib/doses';
import { amount, clock, clockLong, dayMonth, dayName, dosesWord, foodHint, fullDay, num, span, toWhom } from '../lib/words';
import { openForm, openSheet, skip, take, takeNeeded, usePerson, useStore, type Take } from '../store';
import { Thumb, useFold } from '../glide';
import { Sun } from '../sun';
import { useNow } from '../ui';

const OPEN: State[] = ['now', 'late'];
const asTake = (d: Dose): Take => ({ med: d.med.id, day: d.day, t: d.t, n: d.n });

/** Pressing a pill. On time it is written down at once; early or late the person is asked first, because then it may be a slip. */
function press(d: Dose, s: State) {
  const at = { med: d.med.id, day: d.day, t: d.t, n: d.n };
  if (s === 'taken' || s === 'skipped') openSheet({ type: 'dose', key: d.key, ...at });
  else if (s === 'later') openSheet({ type: 'early', doses: [at] });
  else if (s === 'late' || s === 'missed') openSheet({ type: 'late', doses: [at] });
  else take([at], `انكتبت: ${d.med.name}`);
}

function Cell({ d, now }: { d: Dose; now: number }) {
  const s = stateOf(d, now);
  const words = {
    taken: `انأخد ${clock(toHM(new Date(d.entry?.at ?? 0)))}`, skipped: 'تخطّيته', missed: 'فاتك',
    late: amount(d.n, d.med.unit), now: amount(d.n, d.med.unit), later: amount(d.n, d.med.unit),
  }[s];
  const hint = s === 'now' || s === 'late' || s === 'later' ? foodHint(d.med) : '';
  return (
    <li className="cell" data-s={s}>
      <button type="button" className="press" onClick={() => press(d, s)}
        aria-label={`${d.med.name}، ${words}${hint ? `، ${hint}` : ''}. ${s === 'taken' ? 'اضغط لتشوفها أو ترجّعها' : 'اضغط لما تاخدها'}`}>
        <MedWell med={d.med} n={d.n} id={d.key} state={s === 'taken' ? 'out' : s === 'skipped' ? 'off' : 'in'} />
      </button>
      <button type="button" className="tag" onClick={() => openSheet({ type: 'dose', key: d.key, med: d.med.id, day: d.day, t: d.t })}>
        <b data-long={/\S{11}/.test(d.med.name) || undefined}>{d.med.name}</b><span>{words}</span>{hint && <span>{hint}</span>}
      </button>
    </li>
  );
}

function Strip({ g, now, lead, other }: { g: Group; now: number; lead: boolean; other: boolean }) {
  const states = g.doses.map((d) => stateOf(d, now));
  const open = g.doses.filter((_, i) => OPEN.includes(states[i]));
  const late = states.includes('late');
  const many = open.length > 1;
  const gone = g.doses.filter((_, i) => states[i] === 'missed');
  const wait = g.at - now;
  // What is over takes less room, so what is due now is on the first screen.
  const done = states.every((s) => s === 'taken');
  // The pills are let fly first; then the strip folds, and the finger is never left on something else.
  const [folded, setFolded] = useState(done);
  useEffect(() => { if (!done) { setFolded(false); return; } const t = setTimeout(() => setFolded(true), 1000); return () => clearTimeout(t); }, [done]);
  const flat = done && folded && !other;
  const just = done && !folded && !other;
  const box = useRef<HTMLElement>(null);
  useFold(box, flat);
  const note = other ? '' : open.length ? (late ? `تأخّر ${span(now - g.at)}` : wait > 60_000 ? `بعد ${span(wait)}` : 'وقته هلق') : states.includes('later') ? (lead ? `بعد ${span(wait)}` : '') : done ? `${g.doses.length > 1 ? 'انأخدوا' : 'انأخد'} ${clock(toHM(new Date(Math.max(...g.doses.map((d) => d.entry!.at)))))}` : '';
  return (
    <section ref={box} className="strip" data-lead={lead || undefined} data-late={late || undefined} data-done={flat || undefined} data-one={g.doses.length === 1 || undefined} aria-label={`${PART_NAMES[g.part]} ${clock(g.t)}`}>
      <header><h2>{PART_NAMES[g.part]}</h2><time>{clock(g.t)}</time>{note && <span className="note">{note}</span>}</header>
      <ul className="cells">{g.doses.map((d) => <Cell key={d.key} d={d} now={now} />)}</ul>
      {just ? (
        <div className="do"><p className="btn butter told"><Check aria-hidden />{g.doses.length > 1 ? 'انأخدوا' : 'انأخد'}</p></div>
      ) : open.length > 0 ? (
        <div className="do">
          <button type="button" className="btn butter" onClick={() => (late ? openSheet({ type: 'late', doses: open.map(asTake) }) : take(open.map(asTake), many ? `انكتبوا: ${dosesWord(open.length)}` : `انكتبت: ${open[0].med.name}`))}>{many ? 'خدتهم كلهم' : 'خدته'}</button>
          <button type="button" className="btn ghost" onClick={() => skip(open.map(asTake), many ? 'تخطّيتهم' : `تخطّيت ${open[0].med.name}`)}>تخطّي</button>
        </div>
      ) : gone.length > 1 && (
        <div className="do"><button type="button" className="btn ghost" onClick={() => openSheet({ type: 'late', doses: gone.map(asTake) })}>خدتهم ونسيت اكتبهم؟</button></div>
      )}
    </section>
  );
}

/** The day is done: the pharmacist's stamp. */
function Stamp({ day }: { day: ISO }) {
  return (
    <svg className="stamp" viewBox="0 0 120 120" role="img" aria-label="خلصت أدوية هاليوم">
      <circle cx="60" cy="60" r="55" /><circle cx="60" cy="60" r="47" />
      <text x="60" y="62" className="big">انأخد</text><text x="60" y="83">{dayMonth(day)}</text><path d="M48 30L57 39L74 22" />
    </svg>
  );
}

export function Week({ day, today, now, onPick, meds }: { day: ISO; today: ISO; now: number; onPick: (d: ISO) => void; meds: Med[] }) {
  const log = useStore((s) => s.log);
  const byDay = useMemo(() => index(log), [log]);
  const from = weekStart(day);
  return (
    <div className="week">
      <button type="button" className="icon-btn" aria-label="الأسبوع يلي قبله" onClick={() => onPick(addDays(day, -7))}><ChevronRight aria-hidden /></button>
      <ol>
        {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
          const all = dayOf(meds, d, log, byDay).flatMap((g) => g.doses);
          const done = all.filter((x) => x.entry).length;
          const missed = all.some((x) => stateOf(x, now) === 'missed');
          return (
            <li key={d}>
              <button type="button" aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => onPick(d)}
                aria-label={`${fullDay(d)}${all.length ? `، انأخد ${num(done)} من ${num(all.length)}` : '، ما في أدوية'}`}>
                {d === day && <Thumb />}<span>{DAYS_SHORT[weekday(d)]}</span><b>{num(+d.slice(8))}</b>
                <i data-s={!all.length ? 'none' : done === all.length ? 'full' : missed ? 'missed' : d > today ? 'none' : 'part'} />
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" className="icon-btn" aria-label="الأسبوع يلي بعده" onClick={() => onPick(addDays(day, 7))}><ChevronLeft aria-hidden /></button>
    </div>
  );
}

function People({ now, today }: { now: number; today: ISO }) {
  const { people, meds, log, setSettings } = useStore();
  const me = usePerson();
  if (people.length < 2) return null;
  return (
    <div className="people" role="group" aria-label="أدوية مين">
      {people.map((p) => {
        const due = dayOf(meds.filter((m) => m.personId === p.id), today, log).flatMap((g) => g.doses).filter((d) => OPEN.includes(stateOf(d, now))).length;
        return <button key={p.id} type="button" aria-pressed={p.id === me?.id} onClick={() => setSettings({ person: p.id })}>{p.id === me?.id && <Thumb />}{p.name}{due > 0 && <i aria-label={`عليه ${dosesWord(due)}`}>{num(due)}</i>}</button>;
      })}
    </div>
  );
}

function headline(groups: Group[], now: number): [string, string] {
  const all = groups.flatMap((g) => g.doses);
  const open = groups.filter((g) => g.doses.some((d) => OPEN.includes(stateOf(d, now))));
  const next = groups.find((g) => g.doses.some((d) => stateOf(d, now) === 'later'));
  const left = all.filter((d) => ['now', 'late', 'later'].includes(stateOf(d, now))).length;
  if (!all.length) return ['ما في أدوية اليوم', 'ارتاح، ما عليك شي.'];
  const g = open.at(-1);
  if (g) return [`${g.doses.some((d) => stateOf(d, now) === 'now') ? 'هلق' : 'تأخّر'} دوا ${PART_NAMES[g.part]}`, left > 1 ? `ضايل لليوم ${dosesWord(left)}` : 'هي آخر جرعة اليوم'];
  if (next) return [`الجاي ${clockLong(next.t)}`, left > 1 ? `ضايل لليوم ${dosesWord(left)}` : 'هي آخر جرعة اليوم'];
  return all.every((d) => d.entry?.s === 't') ? ['خلصت أدوية اليوم', 'خدتهم كلهم. لبكرا.'] : ['خلص نهار الأدوية', 'بكرا يوم جديد.'];
}

/** What is taken only when it hurts, with the hours the person wrote from the leaflet. */
function Needed({ meds, now, today }: { meds: Med[]; now: number; today: ISO }) {
  const log = useStore((s) => s.log);
  if (!meds.length) return null;
  return (
    <section className="plain">
      <h2>عند اللزوم</h2>
      <ul className="rows">
        {meds.map((m) => {
          const need = needOf(m, today, log, Math.max(now, Date.now()));
          const dose = planOn(m, today)?.dose ?? 1;
          return (
            <li key={m.id}>
              <button type="button" className="row-main" onClick={() => openSheet({ type: 'med', id: m.id })}>
                <MedWell med={m} n={dose} className="small" />
                <span className="who"><b>{m.name}</b><small data-wait={need.from ? '' : undefined}>{need.from ? `استنى ${span(need.from - now)}` : need.last ? `آخر مرة قبل ${span(now - need.last)}` : 'ما خدت منه'}</small></span>
              </button>
              <button type="button" className="btn soft" onClick={() => (need.from ? openSheet({ type: 'need', med: m.id }) : takeNeeded(m, dose))}>خدت {amount(dose, m.unit)}</button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Running({ meds, now, today }: { meds: Med[]; now: number; today: ISO }) {
  const { log, settings } = useStore();
  const low = meds.filter((m) => running(m, today)).map((m) => ({ m, end: runsOut(m, log, now), left: leftIn(m, log) }))
    .filter((x) => x.left === 0 || (x.end && x.end <= addDays(today, settings.warn)));
  if (!low.length) return null;
  return (
    <section className="plain">
      <h2>قرّب يخلص</h2>
      <ul className="rows">
        {low.map(({ m, end, left }) => (
          <li key={m.id}>
            <button type="button" className="row-main" onClick={() => openSheet({ type: 'med', id: m.id })}>
              <span className="badge"><PackageOpen aria-hidden /></span>
              <span className="who"><b>{m.name}</b><small data-wait="">{!left ? 'العلبة فاضية' : `ضل ${amount(left, m.unit)}، ${end === today ? 'ما بيكفوا اليوم' : `لحد ${dayName(addDays(end!, -1))}`}`}</small></span>
            </button>
            <button type="button" className="btn soft" onClick={() => openSheet({ type: 'stock', med: m.id })}>جبت غيره</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Today({ day, onDay, bell, wide }: { day: ISO; onDay: (d: ISO) => void; bell?: () => void; wide?: boolean }) {
  const { meds: all, log } = useStore();
  const me = usePerson();
  const { now, today } = useNow();
  const meds = useMemo(() => all.filter((m) => m.personId === me?.id), [all, me?.id]);
  const groups = useMemo(() => dayOf(meds, day, log), [meds, day, log]);
  const isToday = day === today;
  const doses = groups.flatMap((g) => g.doses);
  const [title, sub] = isToday ? headline(groups, now)
    : [day === addDays(today, -1) ? 'مبارح' : day === addDays(today, 1) ? 'بكرا' : dayName(day), doses.length ? (day < today ? `انأخد ${num(doses.filter((d) => d.entry?.s === 't').length)} من ${num(doses.length)}` : dosesWord(doses.length)) : 'ما في أدوية'];
  const lead = isToday ? groups.find((g) => g.doses.some((d) => OPEN.includes(stateOf(d, now)))) ?? groups.find((g) => g.doses.some((d) => stateOf(d, now) === 'later')) : undefined;
  const need = meds.filter((m) => planOn(m, today)?.kind === 'need' && running(m, today));
  const done = doses.length > 0 && doses.every((d) => d.entry?.s === 't');
  // Another day comes in from its own side of the week.
  const turn = useRef({ day, way: 0 });
  if (turn.current.day !== day) turn.current = { day, way: day > turn.current.day ? 1 : -1 };
  const missed = isToday && doses.some((d) => ['missed', 'late'].includes(stateOf(d, now)));

  if (!meds.length) return (
    <div className="today">
      <People now={now} today={today} />
      <div className="empty">
        <MedWell med={{ form: 'capsule', c1: 'coral', c2: 'white' }} className="big" />
        <h1>{all.length ? `ما في أدوية ${toWhom(me?.name)}` : 'ضيف أول دوا'}</h1>
        <p>اسمه، شكله، وإيمتى بيتاخد. دقيقة وحدة، وبعدها بيصير يذكّرك.</p>
        <button type="button" className="btn butter" onClick={() => openForm({})}><Plus aria-hidden />ضيف دوا</button>
      </div>
    </div>
  );
  return (
    <div className="today">
      <People now={now} today={today} />
      <header className="head">
        <div>
          <p>{fullDay(day)}</p>
          <h1>{title}</h1>
          <p className="sub">{sub}</p>
          {!isToday && <button type="button" className="btn soft" onClick={() => onDay(today)}><CalendarDays aria-hidden />ارجع لليوم</button>}
        </div>
        <Sun doses={doses} now={now} part={isToday ? partOf(toHM(new Date(now))) : 'noon'} />
      </header>
      {!wide && <Week day={day} today={today} now={now} onPick={onDay} meds={meds} />}
      {bell && <button type="button" className="bell" onClick={bell}><BellRing aria-hidden /><span><b>التنبيهات واقفة</b>اضغط لتشغّلها، وإلا ما رح يرن شي.</span></button>}
      {groups.length > 0 && (
        <div className="blister" key={`${day}${me?.id}`} data-way={turn.current.way || undefined}>
          {groups.map((g) => <Strip key={g.t} g={g} now={now} lead={g === lead} other={!isToday} />)}
          {done && <Stamp day={day} />}
        </div>
      )}
      {missed && <p className="advice">فاتتك جرعة؟ لا تاخد جرعتين سوا لتعوّضها. شوف نشرة الدوا أو اسأل الصيدلي.</p>}
      {isToday && <Running meds={meds} now={now} today={today} />}
      {isToday && <Needed meds={need} now={now} today={today} />}
    </div>
  );
}
