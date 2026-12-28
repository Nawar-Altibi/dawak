import type { Entry, HM, ISO, Log, Med, Plan } from '../types';
import { addDays, daysBetween, moment, partOf, toISO, weekday, type Part } from './dates';

/* What is due, what was taken, and what is left. No screen, no storage. */

export const planOn = (m: Med, day: ISO): Plan | null => m.plans.reduce<Plan | null>((best, p) => (p.id <= day && (!best || p.id > best.id) ? p : best), null);

export function isOn(p: Plan | null, day: ISO): boolean {
  if (!p || p.kind === 'off' || p.kind === 'need' || (p.until && day > p.until)) return false;
  if (p.kind === 'days') return !!p.days?.includes(weekday(day));
  if (p.kind === 'every') return daysBetween(p.anchor ?? p.id, day) % Math.max(1, p.every ?? 1) === 0;
  return true;
}

export interface Dose { key: string; med: Med; day: ISO; t: HM; n: number; at: number; entry?: Entry }
export const keyOf = (med: string, day: ISO, t: HM) => `${med}|${day}|${t}`;

/** What a medicine asks for on a day, and what was logged that day at a time the plan no longer has. */
export function dosesOf(m: Med, day: ISO, log: Log, byDay?: Map<string, string[]>): Dose[] {
  const p = planOn(m, day);
  const out: Dose[] = isOn(p, day) ? p!.slots.filter((s) => day !== p!.id || !p!.gone?.includes(s.t) || log[keyOf(m.id, day, s.t)]).map((s) => {
    const key = keyOf(m.id, day, s.t);
    return { key, med: m, day, t: s.t, n: log[key]?.n ?? s.n, at: moment(day, s.t), entry: log[key] };
  }) : [];
  const prefix = `${m.id}|${day}|`;
  for (const key of byDay ? byDay.get(prefix) ?? [] : Object.keys(log).filter((k) => k.startsWith(prefix))) {
    const t = key.slice(prefix.length);
    if (t[0] !== '@' && !out.some((d) => d.t === t)) out.push({ key, med: m, day, t, n: log[key].n, at: moment(day, t), entry: log[key] });
  }
  return out;
}

/** The log's keys by medicine and day, so a month is not a search through years. */
export function index(log: Log): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const key of Object.keys(log)) {
    const k = key.slice(0, key.lastIndexOf('|') + 1);
    const list = map.get(k);
    if (list) list.push(key); else map.set(k, [key]);
  }
  return map;
}

export type State = 'taken' | 'skipped' | 'later' | 'now' | 'late' | 'missed';
export const EARLY = 30 * 60_000;
export const LATE = 60 * 60_000;

/** The same medicine's next moment on the same day. */
function following(d: Dose): number {
  const p = planOn(d.med, d.day);
  const next = p?.slots.map((s) => s.t).filter((t) => t > d.t).sort()[0];
  return next ? moment(d.day, next) : Infinity;
}

/** A dose stays open until its next one is due, or until four in the morning. */
export function stateOf(d: Dose, now: number): State {
  if (d.entry) return d.entry.s === 't' ? 'taken' : 'skipped';
  if (now < d.at - EARLY) return 'later';
  if (now <= d.at + LATE) return 'now';
  return now < Math.min(following(d), moment(addDays(d.day, 1), '04:00')) ? 'late' : 'missed';
}

/** When this medicine is due again after a dose, looked for over two weeks. */
export function nextAfter(d: Dose, log: Log): Dose | null {
  for (let i = 0; i <= 14; i++) {
    const found = dosesOf(d.med, addDays(d.day, i), log).filter((x) => x.at > d.at && !x.entry).sort((a, b) => a.at - b.at)[0];
    if (found) return found;
  }
  return null;
}

/** The plan's times that are over by now and were not in the plan before it. */
export const goneBy = (slots: Plan['slots'], before: Plan | null | undefined, now: number): HM[] =>
  slots.map((s) => s.t).filter((t) => moment(toISO(new Date(now)), t) + LATE < now && !before?.slots.some((s) => s.t === t));

export interface Group { t: HM; part: Part; at: number; doses: Dose[] }
export function dayOf(meds: Med[], day: ISO, log: Log, byDay?: Map<string, string[]>): Group[] {
  const groups = new Map<HM, Dose[]>();
  for (const m of meds) for (const d of dosesOf(m, day, log, byDay)) groups.set(d.t, [...(groups.get(d.t) ?? []), d]);
  return [...groups].sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, doses]) => ({ t, part: partOf(t), at: moment(day, t), doses: doses.sort((a, b) => a.med.order - b.med.order) }));
}

/* ---------- taken as needed ---------- */

