import { useLayoutEffect, useRef, type RefObject } from 'react';
import { still } from './drag';

/** Where the marker of each row of choices was last seen, counted from the row itself: the page may scroll or grow meanwhile. */
const seen = new WeakMap<Element, { right: number; top: number; width: number; height: number }>();

/** What is chosen, marked by one capsule that slides from the old choice to the new. The same one everywhere. */
export function Thumb() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const row = el.closest('nav, ol, [role=group]')!;
    const look = () => { const a = el.getBoundingClientRect(); const b = row.getBoundingClientRect(); return { right: a.right - b.right, top: a.top - b.top, width: a.width, height: a.height }; };
    const from = seen.get(row);
    const to = look();
    if (from && !still()) el.animate([
      { transform: `translate(${from.right - to.right}px, ${from.top - to.top}px)`, width: `${from.width}px`, height: `${from.height}px` },
      { transform: 'none', width: `${to.width}px`, height: `${to.height}px` },
    ], { duration: 380, easing: 'cubic-bezier(0.3, 1.18, 0.4, 1)' });
    return () => { seen.set(row, look()); }; // from where it is, even halfway, so a quick second choice does not jump
  }, []);
  return <span ref={ref} className="thumb" aria-hidden />;
}

/** When `folded` turns, the box goes to its new height instead of jumping there, and what is under it comes along. */
export function useFold(ref: RefObject<HTMLElement | null>, folded: boolean) {
  const was = useRef({ folded, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const { height } = was.current;
    const to = el.offsetHeight;
    if (was.current.folded !== folded && height && height !== to && !still()) el.animate([{ height: `${height}px` }, { height: `${to}px` }], { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
    was.current = { folded, height: to };
  });
}
