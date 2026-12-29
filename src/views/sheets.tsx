import { useState, type ReactNode } from 'react';
import type { Med } from '../types';
import { MedWell } from '../blister';
import { toHM, moment, toISO, addDays } from '../lib/dates';
import { dosesOf, needOf, nextAfter, planOn, stateOf, leftIn } from '../lib/doses';
import { amount, clock, clockLong, dayName, foodHint, hours, medsWord, num, span, UNITS } from '../lib/words';
import { TimeField } from '../clock';
import { openSheet, refill, skip, take, takeNeeded, toast, undoable, useStore, useUi, type Take } from '../store';
import { Field, Sheet, Stepper, Sure } from '../ui';
import { MedPage } from './meds';

const Doc = () => <p className="advice">لا تاخد جرعتين سوا. كل دوا وإله حكم إذا تأخّر، فشوف نشرته أو اسأل الصيدلي.</p>;

/** «بعد ساعتين», to weigh a late dose against the next one. */
function nextWords(m: Med, t: Take): string | null {
  const log = useStore.getState().log;
  const d = dosesOf(m, t.day, log).find((x) => x.t === t.t);
  const next = d && nextAfter(d, log);
  if (!next) return null;
  const now = Date.now();
  return next.at <= now ? `جرعته الجاية صار وقتها: ${clockLong(next.t)}.` : `جرعته الجاية بعد ${span(next.at - now)}، ${next.day === toISO(new Date(now)) ? '' : `${dayName(next.day)} `}${clockLong(next.t)}.`;
}

function Head({ meds, n, children }: { meds: Med[]; n: number; children?: ReactNode }) {
  return (
    <div className="dose-head">
      <div className="wells">{meds.slice(0, 4).map((m) => <MedWell key={m.id} med={m} n={n} />)}</div>
      <div><b>{meds.length > 1 ? medsWord(meds.length) : meds[0].name}</b>{children}</div>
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
      <Head meds={meds} n={one.n}><p>{type === 'early' ? `موعد${many ? 'هم' : 'ه'} ${same ? '' : `${dayName(one.day)} `}${clockLong(one.t)}، بعد ${span(at - t)}.` : `كان موعد${many ? 'هم' : 'ه'} ${same ? '' : `${dayName(one.day)} `}${clockLong(one.t)}، قبل ${span(t - at)}.`}</p>{!many && type === 'late' && <p>{nextWords(meds[0], one)}</p>}</Head>
      {type === 'late' && <Doc />}
      <div className="stack">
        {type === 'late' && <button type="button" className="btn main" onClick={() => write(at)}>{many ? 'خدتهم بوقتهم ونسيت اكتبهم' : 'خدته بوقته ونسيت اكتبه'}</button>}
        <button type="button" className={type === 'late' ? 'btn soft' : 'btn main'} onClick={() => write()}>{type === 'early' ? 'إي، خدته هلق' : many ? 'خدتهم هلق' : 'خدته هلق'}</button>
        {type === 'late' ? <button type="button" className="btn quiet" onClick={() => { close(); skip(doses, many ? 'تخطّيتهم' : `تخطّيت ${meds[0].name}`); }}>{many ? 'تخطّيهم' : 'تخطّيه'}</button>
          : <button type="button" className="btn quiet" onClick={close}>لا، لسا</button>}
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
      <Head meds={[m]} n={n}>
        <p>{[m.strength, amount(n, m.unit), foodHint(m)].filter(Boolean).join('، ')}</p>
        <p>موعده {clockLong(s.t)}{entry?.s === 'k' && '، وتخطّيته'}</p>
      </Head>
      {m.why && <p className="fact"><b>لشو؟</b> {m.why}</p>}
      {m.note && <p className="fact"><b>ملاحظة:</b> {m.note}</p>}
      {entry?.s === 't' ? (
        <>
          <Field label="خدته الساعة"><TimeField label="خدته الساعة" value={when} onChange={setWhen} /></Field>
          <div className="stack">
            <button type="button" className="btn main" disabled={when === toHM(new Date(entry.at))} onClick={() => { close(); undoable('تعدّل الوقت', () => mark({ [s.key]: { ...entry, at: typed() } })); }}>احفظ الوقت</button>
            <button type="button" className="btn quiet" onClick={() => { close(); undoable('رجّعناها، ما انأخدت', () => mark({ [s.key]: null })); }}>ما خدته، رجّعها</button>
          </div>
        </>
      ) : (
        <div className="stack">
          <button type="button" className="btn main" onClick={() => { if (ahead) openSheet({ type: 'early', doses: [one] }); else { close(); take([one], `انكتبت: ${m.name}`); } }}>خدته هلق</button>
          {!ahead && (
            <div className="join"><TimeField label="خدته الساعة" value={when} onChange={setWhen} /><button type="button" className="btn soft" disabled={typed() > Date.now()} onClick={() => { close(); take([{ ...one, at: typed() }], `انكتبت الساعة ${clock(when)}`); }}>خدته بهالوقت</button></div>
          )}
          {entry ? <button type="button" className="btn quiet" onClick={() => { close(); undoable('رجع لمكانه', () => mark({ [s.key]: null })); }}>ما تخطّيته، رجّعه</button>
            : <button type="button" className="btn quiet" onClick={() => { close(); skip([one], `تخطّيت ${m.name}`); }}>تخطّيه</button>}
        </div>
      )}
      <button type="button" className="link" onClick={() => openSheet({ type: 'med', id: m.id })}>كل شي عن هالدوا</button>
    </>
  );
}

