import type { CSSProperties } from 'react';
import type { FormId, Paint } from './types';

/* Every medicine drawn in one hand: light from the top left, a soft edge, one gloss. */

export const PAINTS: Record<Paint, { name: string; base: string; light: string; dark: string }> = {
  white: { name: 'أبيض', base: '#f4f3f0', light: '#ffffff', dark: '#c3c4ca' },
  cream: { name: 'كريمي', base: '#f4e3b9', light: '#fff8e2', dark: '#cdb27a' },
  yellow: { name: 'أصفر', base: '#ffcd38', light: '#fff0a6', dark: '#dd9608' },
  orange: { name: 'برتقاني', base: '#ff9440', light: '#ffcb9b', dark: '#d65f0c' },
  coral: { name: 'مرجاني', base: '#ff7264', light: '#ffb8ae', dark: '#cf3d34' },
  red: { name: 'أحمر', base: '#dc3542', light: '#ff8f92', dark: '#9b1323' },
  pink: { name: 'زهر', base: '#f89dbd', light: '#ffd9e6', dark: '#d2638c' },
  lilac: { name: 'ليلكي', base: '#b7a2ee', light: '#e5dbff', dark: '#8067c6' },
  blue: { name: 'أزرق', base: '#4a78f5', light: '#a3bcff', dark: '#1d3fb2' },
  sky: { name: 'سماوي', base: '#83caf6', light: '#d3eeff', dark: '#3c93cd' },
  green: { name: 'أخضر', base: '#43ab70', light: '#9be0b6', dark: '#1c7043' },
  mint: { name: 'نعنعي', base: '#9fdfc9', light: '#dcf8ee', dark: '#56ad93' },
  brown: { name: 'بني', base: '#a86c43', light: '#dcae89', dark: '#6b3c1f' },
  grey: { name: 'رمادي', base: '#abb2c0', light: '#e0e4eb', dark: '#717a8d' },
};
export const PAINT_IDS = Object.keys(PAINTS) as Paint[];

