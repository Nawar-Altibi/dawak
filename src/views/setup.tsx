import { useEffect, useState } from 'react';
import type { FormId, Paint } from '../types';
import { Well } from '../blister';
import { CAN_SIGN_IN } from '../firebase-config';
import { openForm, readBackup, toast, useStore } from '../store';
import { Field } from '../ui';
import { SignIn } from './account';

const DEMO: [FormId, Paint, Paint][] = [['round', 'yellow', 'yellow'], ['capsule', 'coral', 'white'], ['softgel', 'orange', 'orange']];

/** The first page teaches the one thing there is to learn: press the pill, and an empty dome means it was taken. */
export function Setup() {
  const { begin, replace } = useStore();
  const [out, setOut] = useState<number[]>([]);
  const [name, setName] = useState('');
  const all = out.length === DEMO.length;
  // Pressed them all: the strip fills again, as it will each morning.
  useEffect(() => { if (!all) return; const t = setTimeout(() => setOut([]), 2600); return () => clearTimeout(t); }, [all]);
  const start = () => { begin(name); openForm({}); };
  return (
    <div className="setup">
      <h1>خدت دواك؟</h1>
      <p className="sub">كل يوم إله ظرف. بتاخد الدوا، بتضغط حبته. الفاضية يعني انأخدت.</p>
      <div className="blister demo" data-hint={!out.length || undefined}>
        <ul className="cells">{DEMO.map(([form, c1, c2], i) => (
          <li key={form} className="cell"><button type="button" className="press" aria-label={`حبة للتجربة ${i + 1}`} aria-pressed={out.includes(i)} onClick={() => setOut((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]))}><Well id={`demo${i}`} form={form} c1={c1} c2={c2} state={out.includes(i) ? 'out' : 'in'} /></button></li>
        ))}</ul>
        <p aria-live="polite">{all ? 'هيك بس. بكرا بيرجع مليان.' : out.length ? 'وهي انأخدت.' : 'جرّب، اضغط حبة.'}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); start(); }}>
        <Field label="أدوية مين؟" hint="اتركها فاضية إذا إلك. فيك تضيف أمك وأبوك بعدين."><input className="input big" autoComplete="off" value={name} placeholder="إلي" onChange={(e) => setName(e.target.value)} /></Field>
        <button className="btn main wide">ضيف أول دوا</button>
      </form>
      <div className="have">
        <span className="muted">عندك أدوية محفوظة من قبل؟</span>
        <div className="row">
          {CAN_SIGN_IN && <SignIn label="فوت بحساب Google" onDone={(found) => { if (!found) toast('ما في أدوية بهالحساب لسا. ضيف أول دوا وبينحفظ فيه.'); }} />}
          <label className="btn quiet file">رجّع نسخة احتياطية<input type="file" accept="application/json,.json" onChange={async (e) => { const f = e.target.files?.[0]; const data = f && readBackup(await f.text()); if (data) replace(data); else if (f) toast('هالملف مو نسخة من «خدت دواك؟».'); }} /></label>
        </div>
      </div>
    </div>
  );
}
