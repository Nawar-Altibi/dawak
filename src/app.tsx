import { CalendarCheck, CalendarDays, Moon, Pill as PillIcon, Settings, Sun } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ISO } from './types';
import { toISO } from './lib/dates';
import { knock, OUT, SLIDE, still } from './motion';
import { barsOver, onPhone } from './native';
import { go, goBack, hashOf, swap, useRoute, type Page, type Route, type Way } from './route';
import { useStore } from './store';
import { useSwipe } from './swipe';
import { Thumb } from './thumb';
import { Toast, useMedia, useWide } from './ui';
import { dress, wash } from './wash';
import { SyncMark } from './views/account';
import { Doctor } from './views/doctor';
import { MedForm } from './views/form';
import { LogPage } from './views/log';
import { MedPage, Meds } from './views/meds';
import { Pak } from './views/pak';
import { SettingsPage, useAllowed } from './views/settings';
import { Setup } from './views/setup';
import { Sheets } from './views/sheets';
import { Today } from './views/today';

const TABS = [['today', 'اليوم', CalendarCheck], ['meds', 'أدويتي', PillIcon], ['log', 'السجل', CalendarDays]] as const;
/** Which tab a page belongs to. */
const HOME: Record<Page, (typeof TABS)[number][0] | null> = { today: 'today', day: 'today', meds: 'meds', med: 'meds', add: 'meds', edit: 'meds', log: 'log', doctor: 'log', settings: null, who: 'today', allow: 'today' };
const isTab = (p: Page) => TABS.some(([t]) => t === p);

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
  return dark;
}

