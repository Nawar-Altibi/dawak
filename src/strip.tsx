import { Check } from 'lucide-react';
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { Med } from './types';
import { Bubble, lookOf, pop } from './bubble';
import { PART_NAMES, toHM, type Part } from './lib/dates';
import { needOf, planOn, stateOf, type Dose, type Group, type State } from './lib/doses';
import { amount, clock, dosesWord, foodHint, num, span } from './lib/words';
import { BOUNCE, MS, shiftOf, SLIDE, still } from './motion';
import { openSheet, skip, take, useStore, type Take } from './store';

/* The whole day is one strip of pills, torn into its times. What is due is open; the rest is folded. Every time of day has a
   colour of its own, here and wherever else it appears. */

export const PART_CLASS: Record<Part, string> = { morning: 'pm', noon: 'pn', evening: 'pe', night: 'pl' };
export const OPEN: State[] = ['now', 'late'];
const asTake = (d: Dose): Take => ({ med: d.med.id, day: d.day, t: d.t, n: d.n });
export const looks = (s: State) => (s === 'taken' ? 'out' : s === 'skipped' ? 'off' : 'in');

/** Pressing a pill. On time it is written down at once; early or late the person is asked first, because then it may be a slip. */
export function press(d: Dose, s: State) {
  const at = asTake(d);
  if (s === 'taken' || s === 'skipped') openSheet({ type: 'dose', key: d.key, ...at });
  else if (s === 'later') openSheet({ type: 'early', doses: [at] });
  else if (s === 'late' || s === 'missed') openSheet({ type: 'late', doses: [at] });
  else take([at], `انكتبت: ${d.med.name}`);
}

const lastAt = (g: Group) => toHM(new Date(Math.max(...g.doses.map((d) => d.entry?.at ?? 0))));
function read(g: Group, now: number) {
  const s = g.doses.map((d) => stateOf(d, now));
  const of = (...x: State[]) => g.doses.filter((_, i) => x.includes(s[i]));
  return { s, open: of(...OPEN), missed: of('missed'), later: of('later'), late: s.includes('late'), done: s.every((x) => x === 'taken') };
}
function note(g: Group, now: number, lead: boolean): string {
  const q = read(g, now);
  const many = g.doses.length > 1;
  if (q.open.length) return q.late ? `تأخّر ${span(now - g.at)}` : g.at - now > 60_000 ? `بعد ${span(g.at - now)}` : 'وقته هلق';
  if (q.later.length) return lead ? `بعد ${span(g.at - now)}` : '';
  if (q.done) return `${many ? 'انأخدوا' : 'انأخد'} ${clock(lastAt(g))}`;
  if (q.missed.length) return q.missed.length === g.doses.length ? (many ? 'فاتوا' : 'فات') : `فات ${num(q.missed.length)}`;
  return q.s.includes('taken') ? `تخطّيت ${num(q.s.filter((x) => x === 'skipped').length)}` : many ? 'تخطّيتهم' : 'تخطّيته';
}

const Joint = () => <><i className="notch r" /><i className="notch l" /><i className="perf" /></>;

/** A folded part: its name, its hour, and its pills small. Pressing it opens it. */
function Shut({ g, now, first, onOpen }: { g: Group; now: number; first: boolean; onOpen: () => void }) {
  const q = read(g, now);
  const say = note(g, now, false);
  const more = g.doses.length > 5 ? g.doses.length - 4 : 0;
  return (
    <section className={`seg ${PART_CLASS[g.part]}`} data-seg={g.t}>
      {!first && <Joint />}
      <button type="button" className="band" aria-expanded={false} onClick={onOpen} aria-label={`${PART_NAMES[g.part]} ${clock(g.t)}، ${dosesWord(g.doses.length)}${say ? `، ${say}` : ''}. اضغط لتفتحه`}>
        <span className="when"><span><b className="h2">{PART_NAMES[g.part]}</b><span className="t num">{clock(g.t)}</span></span>{say && <span className="s num">{say}</span>}</span>
        <span className="few" data-n={g.doses.length > 3 || undefined}>
          {g.doses.slice(0, more ? 4 : 5).map((d, i) => <Bubble key={d.key} id={d.key} mini look={lookOf(d.med, d.n)} state={looks(q.s[i])} missed={q.s[i] === 'missed'} />)}
          {more > 0 && <span className="ss num">+{num(more)}</span>}
        </span>
      </button>
    </section>
  );
}

