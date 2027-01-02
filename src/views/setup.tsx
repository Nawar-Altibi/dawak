import { BellRing, Check, ChevronRight, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bubble } from '../bubble';
import { CAN_SIGN_IN } from '../firebase-config';
import { PARTS } from '../lib/dates';
import { onPhone, type Allowed } from '../native';
import type { Look } from '../pictures';
import { go, goBack, leave, openForm, type Page } from '../route';
import { readBackup, toast, useStore } from '../store';
import { PART_CLASS } from '../strip';
import { SignIn } from './account';

const DEMO: Look[] = [{ form: 'round', c1: 'yellow', c2: 'yellow' }, { form: 'capsule', c1: 'red', c2: 'white' }, { form: 'softgel', c1: 'orange', c2: 'orange' }];
const WHO: [name: string, text: string][] = [['', 'إلي'], ['أمي', 'لأمي'], ['أبي', 'لأبي'], ['?', 'لحدا تاني']];

/** The first page teaches the one thing there is to learn: press the pill, and an empty bubble means it was taken. */
function Hello() {
  const replace = useStore((s) => s.replace);
  const [out, setOut] = useState<number[]>([]);
  const all = out.length === DEMO.length;
  // Pressed them all: the strip fills again, as it will each morning.
  useEffect(() => { if (!all) return; const t = setTimeout(() => setOut([]), 2400); return () => clearTimeout(t); }, [all]);
  return (
    <div className="hello">
      <header><h1 className="n2">خدت دواك؟</h1><p className="b dim">كل يوم إله ظرف. بتاخد الدوا، بتضغط حبته. الفاضية يعني انأخدت.</p></header>
      <div className="demo pn">
        <div>{DEMO.map((look, i) => <button key={look.form} type="button" className="push" aria-label={`حبة للتجربة ${i + 1}`} aria-pressed={out.includes(i)} onClick={() => setOut((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]))}><Bubble id={`demo${i}`} look={look} state={out.includes(i) ? 'out' : 'in'} /></button>)}</div>
        <p className="t" aria-live="polite">{all ? 'هيك بس. بكرا بيرجع مليان.' : out.length ? 'وهي انأخدت.' : 'جرّب، اضغط حبة.'}</p>
      </div>
      <div className="stack">
        <button type="button" className="btn main" onClick={() => go('who')}>يلا نبلّش</button>
        {CAN_SIGN_IN && <SignIn className="btn soft" label="عندي حساب، فوت بـGoogle" onDone={(found) => { if (!found) toast('ما في أدوية بهالحساب لسا. ضيف أول دوا وبينحفظ فيه.'); }} />}
        <label className="btn bare file"><Upload aria-hidden />رجّع نسخة احتياطية<input type="file" accept="application/json,.json" onChange={async (e) => { const f = e.target.files?.[0]; const data = f && readBackup(await f.text()); if (data) replace(data); else if (f) toast('هالملف مو نسخة من «خدت دواك؟».'); }} /></label>
      </div>
    </div>
  );
}

const Back = () => <button type="button" className="round" aria-label="رجوع" onClick={() => goBack('today')}><ChevronRight aria-hidden /></button>;

export function Setup({ page, allowed, ask }: { page: Page; allowed: Allowed | null; ask: (what: keyof Allowed) => void }) {
  const begin = useStore((s) => s.begin);
  const [who, setWho] = useState(0);
  const [name, setName] = useState('');
  const start = (steps: number) => { const n = WHO[who][0]; void leave(steps, 'today').then(() => { begin(n === '?' ? name : n); openForm(); }); };
  const ready = who < 3 || !!name.trim();
  // Said yes, here or in the phone's own window: on to the first medicine.
  const yes = page === 'allow' && !!allowed?.notify;
  useEffect(() => { if (yes) start(2); }, [yes]);

  if (page === 'allow' && onPhone) return (
    <div className="hello who">
      <Back />
      <div className="rings pe"><i className="halo" /><Bubble look={DEMO[1]} /></div>
      <header><h1 className="h0">خلّيه يرن بوقته</h1><p className="b dim">اسمح بالإشعارات، وإلا ما رح يرن شي. بيرن حتى والتطبيق مسكّر، وبتجاوبه من الإشعار نفسه.</p></header>
      <div className="stack"><button type="button" className="btn main" onClick={() => ask('notify')}><BellRing aria-hidden />اسمح بالإشعارات</button><button type="button" className="btn soft" onClick={() => start(2)}>بعدين</button></div>
    </div>
  );
  if (page === 'who') return (
    <form className="hello who" onSubmit={(e) => { e.preventDefault(); if (!ready) return; if (onPhone && !allowed?.notify) go('allow'); else start(1); }}>
      <Back />
      <header><h1 className="h0">أدوية مين؟</h1><p className="b dim">فيك تضيف الباقي بعدين.</p></header>
      <div className="whose" role="group" aria-label="أدوية مين؟">{WHO.map(([, text], i) => <button key={text} type="button" className={`h2 ${PART_CLASS[PARTS[i]]}`} aria-pressed={who === i} onClick={() => setWho(i)}><span>{text}</span>{who === i && <Check aria-hidden />}</button>)}</div>
      {who === 3 && <input className="input name-field" aria-label="الاسم" autoFocus autoComplete="off" value={name} placeholder="اسمه" onChange={(e) => setName(e.target.value)} />}
      <div className="stack"><button className="btn main" disabled={!ready}>كمّل</button></div>
    </form>
  );
  return <Hello />;
}