function NeedSheet({ m, close }: { m: Med; close: () => void }) {
  const log = useStore((s) => s.log);
  const [now] = useState(Date.now);
  const today = toISO(new Date(now));
  const p = planOn(m, today);
  const need = needOf(m, today, log, now);
  const dose = p?.dose ?? 1;
  return (
    <>
      <Head meds={[m]} n={dose}>
        <p>{need.last && `آخر مرة قبل ${span(now - need.last)}.`}</p>
        <p>{need.full ? `وصلت لأكتر شي كتبته باليوم: ${amount(p?.max ?? 0, m.unit)}.` : `كتبت إنه لازم يمرق ${hours(p?.gap ?? 0)} بين المرة والتانية.`}</p>
      </Head>
      {need.from && <p className="big-line">استنى {span(need.from - now)}، للساعة {clockLong(toHM(new Date(need.from)))}</p>}
      <Doc />
      <div className="stack">
        <button type="button" className="btn main" onClick={close}>تمام، بستنى</button>
        <Sure ask="بدك تكتب إنك خدته قبل وقته؟" yes="إي، خدته" onYes={() => { close(); takeNeeded(m, dose); }}>{(open) => <button type="button" className="btn quiet" onClick={open}>خدته وخلص</button>}</Sure>
      </div>
    </>
  );
}

const PACKS: Partial<Record<Med['unit'], number>> = { tab: 30, cap: 30, ml: 100, sachet: 20, shot: 5, puff: 200, iu: 300 };
function StockSheet({ m, close }: { m: Med; close: () => void }) {
  const { log, setStock } = useStore();
  const left = leftIn(m, log);
  const [add, setAdd] = useState(PACKS[m.unit] ?? 20);
  return (
    <>
      <Head meds={[m]} n={1}><p>{left === null ? 'ما عم نعدّ شو بالعلبة.' : left ? `ضل ${amount(left, m.unit)}.` : 'العلبة فاضية.'}</p></Head>
      <Field label={`كم ${UNITS[m.unit].label} جبت؟`}><Stepper label="كم جبت" value={add} step={UNITS[m.unit].step < 1 ? 1 : UNITS[m.unit].step} min={1} onChange={setAdd} /></Field>
      <p className="big-line">بيصيروا {num((left ?? 0) + add)}</p>
      <div className="stack">
        <button type="button" className="btn main" onClick={() => { close(); undoable(`زدنا ${amount(add, m.unit)}`, () => refill(m, add)); }}>زيدهم عالعلبة</button>
        <button type="button" className="btn quiet" onClick={() => { close(); undoable(`صار بالعلبة ${amount(add, m.unit)}`, () => setStock(m.id, add)); }}>لا، هدول كل يلي عندي</button>
      </div>
    </>
  );
}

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
      <Field label="الاسم"><input className="input" autoFocus autoComplete="off" value={name} placeholder="أمي، أبي، سليم…" onChange={(e) => setName(e.target.value)} /></Field>
      <div className="stack">
        <button className="btn main" disabled={!name.trim()}>احفظ</button>
        {p && people.length > 1 && <Sure ask={has ? `بينحذف ${p.name} ومعه ${medsWord(has)} وكل سجلّهم.` : `بينحذف ${p.name}.`} yes="احذف" onYes={() => { close(); undoable(`انحذف ${p.name}`, () => removePerson(p.id)); }}>{(open) => <button type="button" className="btn quiet" onClick={open}>احذف {p.name}</button>}</Sure>}
      </div>
    </form>
  );
}

export function Sheets() {
  const sheet = useUi((u) => u.sheet);
  const meds = useStore((s) => s.meds);
  if (!sheet) return null;
  const m = 'med' in sheet ? meds.find((x) => x.id === sheet.med) : sheet.type === 'med' ? meds.find((x) => x.id === sheet.id) : undefined;
  if (['dose', 'need', 'stock', 'med'].includes(sheet.type) && !m) return null;
  const title = { dose: 'الجرعة', late: 'خدته؟', early: 'لسا بكّير', need: 'لسا ما صار وقته', stock: 'العلبة', med: m?.name ?? '', person: 'id' in sheet && sheet.id ? 'الاسم' : 'مين كمان؟' }[sheet.type];
  return (
    // Only the sheet that is closing may clear itself: another may have taken its place.
    <Sheet key={sheet.n} title={title} onClose={() => { if (useUi.getState().sheet?.n === sheet.n) openSheet(null); }}>
      {(close) => {
        switch (sheet.type) {
          case 'dose': return <DoseSheet s={sheet} close={close} />;
          case 'late': case 'early': return <Ask type={sheet.type} doses={sheet.doses} close={close} />;
          case 'need': return <NeedSheet m={m!} close={close} />;
          case 'stock': return <StockSheet m={m!} close={close} />;
          case 'med': return <MedPage m={m!} close={close} />;
          case 'person': return <PersonSheet id={sheet.id} close={close} />;
        }
      }}
    </Sheet>
  );
}