function Cell({ d, s, draft }: { d: Dose; s: State; draft: boolean }) {
  const words = { taken: `انأخد ${clock(toHM(new Date(d.entry?.at ?? 0)))}`, skipped: 'تخطّيته', missed: 'فاتك', late: '', now: '', later: '' }[s] || amount(d.n, d.med.unit);
  // Once taken, the words about food go but keep their line, so nothing jumps.
  const food = foodHint(d.med);
  const hint = s === 'taken' || s === 'skipped' ? '' : food;
  return (
    <li className="cell" inert={draft}>
      <button type="button" className="push" onClick={() => press(d, s)} aria-label={`${d.med.name}، ${words}${hint ? `، ${hint}` : ''}. ${s === 'taken' ? 'اضغط لتشوفها أو ترجّعها' : 'اضغط لما تاخدها'}`}>
        <Bubble id={d.key} look={lookOf(d.med, d.n)} state={looks(s)} missed={s === 'missed'} />
      </button>
      <button type="button" className="tag" aria-label={`عن ${d.med.name}`} onClick={() => openSheet({ type: 'dose', key: d.key, med: d.med.id, day: d.day, t: d.t })}>
        <b className="h3">{d.med.name}</b><span className="s num">{words}</span>{food && <span className="ss" style={hint ? undefined : { visibility: 'hidden' }}>{food}</span>}
      </button>
    </li>
  );
}

function Wide({ g, now, first, held, isToday, lead, onShut, draft }: { g: Group; now: number; first: boolean; held: boolean; isToday: boolean; lead: boolean; onShut?: () => void; draft?: string }) {
  const q = read(g, now);
  const n = g.doses.length;
  const many = (k: number, a: string, b: string) => (k > 1 ? a : b);
  // A long name needs a wide column: a medicine's name is never broken in the middle if that can be helped.
  const long = n > 2 && g.doses.some((d) => d.med.name.split(/\s/).some((w) => w.length > 10));
  const cols = long ? 3 : 4;
  const main = g.part === 'night' ? 'btn tagged' : 'btn inv';
  const say = held ? '' : note(g, now, lead);
  const head = <><span className="when"><b className="d0">{PART_NAMES[g.part]}</b><span className="h2 num">{clock(g.t)}</span></span>{say && <span className="chip ss num">{say}</span>}</>;
  return (
    <section className={`seg open ${PART_CLASS[g.part]}`} data-seg={g.t} data-n={Math.min(n, 4)} data-long={long || undefined} style={{ '--rows': Math.ceil(n / cols) } as CSSProperties} aria-label={`${PART_NAMES[g.part]} ${clock(g.t)}`}>
      {!first && <Joint />}
      {onShut ? <button type="button" className="top" aria-expanded onClick={onShut}>{head}</button> : <header className="top">{head}</header>}
      <ul className="cells">{g.doses.map((d, i) => <Cell key={d.key} d={d} s={q.s[i]} draft={d.med.id === draft} />)}</ul>
      <div className="do">
        {held ? <p className="btn tagged told" role="status"><Check aria-hidden />{many(n, 'انأخدوا كلهم', 'انأخد')} {clock(lastAt(g))}</p>
          : q.open.length > 0 ? (
            <>
              <button type="button" className={main} onClick={() => (q.late ? openSheet({ type: 'late', doses: q.open.map(asTake) }) : take(q.open.map(asTake), many(q.open.length, `انكتبوا ${dosesWord(q.open.length)}`, `انكتبت: ${q.open[0].med.name}`)))}>{q.open.length > 1 ? (q.open.length < n ? 'خدت الباقي' : 'خدتهم كلهم') : 'خدته'}</button>
              <button type="button" className="btn bare" onClick={() => skip(q.open.map(asTake), many(q.open.length, 'تخطّيتهم', `تخطّيت ${q.open[0].med.name}`))}>تخطّي</button>
            </>
          ) : q.missed.length > 0 ? <button type="button" className={main} onClick={() => openSheet({ type: 'late', doses: q.missed.map(asTake) })}>{many(q.missed.length, 'خدتهم ونسيت اكتبهم', 'خدته ونسيت اكتبه')}</button>
          : q.later.length > 0 && isToday && <button type="button" className="btn mist" onClick={() => openSheet({ type: 'early', doses: q.later.map(asTake) })}>{many(q.later.length, 'خدتهم بكّير؟', 'خدته بكّير؟')}</button>}
      </div>
    </section>
  );
}

