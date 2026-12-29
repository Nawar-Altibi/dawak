import { BellRing, CalendarPlus, Check, Download, Pencil, Plus, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PALETTES, type Settings as S } from '../types';
import { PART_NAMES, PARTS } from '../lib/dates';
import { knock } from '../drag';
import { calendar } from '../lib/remind';
import { days, medsWord, minutes, timesWord } from '../lib/words';
import { onPhone, type Allowed } from '../native';
import { allowed, askPage, askPhone, pageCanRing, testPhone } from '../remind';
import { download, downloadBackup, openSheet, readBackup, snapshot, toast, undoable, useStore } from '../store';
import { TimeField } from '../clock';
import { Choice, Stepper } from '../ui';
import { AccountSection } from './account';

/** What the phone lets the app do, asked again each time the person comes back from its settings. */
export function useAllowed(): [Allowed | null, (what: keyof Allowed) => void] {
  const [a, set] = useState<Allowed | null>(null);
  useEffect(() => {
    if (!onPhone) return;
    const look = () => { if (!document.hidden) void allowed().then(set).catch(() => {}); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  return [a, (what) => void askPhone(what).then(set).catch(() => toast('ما انفتحت الإعدادات. افتحها من إعدادات الموبايل.'))];
}

const NEEDS: [keyof Allowed, string, string][] = [
  ['notify', 'الإشعارات', 'بلاها ما بيرن شي.'],
  ['exact', 'الرنة بدقيقتها', 'بلاها ممكن يتأخّر التذكير ربع ساعة.'],
  ['awake', 'ما ينام ليوفّر بطارية', 'سامسونغ وغيره بينيّموا التطبيقات، فبيسكت التذكير.'],
];

function Reminders() {
  const [a, ask] = useAllowed();
  const { settings, setSettings } = useStore();
  const [page, setPage] = useState(pageCanRing);
  const saveCalendar = () => { download(new Blob([calendar(snapshot(), Date.now())], { type: 'text/calendar;charset=utf-8' }), 'dawak.ics'); };
  return (
    <section className="plain">
      <h2>التذكير</h2>
      <div className="panel">
      {onPhone ? (
        <>
          <ul className="needs">
            {NEEDS.map(([k, name, why]) => (
              <li key={k} data-ok={a?.[k] || undefined}><div><b>{name}</b>{!a?.[k] && <small>{why}</small>}</div>{a?.[k] ? <span className="ok"><Check aria-hidden />شغّال</span> : <button type="button" className="btn soft" disabled={!a} onClick={() => ask(k)}>شغّله</button>}</li>
            ))}
          </ul>
          <div className="row"><button type="button" className="btn soft" disabled={!a?.notify} onClick={() => void testPhone(false)}><BellRing aria-hidden />جرّب التذكير</button><button type="button" className="btn quiet" disabled={!a?.notify} onClick={() => void testPhone(true)}>جرّب القوي</button></div>
        </>
      ) : (
        <>
          <p className="muted">المتصفح بيذكّرك بس والصفحة مفتوحة. تطبيق أندرويد بيرن حتى وهو مسكّر. وعلى الآيفون، ضيف المواعيد لتقويم الموبايل وهو بيرن.</p>
          <div className="row">
            {page ? <span className="ok"><Check aria-hidden />إشعارات هالصفحة شغّالة</span> : <button type="button" className="btn soft" onClick={() => void askPage().then((yes) => { setPage(yes); if (!yes) toast('المتصفح منع الإشعارات. اسمح فيها من القفل جنب العنوان.'); })}><BellRing aria-hidden />شغّل إشعارات الصفحة</button>}
            <button type="button" className="btn quiet" onClick={saveCalendar}><CalendarPlus aria-hidden />ضيفها للتقويم</button>
          </div>
        </>
      )}
      </div>
      <div className="panel lines">
      <div className="set-line"><span>إذا ما رديت، ذكّرني كل</span><Stepper label="كل كم دقيقة" value={settings.again} step={5} min={5} max={60} onChange={(again) => setSettings({ again })} say={minutes} /></div>
      <div className="set-line"><span>وعيدها</span><Stepper label="كم مرة" value={settings.times} min={0} max={6} onChange={(times) => setSettings({ times })} say={timesWord} /></div>
      <div className="set-line"><span>خبّرني قبل ما تخلص بـ</span><Stepper label="قبل كم يوم" value={settings.warn} min={1} max={30} onChange={(warn) => setSettings({ warn })} say={days} /></div>
      </div>
    </section>
  );
}

export function SettingsPage() {
  const { people, meds, settings, setSettings, replace } = useStore();
  const restore = async (file: File | undefined) => {
    if (!file) return;
    const data = readBackup(await file.text());
    if (!data) { toast('هالملف مو نسخة من «خدت دواك؟».'); return; }
    undoable('رجعت النسخة', () => replace(data));
  };
  return (
    <div className="settings">
      <header className="page-head"><h1>الإعدادات</h1></header>
      <section className="plain">
        <h2>مين بياخد أدوية؟</h2>
        <div className="panel"><ul className="persons">{people.map((p) => { const n = meds.filter((m) => m.personId === p.id).length; return <li key={p.id}><button type="button" onClick={() => openSheet({ type: 'person', id: p.id })}><b>{p.name}</b><span>{n ? medsWord(n) : 'بلا أدوية'}</span><Pencil aria-hidden /></button></li>; })}</ul>
        <button type="button" className="btn soft wide" onClick={() => openSheet({ type: 'person' })}><Plus aria-hidden />ضيف حدا من العيلة</button></div>
      </section>
      <Reminders />
      <section className="plain">
        <h2>مواعيدك المعتادة</h2>
        <div className="panel">
        <p className="muted">هي يلي بتطلعلك لما تضيف دوا. تغييرها ما بيغيّر أدويتك الموجودة.</p>
        <div className="usual">{PARTS.map((p) => <label key={p}><span>{p === 'night' ? 'قبل النوم' : PART_NAMES[p]}</span><TimeField label={p === 'night' ? 'قبل النوم' : PART_NAMES[p]} value={settings.slots[p]} onChange={(t) => setSettings({ slots: { ...settings.slots, [p]: t } })} /></label>)}</div>
        </div>
      </section>
      <section className="plain">
        <h2>الشكل</h2>
        <div className="panel lines">
        <div className="look"><span id="palette">الألوان</span>
          <ul className="samples" aria-labelledby="palette">{PALETTES.map(([id, name]) => <li key={id}><button type="button" aria-pressed={settings.palette === id} onClick={() => { knock(); setSettings({ palette: id }); }}><span className="sample" data-palette={id} aria-hidden><span><b /><b /><i /></span></span>{name}</button></li>)}</ul>
        </div>
        <div className="set-line"><span>حجم الخط</span><Choice<S['text']> label="حجم الخط" value={settings.text} options={[['normal', 'عادي'], ['large', 'كبير'], ['huge', 'أكبر']]} onChange={(text) => setSettings({ text })} /></div>
        <div className="set-line"><span>النهار والليل</span><Choice<S['theme']> label="النهار والليل" value={settings.theme} options={[['auto', 'متل الجهاز'], ['light', 'فاتح'], ['dark', 'غامق']]} onChange={(theme) => setSettings({ theme })} /></div>
        <div className="set-line"><span>الأرقام</span><Choice<S['digits']> label="الأرقام" value={settings.digits} options={[['arab', '٠١٢٣'], ['latn', '0123']]} onChange={(digits) => setSettings({ digits })} /></div>
        </div>
      </section>
      <AccountSection />
      <section className="plain">
        <h2>نسخة احتياطية</h2>
        <div className="panel row">
          <button type="button" className="btn soft" onClick={downloadBackup}><Download aria-hidden />نزّل نسخة</button>
          <label className="btn quiet file"><Upload aria-hidden />رجّع نسخة<input type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
      </section>
      <p className="muted about">«خدت دواك؟» بيذكّر وبيسجّل بس. ما بيعرف التداخلات بين الأدوية، وما بيغني عن الدكتور والصيدلي.</p>
    </div>
  );
}
