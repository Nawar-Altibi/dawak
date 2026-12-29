import type { HM } from '../types';

export type Hand = 'h' | 'm';
const pad = (n: number) => String(n).padStart(2, '0');
export const split = (t: HM): [number, number] => { const [h, m] = t.split(':').map(Number); return [h, m]; };
export const join = (h: number, m: number): HM => `${pad(h)}:${pad(m)}`;

/** The time once the finger is `x` to the right of the middle of the dial and `y` under it. A tap on the minutes goes to the nearest five. */
export function pointed(t: HM, hand: Hand, x: number, y: number, tap: boolean): HM {
  const [h, m] = split(t);
  const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  if (hand === 'h') return join((Math.round(turn * 12) % 12) + (h >= 12 ? 12 : 0), m);
  return join(h, tap ? (Math.round(turn * 12) % 12) * 5 : Math.round(turn * 60) % 60);
}

/** One step with the arrow keys. The minutes go round without touching the hour. */
export function stepped(t: HM, hand: Hand, by: number): HM {
  const [h, m] = split(t);
  return hand === 'h' ? join((h + by + 24) % 24, m) : join(h, (m + by + 60) % 60);
}

/** What was typed so far. An hour from 1 to 12 stays in its half of the day; 0 and 13 to 23 say their own. Null when there is no such time. */
export function typedIn(t: HM, hand: Hand, text: string): HM | null {
  const [h, m] = split(t);
  const n = Number(text);
  if (hand === 'm') return n < 60 ? join(h, n) : null;
  if (n > 23) return null;
  return join(n >= 1 && n <= 12 ? (n % 12) + (h >= 12 ? 12 : 0) : n, m);
}

/** Degrees, nearest to where the hand already is, so it never goes the long way round. */
export function angle(t: HM, hand: Hand, from: number): number {
  const [h, m] = split(t);
  const to = hand === 'h' ? (h % 12) * 30 : m * 6;
  return from + ((((to - from) % 360) + 540) % 360) - 180;
}
