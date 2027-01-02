import { CirclePause, History, Info, Undo2, UserPlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { Med } from '../types';
import { Box, COUNTED } from '../box';
import { Bubble, lookOf } from '../bubble';
import { toHM, moment, toISO, addDays, partOf, type Part } from '../lib/dates';
import { dosesOf, needOf, nextAfter, planOn, stateOf, leftIn } from '../lib/doses';
import { amount, clock, clockLong, dayName, foodHint, hours, medsWord, span, UNITS } from '../lib/words';
import { TimeField } from '../clock';
import { goMed } from '../route';
import { PART_CLASS } from '../strip';
import { openSheet, refill, skip, take, takeNeeded, toast, undoable, useStore, useUi, type Take } from '../store';
import { Field, Sheet, Stepper, Sure } from '../ui';

const Doc = () => <p className="note"><Info aria-hidden /><span className="s">لا تاخد جرعتين سوا لتعوّض. كل دوا وإله حكم إذا تأخّر، فشوف نشرته أو اسأل الصيدلي.</span></p>;

/** «بعد ساعتين», to weigh a late dose against the next one. */
function nextWords(m: Med, t: Take): string | null {
  const log = useStore.getState().log;
  const d = dosesOf(m, t.day, log).find((x) => x.t === t.t);
  const next = d && nextAfter(d, log);
  if (!next) return null;
  const now = Date.now();
  return next.at <= now ? `جرعته الجاية صار وقتها: ${clockLong(next.t)}.` : `جرعته الجاية بعد ${span(next.at - now)}، ${next.day === toISO(new Date(now)) ? '' : `${dayName(next.day)} `}${clockLong(next.t)}.`;
}

/** What it is about: its pills in the colour of their hour, and the words beside them. */
function Head({ meds, n, part, out, children }: { meds: Med[]; n: number; part?: Part; out?: boolean; children?: ReactNode }) {
  const many = meds.length > 1;
  return (
    <div className={`about ${part ? PART_CLASS[part] : 'px'}`} data-many={many || undefined}>
      <div className="pills">{meds.slice(0, 3).map((m) => <Bubble key={m.id} look={lookOf(m, n)} state={out ? 'out' : 'in'} mini={many} />)}</div>
      <div><b className="h2">{many ? medsWord(meds.length) : meds[0].name}</b>{children}</div>
    </div>
  );
}

/** Early or late: asked first, because either may be a slip, and because a late one has a next one coming. */
function Ask({ type, doses, close }: { type: 'late' | 'early'; doses: Take[]; close: () => void }) {
  const all = useStore((s) => s.meds);
  const meds = doses.map((d) => all.find((m) => m.id === d.med)).filter((m) => !!m);
  const [t] = useState(() => Date.now());
  if (!meds.length) return null;
  const one = doses[0];
  const at = moment(one.day, one.t);
  const many = doses.length > 1;
  const done = many ? 'انكتبوا' : `انكتبت: ${meds[0].name}`;
  const write = (when?: number) => { close(); take(doses.map((d) => ({ ...d, at: when })), done); };
  const same = one.day === toISO(new Date(t));
  return (
    <>
      <Head meds={meds} n={one.n} part={partOf(one.t)}><p>{type === 'early' ? `موعد${many ? 'هم' : 'ه'} ${same ? '' : `${dayName(one.day)} `}${clockLong(one.t)}، بعد ${span(at - t)}.` : `كان موعد${many ? 'هم' : 'ه'} ${same ? '' : `${dayName(one.day)} `}${clockLong(one.t)}، قبل ${span(t - at)}.`}</p>{many && <p className="s dim">{meds.map((m) => m.name).join('، ')}</p>}{!many && type === 'late' && <p className="s dim">{nextWords(meds[0], one)}</p>}</Head>
      {type === 'late' && <Doc />}
      <div className="stack">
        {type === 'late' && <button type="button" className="btn main" onClick={() => write(at)}><History aria-hidden />{many ? 'خدتهم بوقتهم ونسيت اكتبهم' : 'خدته بوقته ونسيت اكتبه'}</button>}
        <button type="button" className={type === 'late' ? 'btn soft' : 'btn main'} onClick={() => write()}>{type === 'early' ? (many ? 'إي، خدتهم هلق' : 'إي، خدته هلق') : many ? 'خدتهم هلق' : 'خدته هلق'}</button>
        {type === 'late' ? <button type="button" className="btn red" onClick={() => { close(); skip(doses, many ? 'تخطّيتهم' : `تخطّيت ${meds[0].name}`); }}>{many ? 'تخطّيهم' : 'تخطّيه'}</button>
          : <button type="button" className="btn soft" onClick={close}>لا، لسا</button>}
      </div>
    </>
  );
}

/** One dose, whatever became of it. */
function DoseSheet({ s, close }: { s: { key: string; med: string; day: string; t: string }; close: () => void }) {
  const { meds, log, mark } = useStore();
  const m = meds.find((x) => x.id === s.med);
  const entry = log[s.key];
  const [when, setWhen] = useState(() => toHM(new Date(entry?.at ?? Date.now())));
  if (!m) return null;
  const d = dosesOf(m, s.day, log).find((x) => x.t === s.t);
  const n = entry?.n ?? d?.n ?? 1;
  const one: Take = { med: m.id, day: s.day, t: s.t, n };
  // The hour typed belongs to the dose's day, unless it was written after midnight.
  const typed = () => { const a = moment(s.day, when); return a < moment(s.day, s.t) - 12 * 3_600_000 ? moment(addDays(s.day, 1), when) : a; };
  const ahead = !!d && stateOf(d, Date.now()) === 'later';
  return (
    <>
      <Head meds={[m]} n={n} part={partOf(s.t)} out={entry?.s === 't'}>
        <p className="num">{[m.strength, amount(n, m.unit), foodHint(m)].filter(Boolean).join('، ')}</p>
        <p className="s dim">موعده {clockLong(s.t)}{entry?.s === 'k' && '، وتخطّيته'}</p>
      </Head>
      {m.why && <p className="fact"><b>لشو؟</b> {m.why}</p>}
      {m.note && <p className="fact"><b>ملاحظة:</b> {m.note}</p>}
      {entry?.s === 't' ? (
        <>
          <div className="line"><span className="t">خدته الساعة</span><TimeField label="خدته الساعة" value={when} look={lookOf(m, n)} onChange={setWhen} /></div>
          <div className="stack">
            <button type="button" className="btn main" hidden={when === toHM(new Date(entry.at))} onClick={() => { close(); undoable('تعدّل الوقت', () => mark({ [s.key]: { ...entry, at: typed() } })); }}>احفظ الوقت</button>
            <button type="button" className="btn soft" onClick={() => { close(); undoable('رجّعناها، ما انأخدت', () => mark({ [s.key]: null })); }}><Undo2 aria-hidden />ما خدته، رجّعها</button>
          </div>
        </>
      ) : (
        <div className="stack">
          <button type="button" className="btn main" onClick={() => { if (ahead) openSheet({ type: 'early', doses: [one] }); else { close(); take([one], `انكتبت: ${m.name}`); } }}>خدته هلق</button>
          {!ahead && (
            <div className="line"><TimeField label="خدته الساعة" value={when} look={lookOf(m, n)} onChange={setWhen} /><button type="button" className="btn soft" disabled={typed() > Date.now()} onClick={() => { close(); take([{ ...one, at: typed() }], `انكتبت الساعة ${clock(when)}`); }}>خدته بهالوقت</button></div>
          )}
          {entry ? <button type="button" className="btn soft" onClick={() => { close(); undoable('رجع لمكانه', () => mark({ [s.key]: null })); }}>ما تخطّيته، رجّعه</button>
            : <button type="button" className="btn red" onClick={() => { close(); skip([one], `تخطّيت ${m.name}`); }}>تخطّيه</button>}
        </div>
      )}
      <All m={m} close={close} />
    </>
  );
}

const All = ({ m, close }: { m: Med; close: () => void }) => <button type="button" className="btn bare" onClick={() => { close(); goMed(m.id); }}>كل شي عن هالدوا</button>;

function NeedSheet({ m, close }: { m: Med; close: () => void }) {
  const log = useStore((s) => s.log);
  const [now] = useState(Date.now);
  const today = toISO(new Date(now));
  const p = planOn(m, today);
  const need = needOf(m, today, log, now);
  const dose = p?.dose ?? 1;
  const take_ = () => { close(); takeNeeded(m, dose); };
  const rules = [p?.gap && `لازم يمرق ${hours(p.gap)} بين المرة والتانية`, p?.max && `أكتر شي ${amount(p.max, m.unit)} بـ٢٤ ساعة`].filter(Boolean).join('، و');
  return (
    <>
      <Head meds={[m]} n={dose}>
        {need.from && <b className="h2">{span(need.from - now)}</b>}
        <p>{need.last ? `آخر مرة قبل ${span(now - need.last)}.` : 'ما خدت منه اليوم.'}</p>
        {need.full && <p className="s">وصلت لأكتر شي كتبته باليوم: {amount(p?.max ?? 0, m.unit)}.</p>}
      </Head>
      {need.from && need.last && (
        <div className="wait pe">
          <span className="bar" aria-hidden><i style={{ transform: `scaleX(${Math.min(1, Math.max(0.02, (now - need.last) / (need.from - need.last)))})` }} /></span>
          <p className="s num dim"><span>{clock(toHM(new Date(need.last)))}</span><span>بيصير وقته {clockLong(toHM(new Date(need.from)))}</span></p>
        </div>
      )}
      {rules && <p className="s dim">كتبت إنه {rules}.</p>}
      {need.from && <Doc />}
      <div className="stack">
        {need.from ? (
          <>
            <button type="button" className="btn main" onClick={close}>تمام، بستنى</button>
            <Sure ask="بدك تكتب إنك خدته قبل وقته؟" yes="إي، خدته" onYes={take_}>{(open) => <button type="button" className="btn red" onClick={open}>خدته وخلص</button>}</Sure>
          </>
        ) : <button type="button" className="btn main" onClick={take_}>خدت {amount(dose, m.unit)} هلق</button>}
        <All m={m} close={close} />
      </div>
    </>
  );
}

const PACKS: Partial<Record<Med['unit'], number>> = { tab: 30, cap: 30, ml: 100, sachet: 20, shot: 5, puff: 200, iu: 300 };
function StockSheet({ m, close }: { m: Med; close: () => void }) {
  const { log, setStock } = useStore();
  const left = leftIn(m, log);
  const [add, setAdd] = useState(PACKS[m.unit] ?? 20);
  const part = planOn(m, toISO(new Date()))?.slots[0]?.t;
  const counted = COUNTED.includes(m.unit);
  return (
    <>
      {counted ? <div className={part ? PART_CLASS[partOf(part)] : 'px'}><Box med={m} left={add} onFill={setAdd} label={amount(add, m.unit)} /><p className="s dim mid">اسحب إصبعك عالظرف، أو:</p></div>
        : <Head meds={[m]} n={1} part={part ? partOf(part) : undefined}><p>كم {UNITS[m.unit].label} جبت؟</p></Head>}
      <Stepper label="كم جبت" value={add} step={UNITS[m.unit].step < 1 ? 1 : UNITS[m.unit].step} min={1} onChange={setAdd} />
      <p className="line"><span className="b dim">{left === null ? 'ما كنا عم نعدّها، بيصير عندك' : left ? `ضل ${amount(left, m.unit)}، وبيصير عندك` : 'العلبة فاضية، وبيصير عندك'}</span><b className="h2 num">{amount((left ?? 0) + add, m.unit)}</b></p>
      <div className="stack">
        <button type="button" className="btn main" onClick={() => { close(); undoable(`زدنا ${amount(add, m.unit)}`, () => refill(m, add)); }}>زيدهم عالعلبة</button>
        <button type="button" className="btn soft" onClick={() => { close(); undoable(`صار بالعلبة ${amount(add, m.unit)}`, () => setStock(m.id, add)); }}>لا، هدول كل يلي عندي</button>
      </div>
    </>
  );
}

function StopSheet({ m, close }: { m: Med; close: () => void }) {
  const setPlan = useStore((s) => s.setPlan);
  return (
    <>
      <p className="b">بيوقف من اليوم، وبيضل سجلّه محفوظ. اسأل دكتورك قبل ما توقّف دوا دايم.</p>
      <div className="stack">
        <button type="button" className="btn soft stop" onClick={() => { close(); undoable(`وقف ${m.name}`, () => setPlan(m.id, { id: toISO(new Date()), kind: 'off', slots: [] })); }}><CirclePause aria-hidden />وقّف {m.name}</button>
        <button type="button" className="btn main" onClick={close}>خلّيه</button>
      </div>
    </>
  );
}

const FAMILY = ['أمي', 'أبي', 'ستّي', 'جدّي', 'ابني', 'بنتي'];
function PersonSheet({ id, close }: { id?: string; close: () => void }) {
  const { people, meds, savePerson, removePerson, setSettings } = useStore();
  const p = people.find((x) => x.id === id);
  const [name, setName] = useState(p?.name ?? '');
  const has = meds.filter((m) => m.personId === id).length;
  const save = () => {
    if (!name.trim()) return;
    const saved = savePerson(name, id);
    if (!id) setSettings({ person: saved });
    close();
    toast(id ? 'تعدّل الاسم' : `صار لـ${name.trim()} ظرف لحاله`);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>
      {!id && <p className="b dim">كل واحد إله ظرف لحاله، وتنبيهاته باسمه.</p>}
      {!id && <div className="chips">{FAMILY.filter((n) => !people.some((x) => x.name === n)).map((n) => <button key={n} type="button" aria-pressed={n === name.trim()} onClick={() => setName(n)}>{n}</button>)}</div>}
      <Field label={id ? 'الاسم' : 'أو اكتب الاسم'}><input className="input" autoFocus={!!id} autoComplete="off" value={name} placeholder="سليم، خالتي…" onChange={(e) => setName(e.target.value)} /></Field>
      <div className="stack">
        <button className="btn main" disabled={!name.trim()}>{id ? 'احفظ' : <><UserPlus aria-hidden />ضيفه</>}</button>
        {p && people.length > 1 && <Sure ask={has ? `بينحذف ${p.name} ومعه ${medsWord(has)} وكل سجلّهم.` : `بينحذف ${p.name}.`} yes="احذف" onYes={() => { close(); undoable(`انحذف ${p.name}`, () => removePerson(p.id)); }}>{(open) => <button type="button" className="btn red" onClick={open}>احذف {p.name}</button>}</Sure>}
      </div>
    </form>
  );
}

export function Sheets() {
  const sheet = useUi((u) => u.sheet);
  const meds = useStore((s) => s.meds);
  if (!sheet) return null;
  const m = 'med' in sheet ? meds.find((x) => x.id === sheet.med) : undefined;
  if (['dose', 'need', 'stock', 'stop'].includes(sheet.type) && !m) return null;
  const many = 'doses' in sheet && sheet.doses.length > 1;
  const title = { dose: 'الجرعة', late: many ? 'خدتهم؟' : 'خدته؟', early: 'لسا بكّير', need: m && needOf(m, toISO(new Date()), useStore.getState().log, Date.now()).from ? 'استنى شوي' : 'عند اللزوم', stock: m ? `كم ${UNITS[m.unit].label} جبت؟` : '', stop: `توقّف ${m?.name}؟`, person: 'id' in sheet && sheet.id ? 'الاسم' : 'مين كمان؟' }[sheet.type];
  return (
    // Only the sheet that is closing may clear itself: another may have taken its place.
    <Sheet key={sheet.n} title={title} onClose={() => { if (useUi.getState().sheet?.n === sheet.n) openSheet(null); }}>
      {(close) => {
        switch (sheet.type) {
          case 'dose': return <DoseSheet s={sheet} close={close} />;
          case 'late': case 'early': return <Ask type={sheet.type} doses={sheet.doses} close={close} />;
          case 'need': return <NeedSheet m={m!} close={close} />;
          case 'stock': return <StockSheet m={m!} close={close} />;
          case 'stop': return <StopSheet m={m!} close={close} />;
          case 'person': return <PersonSheet id={sheet.id} close={close} />;
        }
      }}
    </Sheet>
  );
}