/** What is taken only when it hurts: always at the foot of today. */
function Needed({ m, now, today, first }: { m: Med; now: number; today: string; first: boolean }) {
  const log = useStore((s) => s.log);
  const need = needOf(m, today, log, Math.max(now, Date.now()));
  const look = lookOf(m, planOn(m, today)?.dose);
  const box = useRef<HTMLElement>(null);
  const times = useRef(need.today.length);
  useLayoutEffect(() => { if (need.today.length > times.current) pop(box.current!.querySelector('.bub'), look); times.current = need.today.length; }, [need.today.length]);
  return (
    <section ref={box} className="seg px" data-seg={`need-${m.id}`}>
      {!first && <Joint />}
      <button type="button" className="band" onClick={() => openSheet({ type: 'need', med: m.id })}>
        <span className="when"><b className="h3">{m.name}</b><span className="s num">{need.from ? `استنى ${span(need.from - now)}` : need.last ? `آخر مرة قبل ${span(now - need.last)}` : 'عند اللزوم'}</span></span>
        <span className="few"><Bubble mini look={look} state={need.from ? 'off' : 'in'} /></span>
      </button>
    </section>
  );
}

/** Each part goes from where it was to where it is, over the one before it, so nothing is measured while it moves. */
function useFolds(box: RefObject<HTMLDivElement | null>, open: string | null) {
  const was = useRef<{ open: string | null; height: number; tops: Map<string, number> } | null>(null);
  useLayoutEffect(() => {
    const inner = box.current!;
    const outer = inner.parentElement!;
    const segs = [...inner.children].filter((s): s is HTMLElement => s instanceof HTMLElement && !!s.dataset.seg);
    const old = was.current;
    const height = inner.offsetHeight;
    const tops = new Map(segs.map((s) => [s.dataset.seg!, s.offsetTop]));
    was.current = { open, height, tops };
    if (!old || old.open === open || still()) return;
    const glide = (el: HTMLElement, from: number) => {
      el.getAnimations().forEach((a) => { if (a.id === 'fold') a.cancel(); });
      if (Math.abs(from) > 0.5) el.animate({ transform: [`translateY(${from}px)`, 'none'] }, { duration: MS.fold, easing: SLIDE, id: 'fold' });
    };
    const foot = old.height + shiftOf(outer).y - height;
    const from = segs.map((s) => (old.tops.get(s.dataset.seg!) ?? s.offsetTop) + shiftOf(s).y - s.offsetTop);
    segs.forEach((s, i) => glide(s, from[i]));
    glide(outer, foot);
    glide(inner, -foot);
    for (const s of segs) {
      if (s.dataset.seg !== open) { if (s.dataset.seg === old.open) s.querySelector('.band')?.animate({ opacity: [0, 1] }, { duration: 240, delay: 70, fill: 'backwards' }); continue; }
      s.querySelectorAll('.push').forEach((b, i) => b.animate([{ transform: 'scale(0.45)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 20 + i * 40, easing: BOUNCE, fill: 'backwards' }));
      s.querySelectorAll('.top, .tag, .do').forEach((e) => e.animate({ opacity: [0, 1] }, { duration: 200, delay: 40, fill: 'backwards' }));
    }
  });
}

interface Props { groups: Group[]; now: number; today: string; isToday: boolean; lead?: string; held?: string; open: string | null; onOpen: (t: string | null) => void; needed: Med[]; draft?: string; children?: ReactNode }
export function Strip({ groups, now, today, isToday, lead, held, open, onOpen, needed, draft }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useFolds(box, open);
  return (
    <div className="strip-clip">
      <div ref={box} className="strip" data-shut={open === null || undefined} data-tight={groups.length > 4 || undefined} style={{ '--of': groups.length, '--need': needed.length } as CSSProperties}>
        {groups.map((g, i) => (g.t === open
          ? <Wide key={g.t} g={g} now={now} first={!i} held={held === g.t} isToday={isToday} lead={lead === g.t} onShut={lead || held ? undefined : () => onOpen(null)} draft={draft} />
          : <Shut key={g.t} g={g} now={now} first={!i} onOpen={() => onOpen(g.t)} />))}
        {needed.map((m, i) => <Needed key={m.id} m={m} now={now} today={today} first={!groups.length && !i} />)}
      </div>
    </div>
  );
}
