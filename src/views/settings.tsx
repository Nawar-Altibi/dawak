import { Bell, BellRing, CalendarPlus, Check, ChevronRight, Clock, Download, Moon, Pencil, Upload, User, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PALETTES, type Settings as S } from '../types';
import { PART_NAMES, PARTS } from '../lib/dates';
import { calendar } from '../lib/remind';
import { clock, days, medsWord, minutes, timesWord } from '../lib/words';
import { knock } from '../motion';
import { onPhone, type Allowed } from '../native';
import { allowed, askPage, askPhone, pageCanRing, testPhone } from '../remind';
import { goBack } from '../route';
import { download, downloadBackup, openSheet, readBackup, snapshot, toast, undoable, useStore } from '../store';
import { TimeField } from '../clock';
import { PART_CLASS } from '../strip';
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

const NEEDS: [keyof Allowed, string, string, typeof Bell][] = [
  ['notify', 'الإشعارات', 'بلاها ما بيرن شي.', Bell],
  ['exact', 'الرنة بدقيقتها', 'بلاها ممكن يتأخّر التذكير ربع ساعة.', Clock],
  ['awake', 'ما ينام ليوفّر بطارية', 'سامسونغ وغيره بينيّموا التطبيقات، فبيسكت التذكير.', Moon],
];

function Reminders() {
  const [a, ask] = useAllowed();
  const { settings, setSettings } = useStore();
  const [page, setPage] = useState(pageCanRing);
  const saveCalendar = () => { download(new Blob([calendar(snapshot(), Date.now())], { type: 'text/calendar;charset=utf-8' }), 'dawak.ics'); };
  return (
    <section>
      <h2 className="h2">التذكير</h2>
      {onPhone ? (
        <>
          <ul>
            {NEEDS.map(([k, name, why, Icon]) => (
              <li key={k} className="set"><Icon aria-hidden /><div className="f1"><span className="t">{name}</span>{!a?.[k] && <small>{why}</small>}</div>{a?.[k] ? <span className="ok ss"><Check aria-hidden />شغّال</span> : <button type="button" className="btn soft sm" disabled={!a} onClick={() => ask(k)}>شغّله</button>}</li>
            ))}
          </ul>
          <div className="row wrap"><button type="button" className="btn soft sm" disabled={!a?.notify} onClick={() => void testPhone(false)}><BellRing aria-hidden />جرّب التذكير</button><button type="button" className="btn soft sm" disabled={!a?.notify} onClick={() => void testPhone(true)}>جرّب القوي</button></div>
        </>
      ) : (
        <>
          <p className="b dim">المتصفح بيذكّرك بس والصفحة مفتوحة. تطبيق أندرويد بيرن حتى وهو مسكّر. وعلى الآيفون، ضيف المواعيد لتقويم الموبايل وهو بيرن.</p>
          <div className="row wrap">
            {page ? <span className="ok ss"><Check aria-hidden />إشعارات هالصفحة شغّالة</span> : <button type="button" className="btn soft sm" onClick={() => void askPage().then((yes) => { setPage(yes); if (!yes) toast('المتصفح منع الإشعارات. اسمح فيها من القفل جنب العنوان.'); })}><BellRing aria-hidden />شغّل إشعارات الصفحة</button>}
            <button type="button" className="btn soft sm" onClick={saveCalendar}><CalendarPlus aria-hidden />ضيفها للتقويم</button>
          </div>
        </>
      )}
      <div className="set"><span className="t f1">إذا ما رديت، ذكّرني كل</span><Stepper label="كل كم دقيقة" value={settings.again} step={5} min={5} max={60} onChange={(again) => setSettings({ again })} say={minutes} /></div>
      <div className="set"><span className="t f1">وعيدها</span><Stepper label="كم مرة" value={settings.times} min={0} max={6} onChange={(times) => setSettings({ times })} say={timesWord} /></div>
      <div className="set"><span className="t f1">خبّرني قبل ما تخلص بـ</span><Stepper label="قبل كم يوم" value={settings.warn} min={1} max={30} onChange={(warn) => setSettings({ warn })} say={days} /></div>
    </section>
  );
}

