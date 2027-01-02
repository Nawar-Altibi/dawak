import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Med } from './types';
import { BOUNCE, knock, MS, OUT, still } from './motion';
import { layers, pic, turning, type Look } from './pictures';
import { useUi } from './store';

/* The strip the medicine comes in. A pill still under its bubble is still to be taken; torn foil is one that was. */

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
const FOIL = ['#f7f9ff', '#c9cedd', '#e7eaf3'];

/** The foil gives way: the pill comes out towards you, turns over and falls off the page, and bits of foil fly. */
export function pop(el: Element | null, look: Look, turn = 0) {
  knock(14);
  const r = el?.getBoundingClientRect();
  if (!r?.width || r.bottom < 0 || r.top > innerHeight || still()) return;
  const z = r.width;
  const air = document.createElement('div');
  air.className = 'air';
  air.ariaHidden = 'true';
  const side = turn % 2 ? -1 : 1;
  const fall = innerHeight - r.top + z * 0.4;
  const down = Math.sqrt(fall / 1900) * 1000;
  const all = 160 + down;
  const box = (parent: Element, css: Partial<CSSStyleDeclaration> = {}) => { const d = parent.appendChild(document.createElement('div')); Object.assign(d.style, css); return d; };
  const x = box(air, { left: `${r.left}px`, top: `${r.top}px`, width: `${z}px`, height: `${z}px` });
  const y = box(x);
  const size = box(y, { overflow: 'hidden' });
  // Sideways, up then down, and towards you: three boxes, so each moves by its own curve and none needs the main thread.
  x.animate({ transform: ['none', `translateX(${side * (18 + Math.random() * 26)}px)`] }, { duration: all, easing: 'ease-out', fill: 'forwards' });
  y.animate([{ transform: 'none', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }, { transform: 'translateY(-26px)', offset: 160 / all, easing: 'cubic-bezier(0.33, 0, 0.67, 0.33)' }, { transform: `translateY(${fall}px)` }], { duration: all, fill: 'forwards' });
  size.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: 160 / all }, { transform: 'scale(1.05)' }], { duration: all, fill: 'forwards' });
  const turns = turning(look);
  for (const src of turns ?? layers(look)) {
    const img = size.appendChild(new Image());
    img.src = src;
    Object.assign(img.style, { width: turns ? `${z * 12}px` : `${z}px`, height: `${z}px` });
    if (turns) img.animate({ transform: ['none', `translateX(${-z * 12}px)`] }, { duration: 632, easing: 'steps(12)', iterations: 3 });
    else img.animate({ transform: ['none', `rotate(${side * 150}deg)`] }, { duration: all, easing: 'ease-in', fill: 'forwards' });
  }
  for (let i = 0; i < 9; i++) {
    const f = air.appendChild(document.createElement('i'));
    f.style.background = FOIL[i % 3];
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.6;
    const far = z * (0.45 + Math.random() * 0.45);
    const at = (k: number, lift: number) => `translate(${r.left + z / 2 + Math.cos(a) * far * k}px, ${r.top + z / 2 + Math.sin(a) * far * k + lift}px)`;
    f.animate([{ transform: `${at(0, 0)} scale(0.6)`, opacity: 1 }, { transform: `${at(1, -14)} rotate(${200 * Math.random()}deg)`, opacity: 1, offset: 0.45 }, { transform: `${at(1.25, 46)} rotate(${500 * Math.random()}deg)`, opacity: 0 }], { duration: 620 + Math.random() * 180, delay: 30, easing: 'cubic-bezier(0.2, 0.9, 0.4, 1)', fill: 'both' });
  }
  document.body.append(air);
  setTimeout(() => air.remove(), Math.max(all, 860));
}

