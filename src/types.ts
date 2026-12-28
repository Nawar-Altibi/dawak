export type ISO = string; // 2026-12-27
export type HM = string; // 08:00

export type FormId = 'round' | 'oval' | 'capsule' | 'softgel' | 'syrup' | 'drops' | 'injection' | 'inhaler' | 'cream' | 'sachet';
export type UnitId = 'tab' | 'cap' | 'ml' | 'spoon' | 'drop' | 'shot' | 'iu' | 'puff' | 'smear' | 'sachet';
export type Paint = 'white' | 'cream' | 'yellow' | 'orange' | 'coral' | 'red' | 'pink' | 'lilac' | 'blue' | 'sky' | 'green' | 'mint' | 'brown' | 'grey';
export type Food = 'any' | 'empty' | 'before' | 'with' | 'after';

export interface Person { id: string; name: string; order: number }

/** One moment of the day, and how much is taken then. */
export interface Slot { t: HM; n: number }

/**
 * How a medicine is taken from one day on. Changing it adds a new plan and leaves the old one, so what was missed
 * or taken last week is still judged by last week's plan.
 */
export interface Plan {
  /** The first day it holds; also its name among the medicine's plans. */
  id: ISO;
  kind: 'daily' | 'days' | 'every' | 'need' | 'off';
  slots: Slot[];
  /** kind days: 0 is Sunday. */
  days?: number[];
  /** kind every: each so many days, counted from `anchor`. */
  every?: number;
  anchor?: ISO;
  /** Times that had already gone by when the plan was written, so its first day does not open with a missed dose. */
  gone?: HM[];
  /** The last day of a course. */
  until?: ISO;
  /** kind need: how much at once, hours to leave between two, and the most in a day. */
  dose?: number;
  gap?: number;
  max?: number;
}

export interface Med {
  id: string;
  personId: string;
  name: string;
  /** What is in it: two brands with one ingredient are one medicine twice. */
  ingredient: string;
  strength: string;
  why: string;
  note: string;
  form: FormId;
  unit: UnitId;
  c1: Paint;
  c2: Paint;
  food: Food;
  plans: Plan[];
  /** What was in the box at a moment; what is left is that less what was taken since. */
  stock: { have: number; at: number } | null;
  remind: boolean;
  /** Rings like an alarm, over silent mode. */
  strong: boolean;
  order: number;
}

/** t: taken, k: skipped on purpose. `at` is when, `n` how much. */
export interface Entry { s: 't' | 'k'; at: number; n: number }
/** Keyed `med|2026-12-27|08:00`, or `med|2026-12-27|@1766840400000` for one taken as needed. */
export type Log = Record<string, Entry>;

/** In the order they are offered; their colours are in styles/palettes.css. */
export const PALETTES = [['cobalt', 'كوبالت'], ['pistachio', 'فستق'], ['mulberry', 'توت'], ['rose', 'ورد'], ['amber', 'عنبر'], ['tin', 'قصدير']] as const;
export type PaletteId = (typeof PALETTES)[number][0];

export interface Settings {
  slots: { morning: HM; noon: HM; evening: HM; night: HM };
  /** Minutes between two rings of an unanswered reminder, and how many times it rings again. */
  again: number;
  times: number;
  /** Warn when the box holds this many days or fewer. */
  warn: number;
  digits: 'arab' | 'latn';
  /* Below: this device alone, never sent to the account. */
  theme: 'auto' | 'light' | 'dark';
  palette: PaletteId;
  text: 'normal' | 'large' | 'huge';
  person: string;
}

export interface Data { people: Person[]; meds: Med[]; log: Log; settings: Settings; started: boolean }