/** The colours once, for every pill on the page. */
export function Defs() {
  return (
    <svg className="defs" aria-hidden width="0" height="0">
      <defs>
        {PAINT_IDS.map((id) => {
          const { base, light, dark } = PAINTS[id];
          return [
            <linearGradient key={`b${id}`} id={`body-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light} /><stop offset="0.38" stopColor={base} /><stop offset="0.72" stopColor={base} /><stop offset="1" stopColor={dark} /></linearGradient>,
            <linearGradient key={`e${id}`} id={`edge-${id}`} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor={light} /><stop offset="0.5" stopColor={base} /><stop offset="1" stopColor={dark} /></linearGradient>,
            <radialGradient key={`f${id}`} id={`face-${id}`} cx="0.36" cy="0.28" r="0.85"><stop offset="0" stopColor={light} /><stop offset="0.55" stopColor={base} /><stop offset="1" stopColor={base} /></radialGradient>,
            <radialGradient key={`g${id}`} id={`gel-${id}`} cx="0.62" cy="0.78" r="0.8"><stop offset="0" stopColor={light} /><stop offset="0.45" stopColor={base} /><stop offset="1" stopColor={dark} /></radialGradient>,
          ];
        })}
        <linearGradient id="amber" x1="0" x2="1"><stop offset="0" stopColor="#5b2a0c" /><stop offset="0.25" stopColor="#b8651f" /><stop offset="0.6" stopColor="#8d4614" /><stop offset="1" stopColor="#4a2008" /></linearGradient>
        <linearGradient id="steel" x1="0" x2="1"><stop offset="0" stopColor="#8b94a6" /><stop offset="0.35" stopColor="#f3f5f9" /><stop offset="1" stopColor="#7c8598" /></linearGradient>
        <radialGradient id="under"><stop offset="0" stopColor="#141b3c" stopOpacity="0.5" /><stop offset="1" stopColor="#141b3c" stopOpacity="0" /></radialGradient>
        <pattern id="emboss" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0H7M0 0V7" stroke="#fff" strokeOpacity="0.65" strokeWidth="1" /><path d="M0 1.1H7M1.1 0V7" stroke="#5d6884" strokeOpacity="0.22" strokeWidth="1" />
        </pattern>
      </defs>
    </svg>
  );
}

const Gloss = ({ d, w = 3 }: { d: string; w?: number }) => <path d={d} stroke="#fff" strokeOpacity="0.72" strokeWidth={w} strokeLinecap="round" fill="none" />;

function Shape({ form, a, b }: { form: FormId; a: string; b: string }) {
  switch (form) {
    case 'round': return <>
      <circle cx="32" cy="32" r="21" fill={`url(#edge-${a})`} /><circle cx="32" cy="31.4" r="17.4" fill={`url(#face-${a})`} />
      <path d="M31.4 15V48" stroke={PAINTS[a as Paint].dark} strokeOpacity="0.55" strokeWidth="1.6" /><path d="M32.9 15V48" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.3" />
      <Gloss d="M17 24.5A17 17 0 0 1 24 16.6" w={2.6} />
    </>;
    case 'oval': return <g transform="rotate(-36 32 32)">
      <rect x="6" y="20" width="52" height="24" rx="12" fill={`url(#edge-${a})`} /><rect x="9.4" y="22.6" width="45.2" height="18" rx="9" fill={`url(#face-${a})`} />
      <path d="M31.4 22.6V40.6" stroke={PAINTS[a as Paint].dark} strokeOpacity="0.55" strokeWidth="1.6" /><path d="M32.9 22.6V40.6" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.3" />
      <Gloss d="M14 25.6H25" w={2.4} />
    </g>;
    case 'capsule': return <g transform="rotate(-36 32 32)">
      <path d="M32 21.6H46.4A10.4 10.4 0 0 1 46.4 42.4H32Z" fill={`url(#body-${b})`} />
      <path d="M36 20.4H17.6A11.6 11.6 0 0 0 17.6 43.6H36Z" fill={`url(#body-${a})`} />
      <path d="M36 20.4V43.6" stroke={PAINTS[a as Paint].dark} strokeOpacity="0.45" strokeWidth="1.1" />
      <Gloss d="M15.5 26.2H31" w={3.4} /><Gloss d="M40.5 26.2H46" w={2.8} />
    </g>;
    case 'softgel': return <g transform="rotate(-36 32 32)">
      <ellipse cx="32" cy="32" rx="25" ry="14" fill={`url(#gel-${a})`} fillOpacity="0.94" />
      <ellipse cx="32" cy="32" rx="24.2" ry="13.2" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.4" />
      <Gloss d="M16 26.4Q24 21 36 21.6" w={3.6} /><path d="M25 41.5Q36 43.5 46 38.4" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </g>;
    case 'syrup': return <>
      <path d="M25 17H39V22C39 25 46 26 46 33V52A5 5 0 0 1 41 57H23A5 5 0 0 1 18 52V33C18 26 25 25 25 22Z" fill="url(#amber)" />
      <rect x="22.5" y="7" width="19" height="11" rx="2.6" fill={`url(#edge-white)`} /><path d="M26.5 9V16M30.2 9V16M33.8 9V16M37.5 9V16" stroke="#9aa1b1" strokeOpacity="0.6" strokeWidth="1.1" />
      <rect x="18" y="34" width="28" height="16" fill={`url(#body-${a})`} /><path d="M32 38V46M28 42H36" stroke={PAINTS[a as Paint].dark} strokeWidth="2.4" strokeLinecap="round" />
      <Gloss d="M22 31.5V52.5" w={2.2} />
    </>;
    case 'drops': return <>
      <path d="M32 7C39 19 49 28 49 39.5A17 17 0 0 1 15 39.5C15 28 25 19 32 7Z" fill={`url(#gel-${a})`} />
      <Gloss d="M22 37C22.4 32 25.4 27.4 28.6 23" w={3.6} /><path d="M29 51.6A12.6 12.6 0 0 0 44 40" stroke="#fff" strokeOpacity="0.5" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </>;
    case 'injection': return <g transform="rotate(45 32 32)">
      <path d="M32 58V48" stroke="#8b94a6" strokeWidth="1.8" strokeLinecap="round" /><path d="M28.6 43H35.4L33.8 49.5H30.2Z" fill="url(#steel)" />
      <rect x="25" y="17" width="14" height="27" rx="2.6" fill="#eef4fb" /><rect x="25" y="25" width="14" height="19" rx="2.6" fill={`url(#body-${a})`} />
      <path d="M34.6 29H39M35.8 33H39M34.6 37H39" stroke="#1c2650" strokeOpacity="0.55" strokeWidth="1.3" />
      <rect x="25" y="22.4" width="14" height="3.6" rx="1" fill="#39425e" /><rect x="30.4" y="7" width="3.2" height="16" fill="url(#steel)" /><rect x="25" y="4.4" width="14" height="3.6" rx="1.8" fill="url(#edge-grey)" /><rect x="21.4" y="15.4" width="21.2" height="3.4" rx="1.7" fill="url(#edge-grey)" />
      <Gloss d="M28 20.5V41" w={2} />
    </g>;
    case 'inhaler': return <>
      <rect x="25" y="5" width="17" height="21" rx="4" fill="url(#steel)" /><path d="M22 18H45A3 3 0 0 1 48 21.2L46 47A7 7 0 0 1 39 53.6H15A3 3 0 0 1 12 50.6V43A3 3 0 0 1 15 40H22.5Z" fill={`url(#edge-${a})`} />
      <path d="M12 43A3 3 0 0 1 15 40H18V53.6H15A3 3 0 0 1 12 50.6Z" fill={PAINTS[a as Paint].dark} /><Gloss d="M26.5 23V38" w={2.8} />
    </>;
    case 'cream': return <g transform="rotate(-28 32 32)">
      <path d="M19.5 9H44.5L42 48H22Z" fill={`url(#body-white)`} /><path d="M20.4 20H43.6L42.4 38H21.6Z" fill={`url(#edge-${a})`} />
      <rect x="18.4" y="5.6" width="27.2" height="5" rx="1.4" fill="url(#edge-grey)" /><rect x="25" y="48" width="14" height="9.5" rx="2.2" fill={PAINTS[a as Paint].dark} /><Gloss d="M25 14L26 44" w={2.4} />
    </g>;
    case 'sachet': return <g transform="rotate(-8 32 32)">
      <path d="M15 9L17.4 7L19.8 9L22.2 7L24.6 9L27 7L29.4 9L31.8 7L34.2 9L36.6 7L39 9L41.4 7L43.8 9L46.2 7L49 9V55L46.2 57L43.8 55L41.4 57L39 55L36.6 57L34.2 55L31.8 57L29.4 55L27 57L24.6 55L22.2 57L19.8 55L17.4 57L15 55Z" fill="url(#edge-white)" />
      <path d="M15 14H49M15 50H49" stroke="#a4abbb" strokeOpacity="0.6" strokeWidth="1.2" /><path d="M15 24H49V41H15Z" fill={`url(#edge-${a})`} /><Gloss d="M19.5 17V47" w={2.2} />
    </g>;
  }
}

interface PillProps { form: FormId; c1: Paint; c2: Paint; /** half a tablet */ half?: boolean; className?: string; style?: CSSProperties }
export function Pill({ form, c1, c2, half, className = '', style }: PillProps) {
  const cut = half && (form === 'round' || form === 'oval');
  return (
    <svg className={`pill ${className}`} viewBox="0 0 64 64" style={style} aria-hidden>
      <ellipse cx={cut ? 27 : 32} cy="50" rx={cut ? 14 : 23} ry="9" fill="url(#under)" />
      <g style={cut ? { clipPath: form === 'round' ? 'polygon(0 0, 50% 0, 47.5% 40%, 51% 60%, 49% 100%, 0 100%)' : 'polygon(0 0, 22% 0, 77% 100%, 0 100%)', transform: 'translateX(6px)' } : undefined}><Shape form={form} a={c1} b={c2} /></g>
    </svg>
  );
}