/** A pill dropping back into its place. */
export function dropIn(bubble: Element | null | undefined, delay = 0) {
  if (still()) return;
  bubble?.querySelector('.pill')?.animate([
    { transform: 'translateY(-70px) scale(1.25) rotate(-24deg)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.6 }, { transform: 'scale(0.93)', offset: 0.78 }, { transform: 'none', opacity: 1 },
  ], { duration: 460, delay, easing: 'cubic-bezier(0.35, 0, 0.35, 1)', fill: 'backwards' });
}

const fetched = new Set<string>();
/** The pictures of the fall are asked for before they are needed, when nothing else is going on. */
function prepare(look: Look) {
  const need = [...(turning(look) ?? []), pic('torn0'), pic('torn1'), pic('torn2')].filter((s) => !fetched.has(s));
  if (!need.length) return;
  need.forEach((s) => fetched.add(s));
  setTimeout(() => { for (const src of need) { const i = new Image(); i.src = src; void i.decode().catch(() => fetched.delete(src)); } }, 300);
}

interface Props {
  look?: Look;
  state?: 'in' | 'out' | 'off';
  /** The dose it stands for. With one, leaving is seen: the foil tears and the pill falls. */
  id?: string;
  /** Under 64 px: no shade inside the cup, no tick. */
  mini?: boolean;
  missed?: boolean;
  className?: string;
  style?: CSSProperties;
}
/** One bubble of the strip; `--z` is how wide it is. Without a look, an empty place. */
export function Bubble({ look, state = 'in', id, mini, missed, className = '', style }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  // What is drawn runs a little behind what is written: pressed together, they go one after the other.
  const [shown, setShown] = useState(state);
  const [fresh, setFresh] = useState(false);
  useLayoutEffect(() => {
    if (shown === state) return;
    const turn = id ? Math.max(0, useUi.getState().burst.indexOf(id)) : 0;
    const show = () => {
      const leaves = state === 'out' && !!id && !!look;
      if (leaves) pop(ref.current, look, turn);
      setFresh(leaves);
      setShown(state);
    };
    if (state !== 'out' || !turn || still()) { show(); return; }
    const t = setTimeout(show, turn * MS.each);
    return () => clearTimeout(t);
  }, [state, shown, id]);
  const before = useRef(shown);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = shown;
    if (was === shown || still()) return;
    if (!id) ref.current!.animate([{ transform: 'scale(0.6)' }, { transform: 'none' }], { duration: 240, easing: BOUNCE });
    else if (was === 'out') dropIn(ref.current, Math.max(0, useUi.getState().burst.indexOf(id)) * 60);
  }, [shown, id]);
  useLayoutEffect(() => { if (isArriving(id)) dropIn(ref.current, 220); }, [id]);
  const key = look && `${look.form}${look.c1}${look.c2}${look.half}`;
  useEffect(() => { if (look && id && state === 'in') prepare(look); }, [key, id, state]);
  const out = shown === 'out';
  return (
    <span ref={ref} className={`bub ${className}`} data-state={shown} data-mini={mini || undefined} data-fresh={fresh || undefined} data-missed={missed || undefined} style={style} aria-hidden>
      <i className="disc" />
      {!mini && !out && <img src={pic('cup')} alt="" draggable={false} />}
      {look && !out && <span className="pill">{layers(look).map((src) => <img key={src} src={src} alt="" draggable={false} />)}</span>}
      {out ? <img className="torn" src={pic(`torn${hash(id ?? key ?? 'a') % 3}`)} alt="" draggable={false} /> : <img src={pic('dome')} alt="" draggable={false} />}
      {out && !mini && <svg className="tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" /></svg>}
    </span>
  );
}

/** What a medicine looks like when `n` of it is taken. */
export const lookOf = (m: Pick<Med, 'form' | 'c1' | 'c2'>, n = 1): Look => ({ form: m.form, c1: m.c1, c2: m.c2, half: n === 0.5 });

/** The picture alone, without its bubble. */
export const PillPicture = ({ look }: { look: Look }) => <span className="pill-pic" aria-hidden>{layers(look).map((src) => <img key={src} src={src} alt="" draggable={false} />)}</span>;

/* ---------- from the form to the strip ---------- */

let arrival = { id: '', time: 0 };
/** A medicine just added: its pills drop into their places when the strip comes. */
export const arrives = (id: string) => { arrival = { id, time: Date.now() }; };
const isArriving = (key?: string) => !!arrival.id && !!key?.startsWith(`${arrival.id}|`) && Date.now() - arrival.time < 1500;

/* ---------- from a list to its page ---------- */

let flight: { id: string; at: DOMRect; time: number } | null = null;
/** The medicine pressed in a list: its bubble goes on to the page that opens. */
export const takeOff = (id: string, from: Element | null | undefined) => { flight = from ? { id, at: from.getBoundingClientRect(), time: Date.now() } : null; };
export function land(id: string, el: HTMLElement | null) {
  const f = flight;
  flight = null;
  if (!el || f?.id !== id || Date.now() - f.time > 600 || still()) return;
  const to = el.getBoundingClientRect();
  const k = f.at.width / to.width;
  el.animate([{ transform: `translate(${f.at.left + f.at.width / 2 - to.left - to.width / 2}px, ${f.at.top + f.at.height / 2 - to.top - to.height / 2}px) scale(${k})` }, { transform: 'none' }], { duration: 420, easing: OUT });
}
