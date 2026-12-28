import type { HM, ISO } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date): ISO => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toHM = (d: Date): HM => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/* Day math runs in UTC, so a clock change never drops or repeats a day. */
const utc = (iso: ISO) => Date.parse(`${iso}T00:00:00Z`);
const back = (ms: number): ISO => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso: ISO, n: number): ISO => back(utc(iso) + n * 86_400_000);
/** Whole days from a to b. */
export const daysBetween = (a: ISO, b: ISO): number => Math.round((utc(b) - utc(a)) / 86_400_000);
export const weekday = (iso: ISO): number => new Date(utc(iso)).getUTCDay();
/** The Saturday this day's week began on. */
export const weekStart = (iso: ISO): ISO => addDays(iso, -((weekday(iso) + 1) % 7));
/** The moment the wall clock shows this time on this day. */
export const moment = (iso: ISO, hm: HM): number => {
  const [y, m, d] = iso.split('-').map(Number);
  const [h, min] = hm.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
};

export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const DAYS_SHORT = ['أحد', 'اثنين', 'ثلاثا', 'أربعا', 'خميس', 'جمعة', 'سبت'];
export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

export type Part = 'morning' | 'noon' | 'evening' | 'night';
export const PARTS: Part[] = ['morning', 'noon', 'evening', 'night'];
export const PART_NAMES: Record<Part, string> = { morning: 'الصبح', noon: 'الضهر', evening: 'المسا', night: 'الليل' };
export function partOf(hm: HM): Part {
  if (hm < '04:00') return 'night';
  if (hm < '12:00') return 'morning';
  if (hm < '17:00') return 'noon';
  if (hm < '21:30') return 'evening';
  return 'night';
}
