import { useEffect, useState } from 'react';

/* The page is in the address after the #, so the phone's back button goes back through the pages by itself. */

export type Page = 'today' | 'day' | 'meds' | 'med' | 'log' | 'doctor' | 'settings' | 'add' | 'edit' | 'who' | 'allow';
export interface Route { page: Page; /** the day, the medicine, or the step of a new one */ arg: string }
const PAGES: Page[] = ['today', 'day', 'meds', 'med', 'log', 'doctor', 'settings', 'add', 'edit', 'who', 'allow'];

export function readHash(hash = location.hash): Route {
  const [page, arg = ''] = hash.replace(/^#\/?/, '').split('/');
  if (page === 'day' && !/^\d{4}-\d\d-\d\d$/.test(arg)) return { page: 'today', arg: '' };
  return PAGES.includes(page as Page) ? { page: page as Page, arg } : { page: 'today', arg: '' };
}
export const hashOf = (page: Page, arg = '') => `#/${page === 'today' ? '' : page}${arg && `/${arg}`}`;
export const go = (page: Page, arg = '') => { location.hash = hashOf(page, arg); };
/** The pages gone through since the app opened. */
const trail: string[] = typeof location === 'undefined' ? [] : [location.hash || '#/'];

/** In place of the page that is open, so «back» does not come through it again. */
export const swap = (page: Page, arg = '') => { trail[trail.length - 1] = hashOf(page, arg); location.replace(hashOf(page, arg)); };

export type Way = 'on' | 'back' | 'over';
let last: Way = 'on';
/** How the page that is open was come to. */
export const lastWay = () => last;
function walked(): Way {
  const now = location.hash || '#/';
  if (trail.at(-2) === now) { trail.pop(); return (last = 'back'); }
  if (trail.at(-1) !== now) trail.push(now);
  return (last = 'on');
}
/** Back to the page this one was opened from, or to `home` when it was the first. */
export const goBack = (home: Page) => { if (trail.length > 1) history.back(); else swap(home); };
/** Leaves the steps of a new medicine behind, all at once, for `page`. */
export async function leave(steps: number, page: Page, arg = '') {
  const back = Math.min(steps, trail.length - 1);
  if (back) {
    trail.length -= back;
    await new Promise((done) => { window.addEventListener('popstate', done, { once: true }); history.go(-back); });
  }
  if ((location.hash || '#/') !== hashOf(page, arg)) swap(page, arg);
}

export const openForm = (id?: string) => go(id ? 'edit' : 'add', id ?? '');
export const goMed = (id: string) => go('med', id);

export function useRoute(before: (way: Way, to: Route) => void): Route {
  const [route, set] = useState(readHash);
  useEffect(() => {
    const f = () => { const way = walked(); const to = readHash(); before(way, to); set(to); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, [before]);
  return route;
}