/** A palette as it will be: the four colours of its day. */
const Sample = ({ id }: { id: string }) => <span className="sample" data-palette={id} aria-hidden><i className="pm" /><i className="pn" /><i className="pe" /><i className="pl" /></span>;

export function SettingsPage({ wide }: { wide?: boolean }) {
  const { people, meds, settings, setSettings, replace } = useStore();
  const restore = async (file: File | undefined) => {
    if (!file) return;
    const data = readBackup(await file.text());
    if (!data) { toast('هالملف مو نسخة من «خدت دواك؟».'); return; }
    undoable('رجعت النسخة', () => replace(data));
  };
  return (
    <div className="settings">
      {wide ? <header className="page-head"><h1 className="h0">الإعدادات</h1></header> : <header className="page-head back"><button type="button" className="round" aria-label="رجوع" onClick={() => goBack('today')}><ChevronRight aria-hidden /></button><h1 className="h1">الإعدادات</h1></header>}
      <div className="halves">
        <div>
          <section>
            <h2 className="h2">مين بياخد أدوية؟</h2>
            <ul>{people.map((p) => { const n = meds.filter((m) => m.personId === p.id).length; return <li key={p.id}><button type="button" className="set" aria-label={`عدّل ${p.name}`} onClick={() => openSheet({ type: 'person', id: p.id })}><User aria-hidden /><span className="t f1">{p.name}</span><span className="s dim">{n ? medsWord(n) : 'بلا أدوية'}</span><Pencil aria-hidden className="small" /></button></li>; })}</ul>
            <button type="button" className="btn soft sm" onClick={() => openSheet({ type: 'person' })}><UserPlus aria-hidden />ضيف حدا من العيلة</button>
          </section>
          <Reminders />
        </div>
        <div>
          <section>
            <h2 className="h2">مواعيدك المعتادة</h2>
            <div className="usual">{PARTS.map((p) => { const name = p === 'night' ? 'قبل النوم' : PART_NAMES[p]; return <TimeField key={p} className={`hour-tile ${PART_CLASS[p]}`} label={name} value={settings.slots[p]} onChange={(t) => setSettings({ slots: { ...settings.slots, [p]: t } })}><span className="xs">{name}</span><b className="h2 num">{clock(settings.slots[p])}</b></TimeField>; })}</div>
            <p className="s dim">هي يلي بتطلعلك لما تضيف دوا. تغييرها ما بيغيّر أدويتك الموجودة.</p>
          </section>
          <section>
            <h2 className="h2">الشكل</h2>
            <ul className="samples" aria-label="الألوان">{PALETTES.map(([id, name]) => <li key={id}><button type="button" aria-pressed={settings.palette === id} onClick={() => { knock(); setSettings({ palette: id }); }}><Sample id={id} /><span className="ss">{name}</span></button></li>)}</ul>
            <div className="set"><span className="t f1">النهار والليل</span><Choice<S['theme']> label="النهار والليل" value={settings.theme} options={[['auto', 'متل الجهاز'], ['light', 'نهار'], ['dark', 'ليل']]} onChange={(theme) => setSettings({ theme })} /></div>
            <div className="set"><span className="t f1">حجم الخط</span><Choice<S['text']> label="حجم الخط" value={settings.text} options={[['normal', 'عادي'], ['large', 'كبير'], ['huge', 'أكبر']]} onChange={(text) => setSettings({ text })} /></div>
            <div className="set"><span className="t f1">الأرقام</span><Choice<S['digits']> label="الأرقام" value={settings.digits} options={[['arab', '٠١٢٣'], ['latn', '0123']]} onChange={(digits) => setSettings({ digits })} /></div>
          </section>
          <AccountSection />
          <section>
            <h2 className="h2">نسخة احتياطية</h2>
            <div className="row wrap">
              <button type="button" className="btn soft sm" onClick={downloadBackup}><Download aria-hidden />نزّل نسخة</button>
              <label className="btn soft sm file"><Upload aria-hidden />رجّع نسخة<input type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
            </div>
          </section>
        </div>
      </div>
      <p className="s dim about-app">«خدت دواك؟» بيذكّر وبيسجّل بس. ما بيعرف التداخلات بين الأدوية، وما بيغني عن الدكتور والصيدلي.</p>
    </div>
  );
}
