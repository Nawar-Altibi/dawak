import { Check, ChevronRight, Info, Pill as PillIcon, Plus, Trash2, TriangleAlert, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Food, FormId, HM, Med, Plan, Slot } from '../types';
import { Box, COUNTED } from '../box';
import { arrives, Bubble, dropIn, lookOf, PillPicture } from '../bubble';
import { UntilChip } from '../calendar';
import { TimeField } from '../clock';
import { addDays, DAYS, daysBetween, PART_NAMES, PARTS, partOf, toISO, weekday, type Part } from '../lib/dates';
import { goneBy, leftIn, planOn, twin } from '../lib/doses';
import { knownAs, suggest } from '../lib/known';
import { clean, eq } from '../lib/sync';
import { amount, clock, dayMonth, days as daysWord, FOODS, FORMS, hours, num, planWords, toWhom, UNITS } from '../lib/words';
import { useKeyboard } from '../drag';
import { knock, OUT, still } from '../motion';
import { PAINT_IDS, PAINTS } from '../paint';
import { go, goBack, lastWay, leave } from '../route';
import { newId, toast, undoable, usePerson, useStore, useUi, withPlan } from '../store';
import { PART_CLASS } from '../strip';
import { Choice, Field, Stepper, Switch } from '../ui';

type Kind = Exclude<Plan['kind'], 'off'>;
const KINDS: [Kind, string][] = [['daily', 'كل يوم'], ['days', 'أيام معيّنة'], ['every', 'كل كم يوم'], ['need', 'عند اللزوم']];
const LENGTHS: [number, string][] = [[0, 'دايم'], [5, '٥ أيام'], [7, 'أسبوع'], [10, '١٠ أيام'], [14, 'أسبوعين']];
const PACK: Partial<Record<Med['unit'], number>> = { tab: 30, cap: 30, ml: 100, sachet: 20, shot: 5, puff: 200, iu: 300 };
const SHORT: Partial<Record<FormId, string>> = { round: 'مدوّرة', oval: 'طويلة', softgel: 'جيل', sachet: 'بودرة' };
const partName = (p: Part) => (p === 'night' ? 'قبل النوم' : PART_NAMES[p]);

function fresh(personId: string): Med {
  const today = toISO(new Date());
  return {
    id: newId(), personId, name: '', ingredient: '', strength: '', why: '', note: '', form: 'round', unit: 'tab', c1: 'white', c2: 'white', food: 'any',
    plans: [{ id: today, kind: 'daily', slots: [], anchor: today }], stock: null, remind: true, strong: false, order: Date.now(),
  };
}

