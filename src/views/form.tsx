import { Check, Plus, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { Food, FormId, HM, Med, Plan, Slot } from '../types';
import { MedWell, Well } from '../blister';
import { knock } from '../drag';
import { addDays, DAYS, daysBetween, PART_NAMES, PARTS, partOf, toISO, weekday } from '../lib/dates';
import { goneBy, leftIn, planOn, twin } from '../lib/doses';
import { knownAs, suggest } from '../lib/known';
import { clean, eq } from '../lib/sync';
import { amount, clock, dayMonth, days as daysWord, FOODS, FORMS, hours, num, planWords, toWhom, UNITS } from '../lib/words';
import { Pill, PAINT_IDS, PAINTS } from '../pill';
import { newId, openForm, toast, undoable, usePerson, useStore, useUi, withPlan } from '../store';
import { Choice, Field, Sheet, Stepper, Switch, TimeField } from '../ui';

type Kind = Exclude<Plan['kind'], 'off'>;
const KINDS: [Kind, string][] = [['daily', 'كل يوم'], ['days', 'أيام معيّنة'], ['every', 'كل كم يوم'], ['need', 'عند اللزوم']];
const LENGTHS: [number, string][] = [[0, 'دايم'], [5, '٥ أيام'], [7, 'أسبوع'], [10, '١٠ أيام'], [14, 'أسبوعين']];
const STEPS = ['شو الدوا', 'إيمتى', 'العلبة والتنبيه'];

function fresh(personId: string, morning: HM): Med {
  const today = toISO(new Date());
  return {
    id: newId(), personId, name: '', ingredient: '', strength: '', why: '', note: '', form: 'round', unit: 'tab', c1: 'white', c2: 'white', food: 'any',
    plans: [{ id: today, kind: 'daily', slots: [{ t: morning, n: 1 }], anchor: today }], stock: null, remind: true, strong: false, order: Date.now(),
  };
}

export function MedForm() {
  const form = useUi((u) => u.form);
  if (!form) return null;
  return <Form key={form.id ?? 'new'} id={form.id} />;
}

function Form({ id }: { id?: string }) {
  const { meds, log, people, settings, saveMed } = useStore();
  const me = usePerson();
  const today = toISO(new Date());
  const old = meds.find((m) => m.id === id);
  const [m, setM] = useState<Med>(() => old ?? fresh(me?.id ?? '', settings.slots.morning));
  const before = old && (planOn(old, today) ?? old.plans[0]);
  const [plan, setPlan] = useState<Plan>(() => {
    if (!before) return m.plans[0];
    if (before.kind !== 'off') return before;
    return { ...([...old!.plans].reverse().find((p) => p.kind !== 'off') ?? before), id: today, until: undefined };
  });
  const [step, setStep] = useState(0);
  const [asked, setAsked] = useState(false); // pressed «next» with no name
  const [have, setHave] = useState<number | null>(() => (old ? leftIn(old, log) : null));
  const top = useRef<HTMLDivElement>(null);
  const set = (x: Partial<Med>) => setM((o) => ({ ...o, ...x }));
  const put = (x: Partial<Plan>) => setPlan((o) => ({ ...o, ...x }));
  const unit = UNITS[m.unit];
  const other = useMemo(() => twin(m, meds, today), [m, meds, today]);
  const hints = useMemo(() => (old ? [] : suggest(m.name)), [m.name, old]);
  const kind = plan.kind as Kind;
  const start = plan.anchor ?? plan.id;
  const length = plan.until ? daysBetween(start, plan.until) + 1 : 0;
  const wrong = !m.name.trim() ? 0 : (kind !== 'need' && !plan.slots.length) || (kind === 'days' && !plan.days?.length) ? 1 : null;

  const turn = (n: number) => {
    if (n > step && wrong !== null && wrong < n) { setAsked(true); setStep(wrong); return; }
    knock();
    setAsked(false);
    setStep(n);
    top.current?.closest('.sheet-in')?.scrollTo(0, 0);
  };
  const pickForm = (f: FormId) => {
    const units = FORMS[f].units;
    const next = units.includes(m.unit) ? m.unit : units[0];
    if (next !== m.unit) pickUnit(next);
    set({ form: f, unit: next });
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
  const flip = (t: HM) => put({ slots: plan.slots.some((s) => s.t === t) ? plan.slots.filter((s) => s.t !== t) : sortSlots([...plan.slots, { t, n: plan.slots[0]?.n ?? unit.start }]) });
  const more = () => {
    let t = '10:00';
    while (plan.slots.some((s) => s.t === t)) t = `${String((+t.slice(0, 2) + 1) % 24).padStart(2, '0')}:00`;
    put({ slots: sortSlots([...plan.slots, { t, n: plan.slots[0]?.n ?? unit.start }]) });
  };
  const pickKind = (k: Kind) => put({
    kind: k,
    ...(k === 'days' && !plan.days?.length ? { days: [weekday(today)] } : {}),
    ...(k === 'every' && !plan.every ? { every: 2 } : {}),
    ...(k === 'need' ? { dose: plan.dose ?? plan.slots[0]?.n ?? unit.start } : {}),
    ...(k !== 'need' && !plan.slots.length ? { slots: [{ t: settings.slots.morning, n: plan.dose ?? unit.start }] } : {}),
  });

  const save = (close: () => void) => {
    if (wrong !== null) { setAsked(true); setStep(wrong); return; }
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
    close();
    if (old) undoable('انحفظ التعديل', () => saveMed(med));
    else { saveMed(med); toast(k === 'need' ? `انضاف ${med.name} لعند اللزوم` : `انضاف ${med.name} لظرفك`); }
  };

  return (
    <Sheet full title={old ? `تعديل ${old.name}` : people.length > 1 ? `دوا جديد ${toWhom(me?.name)}` : 'دوا جديد'} onClose={() => openForm(null)}>
      {(close) => (
        <form ref={top as never} className="form" onSubmit={(e) => { e.preventDefault(); if (step < 2) turn(step + 1); else save(close); }}>
          {/* Each step is a pill, and going on pops it. */}
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={i === step ? 'step' : undefined}>
                <button type="button" onClick={() => turn(i)}><Well id={`step${i}`} form={m.form} c1={m.c1} c2={m.c2} state={i < step ? 'out' : 'in'} /><span>{s}</span></button>
              </li>
            ))}
          </ol>

          {step === 0 && (
            <div className="step">
              <div className="name-box">
                <Field label="اسم الدوا" hint={asked && !m.name.trim() ? <em role="alert">اكتب اسمه متل ما هو عالعلبة.</em> : undefined}>
                  <input className="input big" autoFocus={!old} autoComplete="off" enterKeyHint="next" value={m.name} placeholder="كونكور، سيتامول…" onChange={(e) => pickName(e.target.value)} />
                </Field>
                {hints.length > 0 && <div className="hints">{hints.map((h) => <button key={h.name} type="button" onClick={() => { pickName(h.name, h); if (h.form) pickForm(h.form); }}><b>{h.name}</b> {h.ingredient}</button>)}</div>}
              </div>
              <div className="pair">
                <Field label="العيار"><input className="input" autoComplete="off" value={m.strength} placeholder="٥ ملغ" onChange={(e) => set({ strength: e.target.value })} /></Field>
                <Field label="المادة الفعّالة"><input className="input" autoComplete="off" value={m.ingredient} placeholder="الاسم العلمي" onChange={(e) => set({ ingredient: e.target.value })} /></Field>
              </div>
              {other && <p className="advice" role="status">عندك {other.name} بنفس المادة ({other.ingredient}). ممكن يكون نفس الدوا باسم تاني، فاسأل الصيدلي قبل ما تاخدهم سوا.</p>}
              <fieldset><legend>شكله</legend>
                <div className="shapes">{(Object.keys(FORMS) as FormId[]).map((f) => <button key={f} type="button" aria-pressed={f === m.form} aria-label={FORMS[f].name} onClick={() => pickForm(f)}><Pill form={f} c1={m.c1} c2={m.c2} /><span>{FORMS[f].name}</span></button>)}</div>
              </fieldset>
              {([['c1', FORMS[m.form].two ? 'لون نصها الأول' : 'لونه'], ...(FORMS[m.form].two ? [['c2', 'لون نصها التاني']] : [])] as ['c1' | 'c2', string][]).map(([k, label]) => (
                <fieldset key={k}><legend>{label}</legend>
                  <div className="paints">{PAINT_IDS.map((c) => <button key={c} type="button" aria-pressed={m[k] === c} aria-label={PAINTS[c].name} title={PAINTS[c].name} style={{ '--c': PAINTS[c].base, '--c-dark': PAINTS[c].dark } as React.CSSProperties} onClick={() => set({ [k]: c })}>{m[k] === c && <Check aria-hidden />}</button>)}</div>
                </fieldset>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="step">
              <Choice label="كل قديش" value={kind} options={KINDS} onChange={pickKind} />
              {kind === 'days' && (
                <fieldset><legend>أي أيام؟</legend>
                  <div className="weekdays">{[6, 0, 1, 2, 3, 4, 5].map((d) => <button key={d} type="button" aria-pressed={!!plan.days?.includes(d)} onClick={() => put({ days: plan.days?.includes(d) ? plan.days.filter((x) => x !== d) : [...(plan.days ?? []), d] })}>{DAYS[d]}</button>)}</div>
                  {asked && !plan.days?.length && <em role="alert">اختار يوم واحد عالأقل.</em>}
                </fieldset>
              )}
              {kind === 'every' && <Field label="كل كم يوم"><Stepper label="كل كم يوم" value={plan.every ?? 2} min={2} max={90} onChange={(every) => put({ every })} say={(n) => (n === 2 ? 'يوم إي ويوم لا' : n === 7 ? 'كل أسبوع' : `كل ${daysWord(n)}`)} /></Field>}
              {FORMS[m.form].units.length > 1 && <Choice label="بشو بينقاس" value={m.unit} options={FORMS[m.form].units.map((u) => [u, UNITS[u].label])} onChange={pickUnit} />}

              {kind === 'need' ? (
                <>
                  <Field label="قديش بالمرة"><Stepper label="قديش بالمرة" value={plan.dose ?? unit.start} step={unit.step} min={unit.step} onChange={(dose) => put({ dose })} say={(n) => amount(n, m.unit)} /></Field>
                  <Field label="قديش لازم يمرق بين المرة والتانية" hint="خدها من نشرة الدوا. إذا ما مرق الوقت، بنبّهك قبل ما تكتبها."><Stepper label="الوقت بين المرتين" value={plan.gap ?? 0} max={72} onChange={(gap) => put({ gap })} say={(n) => (n ? hours(n) : 'ما حددت')} /></Field>
                  <Field label="أكتر شي بـ٢٤ ساعة"><Stepper label="أكتر شي بأربعة وعشرين ساعة" value={plan.max ?? 0} step={plan.dose ?? unit.start} onChange={(max) => put({ max })} say={(n) => (n ? amount(n, m.unit) : 'ما حددت')} /></Field>
                </>
              ) : (
                <>
                  <fieldset><legend>إيمتى بتاخده؟</legend>
                    <div className="parts">{PARTS.map((p) => { const t = settings.slots[p]; return <button key={p} type="button" aria-pressed={plan.slots.some((s) => s.t === t)} onClick={() => flip(t)}><b>{p === 'night' ? 'قبل النوم' : PART_NAMES[p]}</b><span>{clock(t)}</span></button>; })}</div>
                    <ul className="slots">
                      {plan.slots.map((s, i) => (
                        <li key={i}>
                          <TimeField label={`وقت الجرعة ${num(i + 1)}`} value={s.t} onChange={(t) => { if (!plan.slots.some((x, j) => j !== i && x.t === t)) put({ slots: plan.slots.map((x, j) => (j === i ? { ...x, t } : x)) }); }} onDone={() => put({ slots: sortSlots(plan.slots) })} />
                          <Stepper label={`كمية جرعة ${PART_NAMES[partOf(s.t)]}`} value={s.n} step={unit.step} min={unit.step} onChange={(n) => put({ slots: plan.slots.map((x, j) => (j === i ? { ...x, n } : x)) })} say={(n) => (n === 1 ? unit.many : amount(n, m.unit))} />
                          <button type="button" className="icon-btn" aria-label={`شيل ${clock(s.t)}`} onClick={() => put({ slots: plan.slots.filter((_, j) => j !== i) })}><Trash2 aria-hidden /></button>
                        </li>
                      ))}
                    </ul>
                    {asked && !plan.slots.length && <em role="alert">اختار وقت واحد عالأقل.</em>}
                    <button type="button" className="btn soft" onClick={more}><Plus aria-hidden />وقت تاني</button>
                  </fieldset>
                  <fieldset><legend>والأكل؟</legend>
                    <div className="chips">{(Object.keys(FOODS) as Food[]).map((f) => <button key={f} type="button" aria-pressed={f === m.food} onClick={() => set({ food: f })}>{f === 'any' ? 'ما بيفرق' : FOODS[f]}</button>)}</div>
                  </fieldset>
                </>
              )}
              <fieldset><legend>لإيمتى؟</legend>
                <div className="chips">
                  {LENGTHS.map(([n, name]) => <button key={n} type="button" aria-pressed={length === n} onClick={() => put({ until: n ? addDays(start, n - 1) : undefined })}>{name}</button>)}
                  <label className="chip-date" data-on={(length > 0 && !LENGTHS.some(([n]) => n === length)) || undefined}>لتاريخ<input type="date" min={today} value={plan.until ?? ''} onChange={(e) => put({ until: e.target.value || undefined })} /></label>
                </div>
                {plan.until && <small>من {dayMonth(start)} لـ{dayMonth(plan.until)}</small>}
              </fieldset>
            </div>
          )}

          {step === 2 && (
            <div className="step">
              <div className="recap"><MedWell med={m} n={plan.slots[0]?.n} /><div><b>{m.name}{m.strength && `، ${m.strength}`}</b><p>{planWords(plan)}</p></div></div>
              <Switch on={have !== null} onChange={(on) => setHave(on ? 30 : null)} label="عدّ شو ضل بالعلبة" hint={`وخبّرني قبل ما تخلص بـ${daysWord(settings.warn)}`} />
              {have !== null && <Field label={`كم ${unit.label} عندك هلق؟`}><Stepper label="كم عندك" value={have} step={unit.step < 1 ? 1 : unit.step} onChange={setHave} /></Field>}
              {kind !== 'need' && <Switch on={m.remind} onChange={(remind) => set({ remind })} label="ذكّرني بمواعيده" />}
              {kind !== 'need' && m.remind && <Switch on={m.strong} onChange={(strong) => set({ strong })} label="تنبيه قوي" hint="بيرن متل المنبّه، حتى والموبايل صامت. على تطبيق أندرويد." />}
              <Field label="لشو هالدوا؟"><input className="input" autoComplete="off" value={m.why} placeholder="الضغط، السكري…" onChange={(e) => set({ why: e.target.value })} /></Field>
              <Field label="ملاحظة"><textarea className="input" rows={2} value={m.note} placeholder="شو قال الدكتور، أو كيف بيتاخد" onChange={(e) => set({ note: e.target.value })} /></Field>
            </div>
          )}

          <div className="foot">
            {step > 0 && <button type="button" className="btn quiet" onClick={() => turn(step - 1)}>رجوع</button>}
            {step < 2 && <button type="submit" className="btn main">{step ? 'العلبة والتنبيه' : 'إيمتى بتاخده؟'}</button>}
            {(step === 2 || old) && <button type="button" className={step === 2 ? 'btn main' : 'btn soft'} onClick={() => save(close)}>{old ? 'احفظ' : 'ضيفه'}</button>}
          </div>
        </form>
      )}
    </Sheet>
  );
}
