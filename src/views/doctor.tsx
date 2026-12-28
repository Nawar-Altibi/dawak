import { ArrowRight, Printer, Share2 } from 'lucide-react';
import { onPhone, usePhone } from '../native';
import { addDays } from '../lib/dates';
import { planOn, running, tally } from '../lib/doses';
import { amount, dayMonth, foodHint, fullDay, hours, num, planWords, timesWord, medsOf } from '../lib/words';
import { toast, usePerson, useStore } from '../store';
import { useNow } from '../ui';
import type { Med } from '../types';

function doseWords(m: Med, today: string): string {
  const p = planOn(m, today)!;
  if (p.kind === 'need') return [amount(p.dose ?? 1, m.unit), p.gap && `كل ${hours(p.gap)} أو أكتر`, p.max && `لحد ${amount(p.max, m.unit)} باليوم`].filter(Boolean).join('، ');
  const all = p.slots.every((s) => s.n === p.slots[0].n) ? amount(p.slots[0].n, m.unit) : p.slots.map((s) => amount(s.n, m.unit)).join('، ');
  return [all, foodHint(m)].filter(Boolean).join('، ');
}

/** One page to hand over: what is taken, how much, and how it went. */
export function Doctor() {
  const { meds: all, log } = useStore();
  const me = usePerson();
  const { now, today } = useNow();
  const meds = all.filter((m) => m.personId === me?.id && running(m, today) && planOn(m, today)).sort((a, b) => a.order - b.order);
  const from = addDays(today, -29);
  const text = [
    `${medsOf(me?.name)} بتاريخ ${dayMonth(today)} ${num(+today.slice(0, 4))}`,
    ...meds.map((m) => `• ${[m.name, m.strength].filter(Boolean).join(' ')}${m.ingredient ? ` (${m.ingredient})` : ''}: ${doseWords(m, today)}، ${planWords(planOn(m, today))}`),
  ].join('\n');
  const print = () => (onPhone ? void usePhone().then(({ Phone }) => Phone.print({ name: 'أدويتي' })) : window.print());
  const share = async () => {
    try {
      if (onPhone) await (await usePhone()).Phone.share({ title: 'أدويتي', text });
      else if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast('انتسخت القائمة. لزقها وين ما بدك.'); }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('ما قدرنا نشاركها. جرّب الطباعة.');
    }
  };
  return (
    <div className="doctor">
      <header className="page-head no-print">
        <a className="btn quiet" href="#/log"><ArrowRight aria-hidden />السجل</a>
        <div className="row"><button type="button" className="btn soft" onClick={() => void share()}><Share2 aria-hidden />ابعتها</button><button type="button" className="btn main" onClick={print}><Printer aria-hidden />اطبعها</button></div>
      </header>
      <article className="paper">
        <h1>{me?.name === 'أنا' ? 'قائمة الأدوية' : `أدوية ${me?.name}`}</h1>
        <p>{fullDay(today)} {num(+today.slice(0, 4))}</p>
        {meds.length ? (
          <table>
            <thead><tr><th>الدوا</th><th>قديش</th><th>إيمتى</th><th>آخر ٣٠ يوم</th></tr></thead>
            <tbody>
              {meds.map((m) => {
                const t = tally([m], from, today, log, now);
                const need = planOn(m, today)!.kind === 'need';
                const times = need ? Object.keys(log).filter((k) => k.startsWith(`${m.id}|`) && k.split('|')[1] >= from && log[k].s === 't').length : 0;
                const p = planOn(m, today)!;
                return (
                  <tr key={m.id}>
                    <td><b>{m.name}</b> {m.strength}<small>{m.ingredient}</small>{m.why && <small>لـ: {m.why}</small>}</td>
                    <td>{doseWords(m, today)}</td>
                    <td>{planWords(p)}<small>من {dayMonth(m.plans[0].id)}{p.until && ` لـ${dayMonth(p.until)}`}</small></td>
                    <td>{need ? (times ? `خدته ${timesWord(times)}` : 'ما خدته') : t.due ? <>{num(t.taken)} من {num(t.due)}<small>{t.missed > 0 && `فات ${num(t.missed)}`}{t.missed > 0 && t.skipped > 0 && '، '}{t.skipped > 0 && `تخطّى ${num(t.skipped)}`}</small></> : 'لسا جديد'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <p>ما في أدوية ماشية هلق.</p>}
        {meds.some((m) => m.note) && <><h2>ملاحظات</h2><ul>{meds.filter((m) => m.note).map((m) => <li key={m.id}><b>{m.name}:</b> {m.note}</li>)}</ul></>}
        <footer>كتبها صاحبها بتطبيق «خدت دواك؟». مو وصفة طبية.</footer>
      </article>
    </div>
  );
}
