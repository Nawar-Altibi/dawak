import { ChartNoAxesColumn, Pill as PillIcon, SlidersHorizontal, SquareCheckBig } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ISO } from './types';
import { knock, still } from './drag';
import { Thumb } from './glide';
import { toISO } from './lib/dates';
import { barsOver, onPhone } from './native';
import { Defs } from './pill';
import { useStore } from './store';
import { useSwipe } from './swipe';
import { Toast, useMedia, useWide } from './ui';
import { dress, wash } from './wash';
import { SyncMark } from './views/account';
import { Doctor } from './views/doctor';
import { MedForm } from './views/form';
import { LogPage } from './views/log';
import { Meds } from './views/meds';
import { Pak } from './views/pak';
import { SettingsPage, useAllowed } from './views/settings';
import { Setup } from './views/setup';
import { Sheets } from './views/sheets';
import { Today } from './views/today';

type Tab = 'today' | 'meds' | 'log' | 'settings' | 'doctor';
const TABS = [['today', 'اليوم', SquareCheckBig], ['meds', 'أدويتي', PillIcon], ['log', 'السجل', ChartNoAxesColumn], ['settings', 'الإعدادات', SlidersHorizontal]] as const;
const fromHash = (): Tab => { const h = location.hash.replace(/^#\/?/, ''); return h === 'doctor' ? 'doctor' : TABS.find(([t]) => t === h)?.[0] ?? 'today'; };

function useLook() {
  const { theme, palette, text } = useStore((s) => s.settings);
  const night = useMedia('(prefers-color-scheme: dark)');
  const dark = theme === 'dark' || (theme === 'auto' && night);
  const touched = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const f = (e: PointerEvent) => { touched.current = { x: e.clientX, y: e.clientY }; };
    window.addEventListener('pointerdown', f, { passive: true });
    return () => window.removeEventListener('pointerdown', f);
  }, []);
  useEffect(() => { document.documentElement.dataset.text = text; }, [text]);
  useEffect(() => {
    const { dataset } = document.documentElement;
    const to = dark ? 'dark' : 'light';
    const wear = () => {
      dress(to, palette);
      const ground = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim();
      document.querySelector('meta[name=theme-color]')!.setAttribute('content', ground);
      barsOver(ground, ground);
    };
    if ((dataset.theme === to && dataset.palette === palette) || document.hidden || still()) { wear(); return; }
    // From under the finger, or from the middle when nobody touched anything.
    return wash(to, palette, touched.current ?? { x: innerWidth / 2, y: innerHeight / 2 }, wear);
  }, [dark, palette]);
}

export function App() {
  useLook();
  const { started, meds } = useStore(); // all of it: every figure is redrawn when the digits change
  const wide = useWide();
  const [tab, setTab] = useState<Tab>(fromHash);
  const [day, setDay] = useState<ISO>(() => toISO(new Date()));
  const [allowed, ask] = useAllowed();
  useEffect(() => {
    const f = () => setTab(fromHash());
    window.addEventListener('hashchange', f); // so the phone's back button moves between pages
    return () => window.removeEventListener('hashchange', f);
  }, []);
  // Opened again on another day: the page moves to that day, unless the person had gone looking elsewhere.
  useEffect(() => {
    let last = toISO(new Date());
    const f = () => { const now = toISO(new Date()); if (!document.hidden && now !== last) { setDay((d) => (d === last ? now : d)); last = now; } };
    document.addEventListener('visibilitychange', f);
    const t = setInterval(f, 30_000);
    return () => { document.removeEventListener('visibilitychange', f); clearInterval(t); };
  }, []);
  const page = useRef<HTMLElement>(null);
  const go = (t: Tab) => { location.hash = `/${t === 'today' ? '' : t}`; };
  useSwipe(page, { at: TABS.findIndex(([t]) => t === tab), of: TABS.length, on: !wide && started, go: (n) => { knock(); go(TABS[n][0]); } });
  useEffect(() => { page.current?.scrollTo(0, 0); if (!page.current?.dataset.swiped) window.scrollTo(0, 0); }, [tab]);
  const show = (d: ISO) => { setDay(d); if (!wide) go('today'); };

  if (!started) return <><Defs /><main className="page alone"><Setup /></main><Toast /></>;
  const at = (t: Tab) => tab === t || (t === 'log' && tab === 'doctor');
  const nav = (
    <nav className="tabs" aria-label="الصفحات">
      {TABS.map(([t, name, Icon]) => (
        <a key={t} href={t === 'today' ? '#/' : `#/${t}`} aria-current={at(t) ? 'page' : undefined}>{at(t) && <Thumb />}<Icon aria-hidden strokeWidth={1.9} /><span>{wide && t === 'today' ? 'الأسبوع' : name}</span>{t === 'settings' && <SyncMark />}</a>
      ))}
    </nav>
  );
  const bell = onPhone && allowed && !allowed.notify && meds.some((m) => m.remind) ? () => ask('notify') : undefined;
  const now = <Today day={day} onDay={setDay} bell={bell} wide={wide} />;
  const body = tab === 'meds' ? <Meds /> : tab === 'log' ? <LogPage onDay={show} /> : tab === 'settings' ? <SettingsPage /> : tab === 'doctor' ? <Doctor /> : wide ? <Pak day={day} onDay={setDay} /> : now;
  return (
    <>
      <Defs />
      {wide ? (
        <div className="desk"><aside className="rail"><p className="name">خدت دواك؟</p>{nav}</aside><section className="side" aria-label="اليوم">{now}</section><main className="page" ref={page} key={tab}>{body}</main></div>
      ) : (
        <><main className="page" ref={page} key={tab}>{body}</main>{nav}</>
      )}
      <Sheets />
      <MedForm />
      <Toast />
    </>
  );
}
