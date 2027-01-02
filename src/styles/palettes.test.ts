import { expect, test } from 'vitest';
import { PALETTES, paletteOf } from '../types';
import file from './palettes.css?raw';

/* Every pair of colours that carries words, in every palette, by day and by night: 4.5 to 1 or more. */
const css = file.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), vars: Object.fromEntries([...body.matchAll(/--([\w]+):\s*(#[0-9a-f]{6})/g)].map(([, k, v]) => [k, v])) }));
/** What a palette wears, its rules laid one over the other as the page does. */
function worn(id: string, dark: boolean) {
  const out: Record<string, string> = {};
  for (const pass of [false, true]) for (const { sel, vars } of rules) for (const one of sel.split(',')) {
    const night = one.includes("[data-theme='dark']");
    const own = one.match(/data-palette='(\w+)'/)?.[1];
    if (night === pass && (!night || dark) && (!own || own === id)) Object.assign(out, vars);
  }
  return out;
}
const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a: string, b: string) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** One colour thinly over another. */
const over = (hex: string, on: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k + parseInt(on.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('')}`;

const PAIRS = ['ink ground', 'ink side', 'ink sheet', 'ink field', 'soft ground', 'soft side', 'soft sheet', 'soft field', 'soft ghost', 'ink ghost', 'onbtn btn', 'ongo go', 'onhot hot', 'onday tag', 'ok ground', 'ok sheet', 'red ground', 'red sheet', 'red redt', 'sheet red',
  'onday m', 'onday n', 'onday e', 'onl l', 'onday m2', 'onday n2', 'onday e2', 'md mt', 'nd nt', 'ed et', 'ld lt'];

for (const [id] of PALETTES) for (const dark of [false, true]) test(`${id} ${dark ? 'by night' : 'by day'}`, () => {
  const c = worn(id, dark);
  const weak = PAIRS.map((p) => { const [a, b] = p.split(' '); return [p, c[a] && c[b] ? ratio(c[a], c[b]) : 0] as const; });
  // The small chips inside an open part: white mist by day, a shade by night.
  for (const p of ['m', 'n', 'e']) weak.push([`onday on mist over ${p}`, ratio(c.onday, over('#ffffff', c[p], dark ? 0.42 : 0.45))]);
  weak.push(['onl on shade over l', ratio(c.onl, over('#000000', c.l, 0.22))]);
  expect(weak.filter(([, r]) => r < 4.5).map(([p, r]) => `${p} ${r.toFixed(2)}`)).toEqual([]);
});

test('a palette chosen before the new design still means one', () => {
  for (const old of ['cobalt', 'pistachio', 'mulberry', 'rose', 'amber', 'tin']) expect(PALETTES.map(([id]) => id)).toContain(paletteOf(old));
  expect(paletteOf('amber')).toBe('amber');
  expect(paletteOf(undefined)).toBe('nahar');
});
