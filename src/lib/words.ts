import type { Food, FormId, HM, ISO, Med, Plan, UnitId } from '../types';
import { DAYS, MONTHS, PART_NAMES, partOf, weekday } from './dates';

let arab = true;
export const setDigits = (d: 'arab' | 'latn') => { arab = d === 'arab'; };
const local = (s: string) => (arab ? s.replace(/\d/g, (c) => '٠١٢٣٤٥٦٧٨٩'[+c]).replace('.', '٫') : s);
/** A number in the digits the person chose. */
export const num = (n: number, places = 2) => local(String(+n.toFixed(places)));

/** Takes Arabic and Latin digits; null when it is not a number. */
export function readNumber(text: string): number | null {
  const t = text.trim().replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[٫,،]/g, '.');
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

export const clock = (hm: HM) => {
  const [h, m] = hm.split(':').map(Number);
  return local(`${h % 12 || 12}:${String(m).padStart(2, '0')}`);
};
/** «٨:٠٠ الصبح» */
export const clockLong = (hm: HM) => `${clock(hm)} ${PART_NAMES[partOf(hm)]}`;
export const dayName = (iso: ISO) => DAYS[weekday(iso)];
export const dayMonth = (iso: ISO) => `${num(+iso.slice(8))} ${MONTHS[+iso.slice(5, 7) - 1]}`;
export const fullDay = (iso: ISO) => `${dayName(iso)} ${dayMonth(iso)}`;

