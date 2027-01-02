import { useLayoutEffect, useRef } from 'react';
import { MS, SLIDE, still } from './motion';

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
    if (from && to.width && !still()) el.animate([
      { transform: `translate(${from.right - to.right}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transform: 'none' },
    ], { duration: MS.page, easing: SLIDE });
    return () => { seen.set(row, look()); }; // from where it is, even halfway, so a quick second choice does not jump
  }, []);
  return <span ref={ref} className="thumb" aria-hidden />;
}
