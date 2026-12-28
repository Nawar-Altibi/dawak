import type { Data } from '../types';
import { fold } from './doses';

/* Joining two copies of the medicines and the log, field by field, against the last copy both had seen.
   Whatever only one side changed is kept. Nothing here knows about Firebase or the screen. */

type J = unknown;
type Obj = Record<string, J>;
type RowOf = Obj & { id: string };

/** What the account keeps: all but what belongs to one device (its look, its letters, whose medicines it opens on). */
export type Shared = Omit<Data, 'settings'> & { settings: Partial<Data['settings']> };

/** Drops undefined fields, so "not there" is always the same thing. */
export const clean = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export function shared(d: Data | Shared): Shared {
  const { theme: _theme, palette: _palette, text: _text, person: _person, ...settings } = d.settings;
  return clean({ ...d, settings });
}

const isObj = (x: J): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

/** Deep equality for plain JSON; the order of keys does not matter. */
export function eq(a: J, b: J): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = Object.keys(a);
  return x.length === Object.keys(b).length && x.every((k) => k in b && eq((a as Obj)[k], (b as Obj)[k]));
}

const ROWS = new Set(['people', 'meds', 'plans']);

function join(base: J, mine: J, theirs: J, lead: 'mine' | 'theirs', path: string[]): J {
  if (eq(mine, theirs) || eq(mine, base)) return theirs;
  if (eq(theirs, base)) return mine;
  // Both sides changed it.
  const key = path.at(-1) ?? '';
  if (ROWS.has(key)) return joinRows(base, mine, theirs, lead, path);
  // Deleted here, edited there: the edit stays.
  if (mine === undefined && isObj(theirs)) return theirs;
  if (theirs === undefined && isObj(mine)) return mine;
  if (isObj(mine) && isObj(theirs)) {
    // Skipped on one phone, taken on the other: it was taken, and nobody may be told to take it again.
    if ('s' in mine && 's' in theirs && mine.s !== theirs.s) return mine.s === 't' ? mine : theirs;
    const out: Obj = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = join(isObj(base) ? base[k] : undefined, mine[k], theirs[k], lead, [...path, k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return lead === 'mine' ? mine : theirs;
}

function joinRows(base: J, mine: J, theirs: J, lead: 'mine' | 'theirs', path: string[]): RowOf[] {
  const [b, m, t] = [base, mine, theirs].map((x) => new Map(((x as RowOf[] | undefined) ?? []).map((r) => [r.id, r])));
  // Their order, with rows only we have put back after the row they followed here.
  const ids = [...t.keys()];
  let before: string | null = null;
  for (const id of m.keys()) {
    if (!t.has(id)) ids.splice(before === null ? 0 : ids.indexOf(before) + 1, 0, id);
    before = id;
  }
  return ids.map((id) => join(b.get(id), m.get(id), t.get(id), lead, [...path, id])).filter((r) => r !== undefined) as RowOf[];
}

/** `base` is the last copy both sides had. If both changed the same field, ours wins. */
export const merge = <T extends Shared>(base: T, mine: T, theirs: T): T => join(base, mine, theirs, 'mine', []) as T;

/** First time this device meets the account: everything from both, and the account leads.
    A person or a medicine typed on both under one name is one, and what was logged here follows it. */
export function adopt(untouched: Shared, mine: Shared, theirs: Shared): Shared {
  const who = new Map<string, string>();
  for (const p of mine.people) {
    const t = theirs.people.find((x) => fold(x.name) === fold(p.name));
    if (t) who.set(p.id, t.id);
  }
  const person = (id: string) => who.get(id) ?? id;
  const what = new Map<string, string>();
  for (const m of mine.meds) {
    const t = theirs.meds.find((x) => x.id !== m.id && x.personId === person(m.personId) && fold(x.name) === fold(m.name));
    if (t) what.set(m.id, t.id);
  }
  const ours: Shared = {
    ...mine,
    people: mine.people.filter((p) => !who.has(p.id) || who.get(p.id) === p.id),
    meds: mine.meds.filter((m) => !what.has(m.id)).map((m) => ({ ...m, personId: person(m.personId) })),
    log: Object.fromEntries(Object.entries(mine.log).map(([k, e]) => { const at = k.indexOf('|'); return [(what.get(k.slice(0, at)) ?? k.slice(0, at)) + k.slice(at), e]; })),
  };
  return join(untouched, ours, theirs, 'theirs', []) as Shared;
}

/* The account holds one compressed copy. */
const through = async (part: BlobPart, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([part]).stream().pipeThrough(t)).arrayBuffer());
export const pack = (d: unknown) => through(JSON.stringify(d), new CompressionStream('gzip'));
export const unpack = async (bytes: Uint8Array): Promise<unknown> =>
  JSON.parse(new TextDecoder().decode(await through(bytes as Uint8Array<ArrayBuffer>, new DecompressionStream('gzip'))));