interface Noun { one: string; two: string; few: string; many: string }
/** One, two, three to ten, then eleven and up: each has its own form. */
export function count(n: number, w: Noun): string {
  if (n === 1) return w.one;
  if (n === 2) return w.two;
  const tail = n % 100;
  return `${num(n)} ${Number.isInteger(n) && tail >= 3 && tail <= 10 ? w.few : w.many}`;
}
const DAY: Noun = { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يوم' };
const HOUR: Noun = { one: 'ساعة', two: 'ساعتين', few: 'ساعات', many: 'ساعة' };
const MINUTE: Noun = { one: 'دقيقة', two: 'دقيقتين', few: 'دقايق', many: 'دقيقة' };
const DOSE: Noun = { one: 'جرعة وحدة', two: 'جرعتين', few: 'جرعات', many: 'جرعة' };
const MED: Noun = { one: 'دوا واحد', two: 'دوايين', few: 'أدوية', many: 'دوا' };
const TIME: Noun = { one: 'مرة وحدة', two: 'مرتين', few: 'مرات', many: 'مرة' };
export const timesWord = (n: number) => (n === 0 ? 'ولا مرة' : count(n, TIME));
export const days = (n: number) => count(n, DAY);
export const hours = (n: number) => count(n, HOUR);
export const minutes = (n: number) => count(n, MINUTE);
export const dosesWord = (n: number) => count(n, DOSE);
export const medsWord = (n: number) => count(n, MED);

/** «ساعة ونص», «٣ ساعات وربع», «٢٠ دقيقة»: near enough to say aloud. */
export function span(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return minutes(min);
  const quarters = Math.round(min / 15);
  const h = Math.floor(quarters / 4);
  if (h >= 24) return days(Math.round(h / 24));
  return hours(h) + ['', ' وربع', ' ونص', ` و${num(45)} دقيقة`][quarters % 4];
}

export const UNITS: Record<UnitId, Noun & { half?: string; quarter?: string; step: number; start: number; label: string }> = {
  tab: { one: 'حبة وحدة', two: 'حبتين', few: 'حبّات', many: 'حبة', half: 'نص حبة', quarter: 'ربع حبة', step: 0.5, start: 1, label: 'حبة' },
  cap: { one: 'كبسولة وحدة', two: 'كبسولتين', few: 'كبسولات', many: 'كبسولة', step: 1, start: 1, label: 'كبسولة' },
  ml: { one: '١ مل', two: '٢ مل', few: 'مل', many: 'مل', step: 2.5, start: 5, label: 'مل' },
  spoon: { one: 'ملعقة وحدة', two: 'ملعقتين', few: 'ملاعق', many: 'ملعقة', half: 'نص ملعقة', step: 0.5, start: 1, label: 'ملعقة' },
  drop: { one: 'نقطة وحدة', two: 'نقطتين', few: 'نقط', many: 'نقطة', step: 1, start: 2, label: 'نقطة' },
  shot: { one: 'إبرة وحدة', two: 'إبرتين', few: 'إبر', many: 'إبرة', step: 1, start: 1, label: 'إبرة' },
  iu: { one: 'وحدة', two: 'وحدتين', few: 'وحدات', many: 'وحدة', step: 1, start: 10, label: 'وحدة أنسولين' },
  puff: { one: 'بخّة وحدة', two: 'بخّتين', few: 'بخّات', many: 'بخّة', step: 1, start: 2, label: 'بخّة' },
  smear: { one: 'دهنة وحدة', two: 'دهنتين', few: 'دهنات', many: 'دهنة', step: 1, start: 1, label: 'دهنة' },
  sachet: { one: 'ظرف واحد', two: 'ظرفين', few: 'ظروف', many: 'ظرف', half: 'نص ظرف', step: 1, start: 1, label: 'ظرف' },
};

/** «نص حبة», «حبة ونص», «٣ حبّات», «٥ مل» */
export function amount(n: number, unit: UnitId): string {
  const u = UNITS[unit] ?? UNITS.tab;
  if (unit === 'ml') return `${num(n)} مل`;
  if (n === 0.5 && u.half) return u.half;
  if (n === 0.25 && u.quarter) return u.quarter;
  if (u.half && n % 1 === 0.5) return n === 1.5 ? `${u.many} ونص` : `${count(n - 0.5, u)} ونص`;
  return count(n, u);
}

export const FORMS: Record<FormId, { name: string; units: UnitId[]; two?: boolean }> = {
  round: { name: 'حبة مدوّرة', units: ['tab'] },
  oval: { name: 'حبة طويلة', units: ['tab'] },
  capsule: { name: 'كبسولة', units: ['cap'], two: true },
  softgel: { name: 'كبسولة جيل', units: ['cap'] },
  syrup: { name: 'شراب', units: ['ml', 'spoon'] },
  drops: { name: 'قطرة', units: ['drop'] },
  injection: { name: 'إبرة', units: ['shot', 'iu'] },
  inhaler: { name: 'بخّاخ', units: ['puff'] },
  cream: { name: 'كريم', units: ['smear'] },
  sachet: { name: 'ظرف بودرة', units: ['sachet'] },
};

/** The first person is «أنا» until named, and nobody says «أدوية أنا». */
export const toWhom = (name = '') => (name === 'أنا' ? 'إلك' : `لـ${name}`);
export const medsOf = (name = '') => (name === 'أنا' ? 'أدويتي' : `أدوية ${name}`);

export const FOODS: Record<Food, string> = { any: 'مع الأكل أو بلاه', empty: 'عالريق', before: 'قبل الأكل', with: 'مع الأكل', after: 'بعد الأكل' };
export const foodHint = (m: Med) => (m.food === 'any' ? '' : FOODS[m.food]);

const and = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join('، ')} و${list.at(-1)}`);

/** «كل يوم، ٨:٠٠ الصبح و٨:٠٠ المسا» */
export function planWords(p: Plan | null | undefined): string {
  if (!p || p.kind === 'off') return 'واقف';
  if (p.kind === 'need') return 'عند اللزوم';
  const when = and(p.slots.map((s) => clockLong(s.t)));
  const on =
    p.kind === 'daily' ? 'كل يوم'
    : p.kind === 'every' ? (p.every === 2 ? 'يوم إي ويوم لا' : p.every === 7 ? 'مرة بالأسبوع' : `كل ${days(p.every ?? 1)}`)
    : and((p.days ?? []).map((d) => DAYS[d]));
  return `${on}، ${when}`;
}
