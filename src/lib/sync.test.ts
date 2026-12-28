import { describe, expect, it } from 'vitest';
import type { Data } from '../types';
import { addDays } from './dates';
import { at, data as raw, med, plan, took } from './fixtures';
import { adopt, eq, merge, pack, shared, unpack } from './sync';

const D = '2026-12-27';
const data = (x: Partial<Data> = {}, s: Partial<Data['settings']> = {}) => shared(raw(x, s));

describe('two devices', () => {
  const base = data({ meds: [med('a')], log: took('a', D, '08:00') });
  it('keeps the doses of both', () => {
    const m = merge(base, data({ meds: [med('a')], log: { ...took('a', D, '08:00'), ...took('a', D, '20:00') } }), data({ meds: [med('a')], log: { ...took('a', D, '08:00'), ...took('a', addDays(D, 1), '08:00') } }));
    expect(Object.keys(m.log)).toHaveLength(3);
  });
  it('taken on one and skipped on the other is taken, whoever asks', () => {
    const t = data({ meds: [med('a')], log: { ...base.log, ...took('a', D, '20:00') } });
    const k = data({ meds: [med('a')], log: { ...base.log, [`a|${D}|20:00`]: { s: 'k', at: at(D, '21:00'), n: 1 } } });
    for (const m of [merge(base, t, k), merge(base, k, t)]) expect(m.log[`a|${D}|20:00`]).toEqual({ s: 't', at: at(D, '20:00'), n: 1 });
  });
  it('a mark taken back on one is taken back on both', () => expect(merge(base, data({ meds: [med('a')] }), base).log).toEqual({}));
  it('joins a new plan from one with a new name from the other', () => {
    const m = merge(base, data({ meds: [med('a', { plans: [plan(), plan({ id: D, kind: 'off', slots: [] })] })], log: base.log }), data({ meds: [med('a', { name: 'جديد' })], log: base.log }));
    expect(m.meds[0]).toMatchObject({ name: 'جديد', plans: [{ id: '2026-12-01' }, { id: D, kind: 'off' }] });
  });
  it('a box counted on both keeps one count with its own moment', () => {
    const box = (have: number, when: number) => data({ meds: [med('a', { stock: { have, at: when } })], log: base.log });
    expect(merge(box(1, 1), box(30, 5), box(20, 9)).meds[0].stock).toEqual({ have: 30, at: 5 });
  });
  it('leaves the look and the open person to each device', () => {
    for (const k of ['theme', 'palette', 'text', 'person']) expect(data().settings).not.toHaveProperty(k);
  });
});

it('first time on an account: one person and one medicine under one name, and the log follows', () => {
  const mine = data({ people: [{ id: 'x', name: 'أنا', order: 1 }], meds: [med('m1', { personId: 'x', name: 'كونكور' }), med('m2', { personId: 'x', name: 'زنك' })], log: took('m1', D, '08:00') });
  const theirs = data({ meds: [med('t1', { name: 'كونكور' })], log: took('t1', D, '20:00') });
  const m = adopt(data({ people: [] }), mine, theirs);
  expect(m.people).toHaveLength(1);
  expect(m.meds.map((x) => [x.id, x.personId]).sort()).toEqual([['m2', 'me'], ['t1', 'me']]);
  expect(Object.keys(m.log).sort()).toEqual([`t1|${D}|08:00`, `t1|${D}|20:00`]);
});

it('years of doses fit in one document', async () => {
  const log = Object.assign({}, ...Array.from({ length: 365 * 5 }, (_, i) => ['08:00', '14:00', '20:00'].flatMap((t, j) => ['a1b2c3d4', 'e5f6a7b8'].map((id) => took(id, addDays('2022-01-01', i), t, at(addDays('2022-01-01', i), t) + ((i * 7919 + j * 104729) % 3_600_000))))).flat());
  const d = data({ meds: [med('a1b2c3d4')], log });
  const bytes = await pack(d);
  expect(Object.keys(log)).toHaveLength(365 * 5 * 6);
  expect(bytes.length).toBeLessThan(500_000);
  expect(eq(await unpack(bytes), d)).toBe(true);
});
