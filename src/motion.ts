/* How things move, in one place. styles/base.css has the same curves for what CSS moves by itself. */

export const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
/** What folds or slides across the page. */
export const SLIDE = 'cubic-bezier(0.3, 0.9, 0.3, 1)';
export const BOUNCE = 'cubic-bezier(0.34, 1.5, 0.5, 1)';
/** Milliseconds. A press answers at once; only what happens once in a while takes longer. */
export const MS = { quick: 160, page: 260, fold: 460, hold: 1700, each: 85 } as const;

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A small knock where the phone has one. */
export const knock = (ms = 8) => { navigator.vibrate?.(ms); };
/** How far an element is from its place right now, even halfway through an animation. */
export const shiftOf = (el: Element) => { const m = new DOMMatrixReadOnly(getComputedStyle(el).transform); return { x: m.m41, y: m.m42 }; };
