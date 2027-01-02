import type { CSSProperties } from 'react';
import { PARTS } from './lib/dates';
import { stateOf, type Group } from './lib/doses';
import { PART_CLASS } from './strip';

/** A day as four quarters: right is earlier, top is earlier. Full colour: all taken. Light: some of it. */
export function Quilt({ groups, now, style }: { groups: Group[]; now: number; style?: CSSProperties }) {
  return (
    <span className="quilt" style={style} aria-hidden>
      {PARTS.map((p) => {
        const s = groups.filter((g) => g.part === p).flatMap((g) => g.doses).map((d) => stateOf(d, now));
        const taken = s.filter((x) => x === 'taken').length;
        const is = !s.length ? 'none' : taken === s.length ? 'full' : s.some((x) => x === 'later' || x === 'now' || x === 'late') ? (taken ? 'some' : 'open') : taken ? 'some' : 'gone';
        return <i key={p} className={PART_CLASS[p]} data-is={is} />;
      })}
    </span>
  );
}