export interface Need { today: { key: string; entry: Entry }[]; last: number | null; /** null: now is fine */ from: number | null; full: boolean }
/** Whether one more is within what the person wrote from the leaflet. The day here is the last 24 hours. */
export function needOf(m: Med, day: ISO, log: Log, now: number): Need {
  const p = planOn(m, day);
  const taken = [addDays(day, -1), day].flatMap((d) => Object.keys(log).filter((k) => k.startsWith(`${m.id}|${d}|`))).map((key) => ({ key, entry: log[key] })).filter((x) => x.entry.s === 't').sort((a, b) => a.entry.at - b.entry.at);
  const last = taken.at(-1)?.entry.at ?? null;
  const within = taken.filter((x) => x.entry.at > now - 86_400_000);
  const dose = p?.dose ?? 1;
  let from = last && p?.gap ? last + p.gap * 3_600_000 : 0;
  let full = false;
  if (p?.max) {
    // Drop the oldest until one more fits; it is allowed again when the last one dropped is a day old.
    let sum = within.reduce((s, x) => s + x.entry.n, 0);
    for (const x of within) {
      if (sum + dose <= p.max) break;
      sum -= x.entry.n;
      full = true;
      from = Math.max(from, x.entry.at + 86_400_000);
    }
  }
  return { today: taken.filter((x) => x.key.startsWith(`${m.id}|${day}|`)), last, from: from > now ? from : null, full };
}

/* ---------- the box ---------- */

export function leftIn(m: Med, log: Log): number | null {
  if (!m.stock) return null;
  let left = m.stock.have;
  const prefix = `${m.id}|`;
  for (const k in log) if (k.startsWith(prefix) && log[k].s === 't' && log[k].at >= m.stock.at) left -= log[k].n;
  return Math.max(0, +left.toFixed(2));
}

/** The first day the box cannot cover. Null when it outlasts the course or the next year, or is not counted. */
export function runsOut(m: Med, log: Log, now: number): ISO | null {
  let left = leftIn(m, log);
  const today = toISO(new Date(now));
  if (left === null) return null;
  for (let i = 0; i < 370; i++) {
    const day = addDays(today, i);
    for (const d of dosesOf(m, day, i ? {} : log)) {
      if (d.entry || (i === 0 && stateOf(d, now) === 'missed')) continue;
      left -= d.n;
      if (left < 0) return day;
    }
  }
  return null;
}

/* ---------- how it went ---------- */

export interface Tally { due: number; taken: number; skipped: number; missed: number; /** of those taken, how many within the hour */ onTime: number }
export const zero = (): Tally => ({ due: 0, taken: 0, skipped: 0, missed: 0, onTime: 0 });
export function add(t: Tally, d: Dose, now: number): Tally {
  const s = stateOf(d, now);
  if (s === 'later' || s === 'now' || s === 'late') return t; // still open: not judged yet
  t.due++;
  t[s]++;
  if (s === 'taken' && Math.abs(d.entry!.at - d.at) <= LATE) t.onTime++;
  return t;
}
export function tally(meds: Med[], from: ISO, to: ISO, log: Log, now: number, byDay = index(log)): Tally {
  const t = zero();
  for (let day = from; day <= to; day = addDays(day, 1)) for (const m of meds) for (const d of dosesOf(m, day, log, byDay)) add(t, d, now);
  return t;
}

/** The part of the day that is forgotten most, once it is a habit and not a bad day. */
export function weakest(meds: Med[], from: ISO, to: ISO, log: Log, now: number): { part: Part; missed: number; due: number } | null {
  const by = new Map<Part, Tally>();
  const byDay = index(log);
  for (let day = from; day <= to; day = addDays(day, 1)) for (const m of meds) for (const d of dosesOf(m, day, log, byDay)) {
    const p = partOf(d.t);
    by.set(p, add(by.get(p) ?? zero(), d, now));
  }
  const worst = [...by].map(([part, t]) => ({ part, missed: t.missed, due: t.due })).sort((a, b) => b.missed / (b.due || 1) - a.missed / (a.due || 1))[0];
  return worst && worst.missed >= 3 && worst.missed / worst.due >= 0.15 ? worst : null;
}

/* ---------- the same thing twice ---------- */

export const fold = (s: string) => s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}+]+/gu, ' ').trim();
const parts = (s: string) => fold(s).split(/\s*\+\s*/).filter(Boolean);
export const running = (m: Med, day: ISO) => { const p = planOn(m, day) ?? m.plans[0]; return !!p && p.kind !== 'off' && !(p.until && p.until < day); };
/** Another medicine this person takes now that holds one of the same ingredients. */
export function twin(m: Pick<Med, 'id' | 'personId' | 'ingredient'>, meds: Med[], day: ISO): Med | null {
  const mine = parts(m.ingredient);
  return meds.find((x) => x.id !== m.id && x.personId === m.personId && running(x, day) && parts(x.ingredient).some((i) => mine.includes(i))) ?? null;
}
