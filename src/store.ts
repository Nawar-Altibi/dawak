import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Data, Entry, HM, ISO, Med, Plan, Settings } from './types';
import { paletteOf } from './types';
import { toISO } from './lib/dates';
import { keyOf, leftIn } from './lib/doses';
import { clean, merge, type Shared } from './lib/sync';
import { setDigits } from './lib/words';
import { onPhone, saveOnPhone } from './native';

const KEY = 'dawak';
/** Short, because it is written once for each dose. */
export const newId = () => crypto.randomUUID().slice(0, 8);

export const emptyData = (): Data => ({
  people: [], meds: [], log: {},
  settings: { slots: { morning: '08:00', noon: '14:00', evening: '20:00', night: '23:00' }, again: 10, times: 3, warn: 7, digits: 'arab', theme: 'auto', palette: 'nahar', text: 'normal', person: '' },
  started: false,
});

/** Which account this device is linked to, and the last copy both had (as JSON).
    Kept in the same record as the data, so the two can never drift apart, even across tabs. */
interface Link { owner: string | null; base: string | null }

interface Actions {
  begin: (name: string) => void;
  /** Null takes the mark back. */
  mark: (entries: Record<string, Entry | null>) => void;
  saveMed: (med: Med) => void;
  /** A new plan from `plan.id` on; what was before that day keeps the old one. */
  setPlan: (id: string, plan: Plan) => void;
  removeMed: (id: string) => void;
  /** `have` in the box now, or null to stop counting. */
  setStock: (id: string, have: number | null) => void;
  savePerson: (name: string, id?: string) => string;
  removePerson: (id: string) => void;
  setSettings: (change: Partial<Settings>) => void;
  replace: (data: Data) => void;
  /** After a sync: notes what the account holds, and takes in what came from it (null: nothing new). */
  link: (owner: string, base: string, data: Shared | null) => void;
  /** Signing out leaves the device empty. */
  unlink: () => void;
}

const safeStorage = {
  getItem: (k: string) => localStorage.getItem(k),
  removeItem: (k: string) => localStorage.removeItem(k),
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      toast('ما انحفظ آخر تعديل، المساحة ممتلئة. نزّل نسخة احتياطية من الإعدادات.');
    }
  },
};

/** Plans in order, one for each first day. */
export const withPlan = (plans: Plan[], plan: Plan): Plan[] => [...plans.filter((p) => p.id < plan.id), plan];

export const useStore = create<Data & Link & Actions>()(
  persist(
    (set, get) => ({
      ...emptyData(),
      owner: null,
      base: null,
      begin: (name) => set((s) => {
        const me = { id: newId(), name: name.trim() || 'أنا', order: Date.now() };
        return { people: [...s.people, me], settings: { ...s.settings, person: me.id }, started: true };
      }),
      mark: (entries) => set((s) => {
        const log = { ...s.log };
        for (const [k, e] of Object.entries(entries)) if (e) log[k] = e; else delete log[k];
        return { log };
      }),
      saveMed: (med) => set((s) => ({ meds: s.meds.some((m) => m.id === med.id) ? s.meds.map((m) => (m.id === med.id ? med : m)) : [...s.meds, med] })),
      setPlan: (id, plan) => set((s) => ({ meds: s.meds.map((m) => (m.id === id ? { ...m, plans: withPlan(m.plans, plan) } : m)) })),
      removeMed: (id) => set((s) => ({ meds: s.meds.filter((m) => m.id !== id), log: Object.fromEntries(Object.entries(s.log).filter(([k]) => !k.startsWith(`${id}|`))) })),
      setStock: (id, have) => set((s) => ({ meds: s.meds.map((m) => (m.id === id ? { ...m, stock: have === null ? null : { have, at: Date.now() } } : m)) })),
      savePerson: (name, id) => {
        const person = { id: id ?? newId(), name: name.trim(), order: Date.now() };
        set((s) => ({ people: id ? s.people.map((p) => (p.id === id ? { ...p, name: person.name } : p)) : [...s.people, person] }));
        return person.id;
      },
      removePerson: (id) => {
        for (const m of get().meds.filter((x) => x.personId === id)) get().removeMed(m.id);
        set((s) => { const people = s.people.filter((p) => p.id !== id); return { people, settings: { ...s.settings, person: s.settings.person === id ? people[0]?.id ?? '' : s.settings.person } }; });
      },
      setSettings: (change) => set((s) => ({ settings: { ...s.settings, ...change } })),
      replace: (data) => set(data),
      link: (owner, base, data) => set((s) => (data ? { ...data, settings: { ...s.settings, ...data.settings }, owner, base } : { owner, base })),
      unlink: () => set((s) => ({ ...emptyData(), settings: { ...emptyData().settings, theme: s.settings.theme, palette: s.settings.palette, text: s.settings.text }, owner: null, base: null })),
    }),
    {
      name: KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      merge: (saved, now) => {
        const s = saved as Partial<Data> | undefined;
        return { ...now, ...s, settings: { ...now.settings, ...s?.settings, palette: paletteOf(s?.settings?.palette) } };
      },
    },
  ),
);

/* Digits are read outside React by the formatters, so keep them in step before any render. */
setDigits(useStore.getState().settings.digits);
useStore.subscribe((s) => setDigits(s.settings.digits));