/** The page that leaves goes under the one that comes, or off over the one it covered. */
function useTurn(page: React.RefObject<HTMLElement | null>, wide: boolean) {
  const scrolls = useRef(new Map<string, number>());
  const from = useRef<{ way: Way; flat: boolean; old?: HTMLElement } | null>(null);
  const shown = useRef(location.hash);
  const before = useCallback((way: Way, to: Route) => {
    const el = page.current;
    scrolls.current.set(shown.current, wide ? el?.scrollTop ?? 0 : scrollY);
    const was = HOME_OF(shown.current);
    shown.current = location.hash;
    const flat = wide || (isTab(to.page) && isTab(was)) || (to.page === 'day' && was === 'day');
    if (!el || still() || el.dataset.swiped === '') { from.current = { way, flat: true }; return; }
    if (flat) { from.current = { way, flat }; return; }
    const old = el.cloneNode(true) as HTMLElement;
    old.ariaHidden = 'true';
    old.inert = true;
    old.classList.add('leaving');
    old.style.top = `${-scrollY}px`;
    from.current = { way, flat, old };
  }, [page, wide]);
  const arrive = (key: string) => {
    // Runs once for each page, after it is drawn and before it is seen.
    useLayoutEffect(() => {
      const f = from.current;
      from.current = null;
      const el = page.current;
      const top = f?.way === 'back' ? scrolls.current.get(location.hash) ?? 0 : 0;
      if (!el || !f) return;
      if (wide) el.scrollTo(0, top); else scrollTo(0, top);
      if (still() || el.dataset.swiped === '') return;
      if (f.flat) { el.animate({ opacity: [0, 1] }, { duration: 160, easing: 'ease-out' }); return; }
      const stage = document.createElement('div');
      stage.className = 'leaving-stage';
      stage.append(f.old!);
      document.body.append(stage);
      const gone = f.way === 'back'
        ? stage.animate({ transform: ['none', 'translateX(-100%)'] }, { duration: 260, easing: SLIDE, fill: 'forwards' })
        : stage.animate({ transform: ['none', 'translateX(18%)'], opacity: [1, 0] }, { duration: 240, easing: OUT, fill: 'forwards' });
      stage.dataset.way = f.way;
      el.animate(f.way === 'back' ? { transform: ['translateX(18%)', 'none'], opacity: [0.4, 1] } : { transform: ['translateX(-36%)', 'none'], opacity: [0, 1] }, { duration: 280, easing: SLIDE });
      const end = () => stage.remove();
      gone.finished.then(end, end);
      setTimeout(end, 600);
    }, [key]);
  };
  return { before, arrive };
}
const HOME_OF = (hash: string): Page => (hash.replace(/^#\/?/, '').split('/')[0] || 'today') as Page;

export function App() {
  const dark = useLook();
  const { started, meds, setSettings } = useStore(); // all of it: every figure is redrawn when the digits change
  const wide = useWide();
  const page = useRef<HTMLElement>(null);
  const turn = useTurn(page, wide);
  const route = useRoute(turn.before);
  const [day, setDay] = useState<ISO>(() => (route.page === 'day' ? route.arg : toISO(new Date())));
  const [allowed, ask] = useAllowed();
  // On the phone another day is a page of its own; on a laptop it only changes the strip.
  useEffect(() => { if (route.page === 'day') setDay(route.arg); else if (route.page === 'today' && !wide) setDay(toISO(new Date())); }, [route, wide]);
  // Opened again on another day: the page moves to that day, unless the person had gone looking elsewhere.
  useEffect(() => {
    let last = toISO(new Date());
    const f = () => { const now = toISO(new Date()); if (!document.hidden && now !== last) { const was = last; setDay((d) => (d === was ? now : d)); last = now; } };
    document.addEventListener('visibilitychange', f);
    const t = setInterval(f, 30_000);
    return () => { document.removeEventListener('visibilitychange', f); clearInterval(t); };
  }, []);
  const med = route.page === 'med' || route.page === 'edit' ? meds.find((m) => m.id === route.arg) : undefined;
  const at: Page = (route.page === 'med' || route.page === 'edit') && !med ? 'meds' : route.page;
  // The steps of a new medicine, and a laptop's list with its medicine, stay one page.
  const key = at === 'add' ? 'add' : at === 'med' ? (wide ? 'meds' : `med${route.arg}`) : at === 'day' ? 'today' : at;
  turn.arrive(at === 'add' || at === 'day' ? `${key}${route.arg}` : key);
  useSwipe(page, { at: TABS.findIndex(([t]) => t === at), of: TABS.length, on: !wide && started, go: (n) => { knock(); go(TABS[n][0]); } });
  // Escape leaves the form on a laptop, as it leaves a sheet.
  useEffect(() => {
    if (!wide || (at !== 'add' && at !== 'edit')) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) goBack('meds'); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [wide, at]);

  if (!started) return <><main className="page alone" ref={page} key={key}><Setup page={at} allowed={allowed} ask={ask} /></main><Toast /></>;
  const pick = (d: ISO) => {
    if (wide) { setDay(d); return; }
    const today = d === toISO(new Date());
    if (route.page === 'day') swap(today ? 'today' : 'day', today ? '' : d); else if (today) go('today'); else go('day', d);
  };
  const nav = (
    <nav className={wide ? 'top-tabs' : 'dock'} aria-label="الصفحات">
      {TABS.map(([t, name, Icon]) => (
        <a key={t} href={hashOf(t)} className={wide ? 'bb' : 'ss'} aria-current={HOME[at] === t ? 'page' : undefined}>{HOME[at] === t && <Thumb />}<Icon aria-hidden /><span>{wide && t === 'today' ? 'الأسبوع' : name}</span></a>
      ))}
    </nav>
  );
  const bell = onPhone && allowed && !allowed.notify && meds.some((m) => m.remind) ? () => ask('notify') : undefined;
  const now = <Today day={day} onDay={pick} onBack={() => goBack('today')} bell={bell} wide={wide} />;
  const body = at === 'meds' || at === 'med' ? (med && !wide ? <MedPage m={med} /> : <Meds chosen={route.arg} wide={wide} />)
    : at === 'add' || at === 'edit' ? <MedForm key={med?.id ?? 'new'} id={med?.id} at={Number(route.arg) || 0} wide={wide} />
    : at === 'log' ? <LogPage day={day} onDay={pick} /> : at === 'doctor' ? <Doctor /> : at === 'settings' ? <SettingsPage wide={wide} />
    : wide ? <Pak day={day} onDay={setDay} /> : now;
  return (
    <>
      {wide ? (
        <div className="desk">
          <section className="side" aria-label="اليوم">{now}</section>
          <div className="beside">
            <header className="desk-top">{nav}
              <div className="row"><button type="button" className="round clear" aria-label={dark ? 'نهار' : 'ليل'} onClick={() => setSettings({ theme: dark ? 'light' : 'dark' })}>{dark ? <Sun aria-hidden /> : <Moon aria-hidden />}</button><a className="round" href="#/settings" aria-label="الإعدادات" aria-current={at === 'settings' ? 'page' : undefined}><Settings aria-hidden /><SyncMark /></a></div>
            </header>
            <main className="page" ref={page} key={key} data-page={at}>{body}</main>
          </div>
        </div>
      ) : <><main className="page" ref={page} key={key} data-page={at}>{body}</main>{isTab(at) && nav}</>}
      <Sheets />
      <Toast />
    </>
  );
}
