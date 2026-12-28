import type { Part } from './lib/dates';
import { stateOf, type Dose } from './lib/doses';
import { useUi } from './store';

/* The day as a sun: its rays are the day's doses, and each one lights when it is taken. At night it is a moon. */

/** Few doses share the rays out, so it is a sun from the first one. */
const RAYS = 8;

export function Sun({ doses, now, part }: { doses: Dose[]; now: number; part: Part }) {
  const burst = useUi((u) => u.burst);
  if (!doses.length) return null;
  const each = Math.ceil(RAYS / doses.length);
  const n = doses.length * each;
  const wide = Math.min(9.6, (190 / n) * 0.62);
  const full = doses.every((d) => d.entry?.s === 't');
  return (
    <div className="sun" data-part={part} data-full={full || undefined} aria-hidden>
      <svg viewBox="0 0 100 100">
        <mask id="bite"><rect width="100" height="100" fill="#fff" /><circle className="bite" cx="50" cy="50" r="17" fill="#000" /></mask>
        <g className="rays">
          {doses.flatMap((d, i) => Array.from({ length: each }, (_, k) => (
            <g key={`${d.key}${k}`} transform={`rotate(${((i * each + k) / n) * 360} 50 50)`}>
              <rect className="ray" data-s={stateOf(d, now)} x={50 - wide / 2} y="5" width={wide} height="17" rx={wide / 2} style={{ '--d': `${Math.max(0, burst.indexOf(d.key)) * 90 + k * 45 + 240}ms` } as React.CSSProperties} />
            </g>
          )))}
        </g>
        <circle className="core" cx="50" cy="50" r="19" mask="url(#bite)" />
        <path className="whole" d="M41.5 50.5L47.5 56.5L59 44" pathLength="1" />
      </svg>
    </div>
  );
}