/* A second tab must not write an old copy over a newer one. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY) void useStore.persist.rehydrate(); });
}

export const snapshot = (): Data => {
  const { people, meds, log, settings, started } = useStore.getState();
  return { people, meds, log, settings, started };
};

/** Whose medicines are on screen. */
export const usePerson = () => useStore((s) => s.people.find((p) => p.id === s.settings.person) ?? s.people[0]);

/* ---------- files ---------- */

export function download(blob: Blob, name: string) {
  if (onPhone) {
    void saveOnPhone(blob, name).then((done) => { if (done) toast('انحفظ الملف'); }, () => toast('ما قدرنا نحفظ الملف. جرّب مكان تاني.'));
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const downloadBackup = () =>
  download(new Blob([JSON.stringify({ app: KEY, version: 1, data: snapshot() })], { type: 'application/json' }), `dawak-${toISO(new Date())}.json`);

/** Checks a backup file and returns its data, or null if it is not one of ours. */
export function readBackup(text: string): Data | null {
  try {
    const file = JSON.parse(text);
    const data = file?.app === KEY ? parseData(file.data) : null;
    return data && { ...data, started: true };
  } catch {
    return null;
  }
}

/** Data from outside (a file, the account), checked and with any missing setting filled in. */
export function parseData(x: unknown): Data | null {
  try {
    const d = x as Data;
    const day = (s: unknown): s is ISO => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
    const time = (s: unknown): s is HM => typeof s === 'string' && /^\d\d:\d\d$/.test(s);
    if (![d.people, d.meds].every(Array.isArray) || !d.log || typeof d.log !== 'object') return null;
    if (!d.people.every((p) => typeof p.id === 'string' && typeof p.name === 'string')) return null;
    if (!d.meds.every((m) => typeof m.id === 'string' && typeof m.name === 'string' && d.people.some((p) => p.id === m.personId)
      && Array.isArray(m.plans) && m.plans.length > 0 && m.plans.every((p) => day(p.id) && Array.isArray(p.slots) && p.slots.every((s) => time(s.t) && s.n > 0)))) return null;
    if (!Object.values(d.log).every((e) => (e.s === 't' || e.s === 'k') && typeof e.at === 'number' && typeof e.n === 'number')) return null;
    const base = emptyData();
    return { ...base, ...d, settings: { ...base.settings, ...d.settings, palette: paletteOf(d.settings?.palette), slots: { ...base.settings.slots, ...d.settings?.slots } } };
  } catch {
    return null;
  }
}

/* ---------- what is open on screen ---------- */

export type SheetState =
  | { type: 'dose'; key: string; day: ISO; t: HM; med: string }
  | { type: 'late' | 'early'; doses: Take[] }
  | { type: 'need'; med: string }
  | { type: 'stock'; med: string }
  | { type: 'stop'; med: string }
  | { type: 'person'; id?: string };
interface Ui {
  /** `n` tells one opening from the next. */
  sheet: (SheetState & { n: number }) | null;
  /** The medicine as it stands in the form, for the strip beside it. It is not saved yet. */
  draft: Med | null;
  toast: { id: number; text: string; undo?: () => void } | null;
  /** Doses pressed together, in order, so they pop one after the other. */
  burst: string[];
  burstAt: number;
}
export const useUi = create<Ui>()(() => ({ sheet: null, draft: null, toast: null, burst: [], burstAt: 0 }));
let opened = 0;
export const openSheet = (sheet: SheetState | null) => useUi.setState({ sheet: sheet && { ...sheet, n: ++opened } });

export function toast(text: string, undo?: () => void) {
  useUi.setState({ toast: { id: Date.now(), text, undo } });
}
/** Runs a change and offers to take it back. */
export function undoable(text: string, change: () => void) {
  const before = clean(snapshot());
  change();
  const after = clean(snapshot());
  // Takes back this change alone: whatever was done since, here or on another device, stays.
  toast(text, () => useStore.getState().replace(merge(after, before, clean(snapshot()))));
}

/* ---------- taking ---------- */

export interface Take { med: string; day: ISO; t: HM; n: number; at?: number }
export function take(doses: Take[], text: string) {
  const now = Date.now();
  useUi.setState({ burst: doses.map((d) => keyOf(d.med, d.day, d.t)), burstAt: now });
  undoable(text, () => useStore.getState().mark(Object.fromEntries(doses.map((d) => [keyOf(d.med, d.day, d.t), { s: 't', at: d.at ?? now, n: d.n }]))));
}
export function skip(doses: Take[], text: string) {
  undoable(text, () => useStore.getState().mark(Object.fromEntries(doses.map((d) => [keyOf(d.med, d.day, d.t), { s: 'k', at: Date.now(), n: d.n }]))));
}
export function takeNeeded(m: Med, n: number) {
  const now = Date.now();
  undoable('انكتبت', () => useStore.getState().mark({ [`${m.id}|${toISO(new Date(now))}|@${now}`]: { s: 't', at: now, n } }));
}
export function refill(m: Med, add: number) {
  useStore.getState().setStock(m.id, +((leftIn(m, useStore.getState().log) ?? 0) + add).toFixed(2));
}