/** One time of the day, with a place for the pill. Pressing it puts one in, or takes the last one out. */
function Tile({ part, slots, usual, look, onFlip, onTime }: { part: Part; slots: Slot[]; usual: HM; look: Med; onFlip: () => void; onTime: (t: HM) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const n = slots.length;
  const had = useRef(n);
  useLayoutEffect(() => { if (n > had.current) dropIn([...box.current!.querySelectorAll('.bub')].at(-1)); had.current = n; }, [n]);
  return (
    <div ref={box} className={`tile ${PART_CLASS[part]}`} data-on={n > 0 || undefined}>
      <button type="button" className="cover" aria-pressed={n > 0} aria-label={`${partName(part)}${n ? `، ${slots.map((s) => clock(s.t)).join(' و')}` : ''}`} onClick={() => { knock(10); onFlip(); }} />
      <div className="line"><b className="h2">{partName(part)}</b>
        {n ? <TimeField className="chip ss" label={`وقت ${partName(part)}`} value={slots[0].t} look={lookOf(look, slots[0].n)} onChange={onTime}><span className="num">{clock(slots[0].t)}{n > 1 && ` +${num(n - 1)}`}</span></TimeField> : <span className="ss num">{clock(usual)}</span>}</div>
      <div className="places">{n ? slots.slice(0, 3).map((s) => <Bubble key={s.t} look={lookOf(look, s.n)} mini={n > 1} />) : <Bubble />}</div>
    </div>
  );
}

const Bad = ({ children }: { children: ReactNode }) => <p className="note bad-note" role="alert"><Info aria-hidden /><span className="s">{children}</span></p>;

/** A new medicine, or one being changed. On the phone one question a page, and the pill takes shape as they are answered; on a
    laptop it is all on one page, and shows in today's strip beside it. */
/* A reminder pressed in the middle of writing opens today. What was written waits here for the way back. Going back out of the
   form by hand throws it away. */
let kept: { id?: string; m: Med; plan: Plan; have: number | null; time: number } | null = null;

export function MedForm({ id, at, wide }: { id?: string; at: number; wide: boolean }) {
  const { meds, log, people, settings, saveMed } = useStore();
  const me = usePerson();
  const today = toISO(new Date());
  const [old] = useState(() => meds.find((m) => m.id === id));
  const [wrote] = useState(() => (kept && kept.id === id && Date.now() - kept.time < 1_800_000 ? kept : null));
  const [m, setM] = useState<Med>(() => wrote?.m ?? old ?? fresh(me?.id ?? ''));
  const before = old && (planOn(old, today) ?? old.plans[0]);
  const [plan, setPlan] = useState<Plan>(() => {
    if (wrote) return wrote.plan;
    if (!before) return m.plans[0];
    if (before.kind !== 'off') return before;
    return { ...([...old!.plans].reverse().find((p) => p.kind !== 'off') ?? before), id: today, until: undefined };
  });
  const [page, setPage] = useState(2); // when changing one, the pages are beside each other, and its times come first
  const [asked, setAsked] = useState(false); // pressed «next» with something missing
  const [have, setHave] = useState<number | null>(() => (wrote ? wrote.have : old ? leftIn(old, log) : null));
  const top = useRef<HTMLFormElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  useKeyboard(top, !wide);
  const saved = useRef(false);
  const written = useRef({ m, plan, have });
  useEffect(() => { written.current = { m, plan, have }; });
  useEffect(() => {
    kept = null;
    const was = written.current;
    return () => { const is = written.current; if (!saved.current && lastWay() === 'on' && (is.m !== was.m || is.plan !== was.plan || is.have !== was.have || wrote)) kept = { id, ...is, time: Date.now() }; };
  }, [id, wrote]);
  const set = (x: Partial<Med>) => setM((o) => ({ ...o, ...x }));
  const put = (x: Partial<Plan>) => setPlan((o) => ({ ...o, ...x }));
  const unit = UNITS[m.unit];
  const other = useMemo(() => twin(m, meds, today), [m, meds, today]);
  const hints = useMemo(() => (old ? [] : suggest(m.name)), [m.name, old]);
  const kind = plan.kind as Kind;
  const start = plan.anchor ?? plan.id;
  const length = plan.until ? daysBetween(start, plan.until) + 1 : 0;
  const noTime = kind !== 'need' && !plan.slots.length;
  const noDay = kind === 'days' && !plan.days?.length;
  const wrong = !m.name.trim() ? 0 : noTime || noDay ? 2 : null;
  // A page further on opens only once what is before it is answered.
  const step = old ? page : Math.min(at, 3, wrong ?? 3);

  // The strip beside the form shows it as it will be.
  useEffect(() => {
    if (!wide) return;
    const shown = { ...m, c2: FORMS[m.form].two ? m.c2 : m.c1, name: m.name.trim() || 'الدوا الجديد', plans: withPlan(old?.plans ?? [], { ...plan, id: today, gone: goneBy(plan.slots, old && planOn(old, today), Date.now()) }) };
    useUi.setState({ draft: shown });
    return () => useUi.setState({ draft: null });
  }, [m, plan, wide, old, today]);

  const show = (n: number) => {
    if (wide) { top.current?.querySelector(`[data-part="${n}"]`)?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); if (!n) top.current?.querySelector<HTMLElement>('.name-field')?.focus(); }
    else if (old) setPage(n);
  };
  const next = () => {
    if (wrong !== null && wrong <= step) { setAsked(true); return; }
    knock();
    setAsked(false);
    (document.activeElement as HTMLElement | null)?.blur();
    go('add', String(step + 1));
  };
  const turned = () => { if (!still()) hero.current?.querySelector('.pill')?.animate([{ transform: 'scale(0.6) rotate(-30deg)', opacity: 0.2 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 320, easing: OUT }); };
  const pickForm = (f: FormId) => {
    const units = FORMS[f].units;
    const unitNow = units.includes(m.unit) ? m.unit : units[0];
    if (unitNow !== m.unit) pickUnit(unitNow);
    set({ form: f, unit: unitNow });
    turned();
  };
  const pickUnit = (u: Med['unit']) => {
    const n = UNITS[u].start;
    set({ unit: u });
    put({ slots: plan.slots.map((s) => ({ ...s, n })), ...(kind === 'need' ? { dose: n } : {}) });
  };
  const pickName = (name: string, k = knownAs(name)) => {
    const auto = !m.ingredient || knownAs(m.name)?.ingredient === m.ingredient;
    set({ name, ...(auto ? { ingredient: k?.ingredient ?? '' } : {}) });
  };
  const sortSlots = (slots: Slot[]) => slots.toSorted((a, b) => (a.t < b.t ? -1 : 1));
  const amountNow = plan.slots[0]?.n ?? unit.start;
  const tileOf = (t: HM) => PARTS.find((p) => settings.slots[p] === t) ?? partOf(t);
  const flip = (p: Part) => {
    const mine = plan.slots.filter((s) => tileOf(s.t) === p);
    if (mine.length) put({ slots: plan.slots.filter((s) => s !== mine.at(-1)) });
    else put({ slots: sortSlots([...plan.slots, { t: settings.slots[p], n: amountNow }]) });
  };
  const move = (from: HM, t: HM) => { if (plan.slots.some((x) => x.t === t)) toast('هالوقت موجود من قبل'); else put({ slots: sortSlots(plan.slots.map((x) => (x.t === from ? { ...x, t } : x))) }); };
  const more = () => {
    let t = '10:00';
    while (plan.slots.some((s) => s.t === t)) t = `${String((+t.slice(0, 2) + 1) % 24).padStart(2, '0')}:00`;
    put({ slots: sortSlots([...plan.slots, { t, n: amountNow }]) });
  };
  const pickKind = (k: Kind) => put({
    kind: k,
    ...(k === 'days' && !plan.days?.length ? { days: [weekday(today)] } : {}),
    ...(k === 'every' && !plan.every ? { every: 2 } : {}),
    ...(k === 'need' ? { dose: plan.dose ?? amountNow } : {}),
  });

  const save = () => {
    if (wrong !== null) { setAsked(true); show(wrong); return; }
    // Keep only what this kind of plan uses.
    const { kind: k, slots, days, every, until, dose, gap, max } = plan;
    const next: Plan = {
      id: plan.id, kind: k, slots: k === 'need' ? [] : slots, anchor: start, ...(until ? { until } : {}),
      ...(k === 'days' ? { days: [...days!].sort() } : {}), ...(k === 'every' ? { every } : {}), ...(k === 'need' ? { dose, ...(gap ? { gap } : {}), ...(max ? { max } : {}) } : {}),
    };
    // A changed plan holds from today, so the days before are still judged by the old one.
    const { gone: _gone, ...was } = before ?? next;
    const changed = !old || !eq(clean(next), clean({ ...was, anchor: was.anchor ?? was.id }));
    const now = Date.now();
    const gone = goneBy(next.slots, old && planOn(old, today), now);
    const plans = changed ? withPlan(old?.plans ?? [], { ...next, id: today, ...(gone.length ? { gone } : {}) }) : old.plans;
    const stock = have === null ? null : old && have === leftIn(old, log) ? old.stock : { have, at: Date.now() };
    const med: Med = { ...m, name: m.name.trim(), ingredient: m.ingredient.trim(), strength: m.strength.trim(), why: m.why.trim(), note: m.note.trim(), c2: FORMS[m.form].two ? m.c2 : m.c1, plans, stock };
    useUi.setState({ draft: null });
    saved.current = true;
    if (old) { undoable('انحفظ التعديل', () => saveMed(med)); goBack('meds'); return; }
    saveMed(med);
    arrives(med.id);
    toast(k === 'need' ? `انضاف ${med.name} لعند اللزوم` : `انضاف ${med.name} عالظرف`);
    void leave(wide ? 1 : step + 1, 'today');
  };


  const colour = kind === 'need' || !plan.slots.length ? 'px' : PART_CLASS[partOf(plan.slots[0].t)];
  const two = FORMS[m.form].two;
  const look = lookOf({ ...m, c2: two ? m.c2 : m.c1 });
  const med = { ...m, c2: two ? m.c2 : m.c1 };
  const preview = <div ref={hero} className={`preview ${colour === 'px' ? 'pn' : colour}`}><Bubble look={look} /></div>;

  const name = (
    <div className="ask" data-part="0">
      <input className="input name-field" aria-label="اسم الدوا" autoFocus={!old} autoComplete="off" enterKeyHint="next" value={m.name} placeholder={wide ? 'اكتب اسمه' : 'سيتامول'} aria-invalid={(asked && !m.name.trim()) || undefined} onChange={(e) => pickName(e.target.value)} />
      {asked && !m.name.trim() && <Bad>اكتب اسمه متل ما هو عالعلبة.</Bad>}
      {hints.length > 0 && <ul className="hints">{hints.map((h) => <li key={h.name}><button type="button" onClick={() => { pickName(h.name, h); if (h.form) pickForm(h.form); }}><PillIcon aria-hidden /><b className="h3">{h.name}</b><span className="s dim">{h.ingredient}</span></button></li>)}</ul>}
      {m.ingredient && knownAs(m.name)?.ingredient === m.ingredient && <p className="found b dim"><Check aria-hidden />فيه {m.ingredient}</p>}
      {other && <p className="note bad-note" role="status"><TriangleAlert aria-hidden /><span className="s">عندك {other.name} بنفس المادة ({other.ingredient}). ممكن يكون نفس الدوا باسم تاني، فاسأل الصيدلي قبل ما تاخدهم سوا.</span></p>}
      <div className="pair">
        <Field label="العيار"><input className="input" autoComplete="off" value={m.strength} placeholder="٥ ملغ" onChange={(e) => set({ strength: e.target.value })} /></Field>
        <Field label="المادة الفعّالة"><input className="input" autoComplete="off" value={m.ingredient} placeholder="الاسم العلمي" onChange={(e) => set({ ingredient: e.target.value })} /></Field>
      </div>
    </div>
  );
  const shape = (
    <div className="ask" data-part="1">
      <div className="shapes" role="group" aria-label="شكله">{(Object.keys(FORMS) as FormId[]).map((f) => <button key={f} type="button" aria-pressed={f === m.form} aria-label={FORMS[f].name} onClick={() => pickForm(f)}><PillPicture look={{ ...look, form: f }} /><span className="xs">{SHORT[f] ?? FORMS[f].name}</span></button>)}</div>
      {([['c1', two ? 'لون نصها الأول' : 'لونه'], ...(two ? [['c2', 'لون نصها التاني']] : [])] as ['c1' | 'c2', string][]).map(([k, label]) => (
        <fieldset key={k}><legend className={two ? 'h3' : 'sr'}>{label}</legend>
          <div className="paints">{PAINT_IDS.map((c) => <button key={c} type="button" aria-pressed={m[k] === c} aria-label={PAINTS[c].name} title={PAINTS[c].name} style={{ '--c': PAINTS[c].hex } as CSSProperties} onClick={() => { set({ [k]: c }); turned(); }}><i /></button>)}</div>
        </fieldset>
      ))}
    </div>
  );
  const when = (
    <div className="ask" data-part="2">
      {kind !== 'need' && (
        <div className="tiles" role="group" aria-label="إيمتى بتاخده؟">{PARTS.map((p) => { const mine = plan.slots.filter((s) => tileOf(s.t) === p); return <Tile key={p} part={p} slots={mine} usual={settings.slots[p]} look={med} onFlip={() => flip(p)} onTime={(t) => move(mine[0].t, t)} />; })}</div>
      )}
      {asked && noTime && <Bad>اختار وقت واحد عالأقل.</Bad>}
      <fieldset><legend className="h3">كل قديش؟</legend>
        <div className="chips">{KINDS.map(([k, n]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}>{n}</button>)}</div>
        {kind === 'days' && <div className="chips weekdays" role="group" aria-label="أي أيام؟">{[6, 0, 1, 2, 3, 4, 5].map((d) => <button key={d} type="button" aria-pressed={!!plan.days?.includes(d)} onClick={() => put({ days: plan.days?.includes(d) ? plan.days.filter((x) => x !== d) : [...(plan.days ?? []), d] })}>{DAYS[d]}</button>)}</div>}
        {asked && noDay && <Bad>اختار يوم واحد عالأقل.</Bad>}
        {kind === 'every' && <Stepper label="كل كم يوم" value={plan.every ?? 2} min={2} max={90} onChange={(every) => put({ every })} say={(n) => (n === 2 ? 'يوم إي ويوم لا' : n === 7 ? 'كل أسبوع' : `كل ${daysWord(n)}`)} />}
      </fieldset>
      {FORMS[m.form].units.length > 1 && <Choice label="بشو بينقاس" value={m.unit} options={FORMS[m.form].units.map((u) => [u, UNITS[u].label])} onChange={pickUnit} />}
      {kind === 'need' ? (
        <>
          <Field label="قديش بالمرة"><Stepper label="قديش بالمرة" value={plan.dose ?? unit.start} step={unit.step} min={unit.step} onChange={(dose) => put({ dose })} say={(n) => amount(n, m.unit)} /></Field>
          <Field label="قديش لازم يمرق بين المرة والتانية" hint="خدها من نشرة الدوا. إذا ما مرق الوقت، بنبّهك قبل ما تكتبها."><Stepper label="الوقت بين المرتين" value={plan.gap ?? 0} max={72} onChange={(gap) => put({ gap })} say={(n) => (n ? hours(n) : 'ما حددت')} /></Field>
          <Field label="أكتر شي بـ٢٤ ساعة"><Stepper label="أكتر شي بأربعة وعشرين ساعة" value={plan.max ?? 0} step={plan.dose ?? unit.start} onChange={(max) => put({ max })} say={(n) => (n ? amount(n, m.unit) : 'ما حددت')} /></Field>
        </>
      ) : (
        <>
          <fieldset><legend className="h3">{plan.slots.length ? 'قديش كل مرة؟' : 'أي ساعة؟'}</legend>
            <ul className="slots">
              {plan.slots.map((s, i) => (
                <li key={s.t}>
                  <TimeField label={`وقت الجرعة ${num(i + 1)}`} value={s.t} look={lookOf(med, s.n)} onChange={(t) => move(s.t, t)} />
                  <Stepper label={`كمية جرعة ${PART_NAMES[partOf(s.t)]}`} value={s.n} step={unit.step} min={unit.step} onChange={(n) => put({ slots: plan.slots.map((x) => (x.t === s.t ? { ...x, n } : x)) })} say={(n) => amount(n, m.unit)} />
                  <button type="button" className="round clear" aria-label={`شيل ${clock(s.t)}`} onClick={() => put({ slots: plan.slots.filter((x) => x.t !== s.t) })}><Trash2 aria-hidden /></button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn soft sm" onClick={more}><Plus aria-hidden />وقت تاني</button>
          </fieldset>
        </>
      )}
      <fieldset><legend className="h3">والأكل؟</legend>
        <div className="chips">{(Object.keys(FOODS) as Food[]).map((f) => <button key={f} type="button" aria-pressed={f === m.food} onClick={() => set({ food: f })}>{f === 'any' ? 'ما بيفرق' : FOODS[f]}</button>)}</div>
      </fieldset>
      <fieldset><legend className="h3">لإيمتى؟</legend>
        <div className="chips">
          {LENGTHS.map(([n, text]) => <button key={n} type="button" aria-pressed={length === n} onClick={() => put({ until: n ? addDays(start, n - 1) : undefined })}>{text}</button>)}
          <UntilChip value={plan.until} on={length > 0 && !LENGTHS.some(([n]) => n === length)} start={start} min={today} onChange={(until) => put({ until })} />
        </div>
        {plan.until && <p className="s dim num">من {dayMonth(start)} لـ{dayMonth(plan.until)}</p>}
      </fieldset>
    </div>
  );
  const pack = PACK[m.unit] ?? 20;
  const count = (
    <div className="ask" data-part="3">
      <div className={colour === 'px' ? 'pm' : colour}>
        {COUNTED.includes(m.unit) && <Box med={med} left={have ?? 0} hollow={have === null} onFill={setHave} label={have === null ? 'ما عم نعدّها' : amount(have, m.unit)} />}
      </div>
      {have !== null && <Stepper label="كم عندك" value={have} step={unit.step < 1 ? 1 : unit.step} onChange={setHave} />}
      <Switch on={have !== null} onChange={(on) => setHave(on ? pack : null)} label="عدّ شو ضل بالعلبة" hint={`وخبّرني قبل ما تخلص بـ${daysWord(settings.warn)}`} />
    </div>
  );
  const rest = (
    <div className="ask">
      {kind !== 'need' && <Switch on={m.remind} onChange={(remind) => set({ remind })} label="ذكّرني بمواعيده" />}
      {kind !== 'need' && m.remind && <Switch on={m.strong} onChange={(strong) => set({ strong })} label="تنبيه قوي" hint="بيرن متل المنبّه، حتى والموبايل صامت. على تطبيق أندرويد." />}
      <Field label="لشو هالدوا؟"><input className="input" autoComplete="off" value={m.why} placeholder="الضغط، السكري…" onChange={(e) => set({ why: e.target.value })} /></Field>
      <Field label="ملاحظة"><textarea className="input" rows={2} value={m.note} placeholder="شو قال الدكتور، أو كيف بيتاخد" onChange={(e) => set({ note: e.target.value })} /></Field>
    </div>
  );
  const recap = (
    <div className={`recap ${colour}`}><Bubble mini look={lookOf(med, plan.slots[0]?.n)} /><div><b className="h3">{m.name}{m.strength && `، ${m.strength}`}</b><p className="s num">{[planWords(plan), m.food !== 'any' && FOODS[m.food]].filter(Boolean).join('، ')}</p></div></div>
  );
  const title = old ? `تعديل ${old.name}` : people.length > 1 ? `دوا جديد ${toWhom(me?.name)}` : 'دوا جديد';

  if (wide) return (
    <form ref={top} className="form desk-form" onSubmit={(e) => { e.preventDefault(); save(); }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault(); }}>
      <header className="page-head"><h1 className="h0">{title}</h1><button type="button" className="round" aria-label="سكّر بلا حفظ" onClick={() => goBack('meds')}><X aria-hidden /></button></header>
      <div className="halves">
        <div><div className="who-row">{preview}{name}</div>{shape}<h2 className="h3">كم {unit.label} عندك؟</h2>{count}</div>
        <div>{when}{rest}<button className="btn main" data-off={wrong !== null || undefined}>{old ? 'احفظ' : 'ضيفه عالظرف'}</button></div>
      </div>
    </form>
  );
  const [heading, under] = [['شو اسم الدوا؟', 'متل ما هو مكتوب عالعلبة.'], ['كيف شكله؟', 'لتعرفه من أول نظرة.'], ['إيمتى بتاخده؟', kind === 'need' ? 'بس لما تحتاجه.' : 'حط الحبة بوقتها.'], [`كم ${unit.label} عندك؟`, 'لينبّهك قبل ما تخلص.']][step];
  const following = ['كمّل', 'إيمتى بتاخده؟', `كم ${unit.label} عندك؟`][step];
  return (
    <form ref={top} className="form" onSubmit={(e) => { e.preventDefault(); if (old || step === 3) save(); else next(); }}>
      <header className="page-head back">
        <button type="button" className="round" aria-label="رجوع" onClick={() => goBack('meds')}><ChevronRight aria-hidden /></button>
        {old ? <h1 className="h1">{title}</h1> : <div className="pips" role="img" aria-label={`خطوة ${num(step + 1)} من ${num(4)}`}>{[0, 1, 2, 3].map((i) => <i key={i} data-is={i === step ? 'here' : i < step ? 'done' : undefined} />)}</div>}
      </header>
      {old ? <Choice label="شو بدك تعدّل" value={String(step)} options={[['0', 'الاسم'], ['1', 'الشكل'], ['2', 'إيمتى'], ['3', 'العلبة']]} onChange={(v) => { setAsked(false); setPage(+v); }} />
        : <div className="question"><h1 className="h0">{heading}</h1><p className="b dim">{under}</p></div>}
      <div key={step} className="step" data-first={step === 0 || undefined}>
        {step === 0 && name}
        {step === 1 && <>{preview}{shape}</>}
        {step === 2 && when}
        {step === 3 && <>{count}{rest}{recap}</>}
      </div>
      <div className="foot">{old ? <button className="btn main" data-off={wrong !== null || undefined}>احفظ</button> : step < 3 ? <button className="btn main" data-off={(wrong !== null && wrong <= step) || undefined}>{following}</button> : <button className="btn main">ضيفه عالظرف</button>}</div>
    </form>
  );
}
