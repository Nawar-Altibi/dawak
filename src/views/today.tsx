import { BellRing, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Info, PackageOpen, Plus, Settings } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { HM, ISO, Med } from '../types';
import { Bubble, lookOf } from '../bubble';
import { AnimatePresence, motion } from 'motion/react';
import { addDays, DAYS_SHORT, daysBetween, weekday, weekStart } from '../lib/dates';
import { dayOf, index, leftIn, planOn, running, runsOut, stateOf, type Group } from '../lib/doses';
import { amount, dayName, days, dosesWord, fullDay, medsWord, num, toWhom } from '../lib/words';
import { MS, still } from '../motion';
import { Quilt } from '../quilt';
import { goMed, openForm } from '../route';
import { openSheet, usePerson, useStore, useUi } from '../store';
import { OPEN, Strip } from '../strip';
import { useNow } from '../ui';
import { SyncMark } from './account';

/** Another day, from the phone: a row of days folded under the date. */
function Week({ day, today, now, onPick, meds }: { day: ISO; today: ISO; now: number; onPick: (d: ISO) => void; meds: Med[] }) {
  const log = useStore((s) => s.log);
  const byDay = useMemo(() => index(log), [log]);
  const from = weekStart(day);
  return (
    <div className="week">
      <button type="button" className="round" aria-label="الأسبوع يلي قبله" onClick={() => onPick(addDays(day, -7))}><ChevronRight aria-hidden /></button>
      <ol>
        {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
          const groups = dayOf(meds, d, log, byDay);
          const all = groups.flatMap((g) => g.doses);
          return (
            <li key={d}>
              <button type="button" aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => onPick(d)}
                aria-label={`${fullDay(d)}${all.length ? `، انأخد ${num(all.filter((x) => x.entry).length)} من ${num(all.length)}` : '، ما في أدوية'}`}>
                <span className="xs">{DAYS_SHORT[weekday(d)]}</span><Quilt groups={groups} now={now} /><b className="xs num">{num(+d.slice(8))}</b>
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" className="round" aria-label="الأسبوع يلي بعده" onClick={() => onPick(addDays(day, 7))}><ChevronLeft aria-hidden /></button>
    </div>
  );
}

export function People({ now, today }: { now: number; today: ISO }) {
  const { people, meds, log, setSettings } = useStore();
  const me = usePerson();
  if (people.length < 2) return <p className="h1 name">خدت دواك؟</p>;
  return (
    <div className="people" role="group" aria-label="أدوية مين">
      {people.map((p) => {
        const due = dayOf(meds.filter((m) => m.personId === p.id), today, log).flatMap((g) => g.doses).filter((d) => OPEN.includes(stateOf(d, now))).length;
        return <button key={p.id} type="button" className="bb" aria-pressed={p.id === me?.id} onClick={() => setSettings({ person: p.id })}><span>{p.name}</span>{due > 0 && <i className="xs num" aria-label={`عليه ${dosesWord(due)}`}>{num(due)}</i>}</button>;
      })}
    </div>
  );
}

/** The boxes that are about to run out: one line, and the rest under it. */
function Running({ meds, now, today }: { meds: Med[]; now: number; today: ISO }) {
  const { log, settings } = useStore();
  const [all, setAll] = useState(false);
  const low = meds.filter((m) => running(m, today)).map((m) => ({ m, end: runsOut(m, log, now), left: leftIn(m, log) }))
    .filter((x) => x.left === 0 || (x.end && x.end <= addDays(today, settings.warn)));
  if (!low.length) return null;
  const words = ({ end, left }: (typeof low)[number]) => (!left ? 'العلبة فاضية' : end === today ? 'ما بيكفوا اليوم' : `بيكفوا ${days(daysBetween(today, end!))}`);
  const many = low.length > 1;
  return (
    <section className="low" aria-label="قرّب يخلص">
      {many && <button type="button" className="low-row" aria-expanded={all} onClick={() => setAll(!all)}><PackageOpen aria-hidden /><span className="f1"><b className="ss">{medsWord(low.length)} قرّبوا يخلصوا</b></span><ChevronDown aria-hidden className="turns" /></button>}
      {(all || !many) && low.map((x) => (
        <div key={x.m.id} className="low-row">
          <button type="button" className="f1" onClick={() => goMed(x.m.id)}>{!many && <PackageOpen aria-hidden />}<span className="cut"><b className="ss">{x.m.name}</b><span className="s num">{words(x)}</span></span></button>
          <button type="button" className="btn soft sm" onClick={() => openSheet({ type: 'stock', med: x.m.id })} aria-label={`جبت علبة ${x.m.name}، ضل ${amount(x.left ?? 0, x.m.unit)}`}>جبت غيره</button>
        </div>
      ))}
    </section>
  );
}

const leadOf = (groups: Group[], now: number) => groups.find((g) => g.doses.some((d) => OPEN.includes(stateOf(d, now)))) ?? groups.find((g) => g.doses.some((d) => stateOf(d, now) === 'later'));

/** Which part is open: the one pressed, or the one just finished for a moment, or what is due. */
function useOpen(key: string, groups: Group[], now: number, isToday: boolean) {
  const full = groups.filter((g) => g.doses.every((d) => d.entry)).map((g) => g.t).join(' ');
  const [s, set] = useState<{ key: string; full: string; held?: HM; pressed: HM | null }>({ key, full, pressed: null });
  let here = s;
  if (s.key !== key) here = { key, full, pressed: null };
  else if (s.full !== full) {
    const just = groups.find((g) => full.split(' ').includes(g.t) && !s.full.split(' ').includes(g.t));
    const again = groups.find((g) => s.full.split(' ').includes(g.t) && !full.split(' ').includes(g.t));
    // Finished by taking: the pills are let fly first, then it folds. A dose taken back opens its part again.
    const held = isToday && just?.doses.some((d) => d.entry?.s === 't') && Date.now() - Math.max(...just.doses.map((d) => writtenAt(d.key))) < 1500 ? just.t : undefined;
    here = { key, full, held, pressed: held ?? (again && isToday ? again.t : isToday ? null : s.pressed) };
  }
  if (here !== s) set(here);
  useEffect(() => { if (!here.held) return; const t = setTimeout(() => set((x) => ({ ...x, held: undefined, pressed: null })), MS.hold); return () => clearTimeout(t); }, [here.held, here.full]);
  const lead = isToday ? leadOf(groups, now) : undefined;
  const t = here.held ?? (here.pressed && groups.some((g) => g.t === here.pressed) ? here.pressed : lead?.t ?? null);
  return { open: t, lead: lead?.t, held: here.held, press: (p: HM | null) => set((x) => ({ ...x, held: undefined, pressed: p })) };
}
/** When a dose was last written from this page, so that one that came from a notification or another device folds at once. */
const writtenAt = (key: string) => { const { burst, burstAt } = useUi.getState(); return burst.includes(key) ? burstAt : 0; };

interface Props { day: ISO; onDay: (d: ISO) => void; onBack?: () => void; bell?: () => void; wide?: boolean }
export function Today({ day, onDay, onBack, bell, wide }: Props) {
  const { meds: all, log } = useStore();
  const me = usePerson();
  const draft = useUi((u) => u.draft);
  const { now, today } = useNow();
  const mine = useMemo(() => all.filter((m) => m.personId === me?.id), [all, me?.id]);
  // What is being written in the form beside it shows here at once, and nowhere else.
  const shown = wide && draft && draft.personId === me?.id && day === today ? draft : null;
  const meds = useMemo(() => (shown ? [...mine.filter((m) => m.id !== shown.id), shown] : mine), [mine, shown]);
  const groups = useMemo(() => dayOf(meds, day, log), [meds, day, log]);
  const isToday = day === today;
  const doses = groups.flatMap((g) => g.doses);
  const key = `${day} ${me?.id}`;
  const part = useOpen(key, groups, now, isToday);
  const [week, setWeek] = useState(false);
  const need = isToday ? meds.filter((m) => planOn(m, today)?.kind === 'need' && running(m, today)) : [];
  const left = doses.filter((d) => ['now', 'late', 'later'].includes(stateOf(d, now))).length;
  const over = isToday && doses.length > 0 && !left && !part.held;
  const took = doses.filter((d) => d.entry?.s === 't').length;
  const missed = isToday && doses.some((d) => ['missed', 'late'].includes(stateOf(d, now)));
  // Another day or another person comes in from its own side.
  const people = useStore((s) => s.people);
  const at = { day, who: people.findIndex((p) => p.id === me?.id) };
  const [turn, setTurn] = useState({ ...at, way: 0 });
  let way = turn.way;
  if (turn.day !== day || turn.who !== at.who) { way = turn.day !== day ? (day > turn.day ? 1 : -1) : at.who > turn.who ? 1 : -1; setTurn({ ...at, way }); }
  const far = still() ? 0 : 1;

  const gear = !wide && <a className="round" href="#/settings" aria-label="الإعدادات"><Settings aria-hidden /><SyncMark /></a>;
  if (!meds.length) return (
    <div className="today none">
      <header className="today-head"><People now={now} today={today} />{gear}</header>
      {wide ? <div className="strip-none"><span className="b">الظرف فاضي لسا</span></div> : <Nothing />}
    </div>
  );
  const sum = !doses.length ? '' : left > 1 ? `ضايل ${dosesWord(left)}` : left ? 'هي آخر جرعة اليوم' : 'خلصت أدوية اليوم';
  return (
    <div className="today" data-over={over || undefined} data-week={(!wide && week) || undefined}>
      {isToday || wide ? <header className="today-head"><People now={now} today={today} />{gear}</header>
        : <header className="today-head back"><button type="button" className="round" aria-label="رجوع" onClick={onBack}><ChevronRight aria-hidden /></button><h1 className="h1">{fullDay(day)}</h1></header>}
      {over ? (
        <div className="over"><h1 className="h0">{took === doses.length ? 'خلصت أدوية اليوم' : 'خلص نهار الأدوية'}</h1><p className="b">{took === doses.length ? 'خدتهم كلهم. لبكرا.' : 'بكرا يوم جديد.'}</p>{!wide && <DateButton day={day} open={week} onClick={() => setWeek(!week)} />}</div>
      ) : (
        <div className="today-line">
          {wide ? <h1 className="h3">{fullDay(day)}</h1> : <DateButton day={day} open={week} onClick={() => setWeek(!week)} short={!isToday} />}
          {isToday ? <span className="s num">{sum}</span> : wide ? <button type="button" className="link" onClick={() => onDay(today)}>ارجع لليوم</button> : <button type="button" className="link" onClick={() => onDay(today)}><CalendarDays aria-hidden />اليوم</button>}
        </div>
      )}
      {!wide && week && <Week day={day} today={today} now={now} onPick={onDay} meds={mine} />}
      {!isToday && <p className="told-day b num">{!doses.length ? `ما في أدوية ${day < today ? 'بهاليوم' : `يوم ${dayName(day)}`}.` : day > today ? `${dosesWord(doses.length)}.` : took === doses.length ? 'انأخدوا كلهم.' : `انأخد ${num(took)} من ${num(doses.length)}. افتح وقتها، واضغط اللي خدته ونسيت تكتبه.`}</p>}
      {bell && <button type="button" className="note bell" onClick={bell}><BellRing aria-hidden /><span className="s"><b className="ss">التنبيهات واقفة</b> اضغط لتشغّلها، وإلا ما رح يرن شي.</span></button>}
      {isToday && <Running meds={mine} now={now} today={today} />}
      {!groups.length && isToday && <p className="told-day b">ما في مواعيد اليوم. ارتاح، ما عليك شي.</p>}
      {(groups.length > 0 || need.length > 0) && (
        <div className="strip-room">
          <AnimatePresence initial={false} mode="popLayout" custom={way * far}>
            <motion.div key={key} custom={way * far} variants={SIDES} initial="from" animate="here" exit="gone">
              <Strip groups={groups} now={now} today={today} isToday={isToday} lead={part.lead} held={part.held} open={part.open} onOpen={part.press} needed={need} draft={shown?.id} />
            </motion.div>
          </AnimatePresence>
        </div>
      )}
      {missed && <p className="note advice"><Info aria-hidden /><span className="s">فاتتك جرعة؟ لا تاخد جرعتين سوا لتعوّضها. شوف نشرة الدوا أو اسأل الصيدلي.</span></p>}
    </div>
  );
}
/* What comes next waits on the left in Arabic. */
const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];
const SIDES = {
  from: (way: number) => ({ x: `${way * -40}%`, opacity: 0 }),
  here: { x: 0, opacity: 1, transition: { duration: 0.32, ease: EASE } },
  gone: (way: number) => ({ x: `${way * 40}%`, opacity: 0, transition: { duration: 0.22, ease: EASE } }),
};

const DateButton = ({ day, open, onClick, short }: { day: ISO; open: boolean; onClick: () => void; short?: boolean }) =>
  <button type="button" className="date ss" aria-expanded={open} aria-label={`${fullDay(day)}، شوف الأسبوع`} onClick={onClick}>{short ? 'الأسبوع' : fullDay(day)}<ChevronDown aria-hidden className="turns" /></button>;

export function Nothing() {
  const me = usePerson();
  const any = useStore((s) => s.meds.length > 0);
  return (
    <div className="nothing">
      <div className="pn"><Bubble look={lookOf({ form: 'capsule', c1: 'coral', c2: 'white' })} /></div>
      <h1 className="h0">{any ? `ما في أدوية ${toWhom(me?.name)}` : 'ضيف أول دوا'}</h1>
      <p className="b">اسمه، شكله، وإيمتى بيتاخد. دقيقة وحدة، وبعدها بيصير يذكّرك.</p>
      <button type="button" className="btn main" onClick={() => openForm()}><Plus aria-hidden />ضيف دوا</button>
    </div>
  );
}
