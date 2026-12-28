import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { dayOf, dosesOf, goneBy, index, leftIn, needOf, nextAfter, runsOut, stateOf, tally, twin, weakest } from './doses';
import { at, med, plan, took } from './fixtures';

const D = '2026-12-27'; // a Sunday
const times = (m: ReturnType<typeof med>, day: string, log = {}) => dosesOf(m, day, log).map((d) => d.t);

describe('what a plan asks for', () => {
  it('each kind on its own days', () => {
    expect(times(med('a'), D)).toEqual(['08:00', '20:00']);
    expect(times(med('a'), '2026-11-30')).toEqual([]);
    const days = med('a', { plans: [plan({ kind: 'days', days: [0, 3] })] });
    expect([D, '2026-12-28', '2026-12-30'].map((d) => times(days, d).length)).toEqual([2, 0, 2]);
    const every = med('a', { plans: [plan({ kind: 'every', every: 3 })] });
    expect(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-31'].map((d) => times(every, d).length)).toEqual([2, 0, 2, 2]);
    expect(times(med('a', { plans: [plan({ until: '2026-12-26' })] }), D)).toEqual([]);
    expect(times(med('a', { plans: [plan({ kind: 'need', slots: [] })] }), D)).toEqual([]);
  });
  it('a changed plan leaves the past alone', () => {
    const m = med('a', { plans: [plan(), plan({ id: D, slots: [{ t: '09:00', n: 2 }] })] });
    expect(times(m, addDays(D, -1))).toEqual(['08:00', '20:00']);
    expect(times(m, D)).toEqual(['09:00']);
    // Taken this morning at the old time: it still shows.
    expect(times(m, D, took('a', D, '08:00'))).toEqual(['09:00', '08:00']);
  });
  it('stopping and starting again leaves the days between empty', () => {
    const m = med('a', { plans: [plan(), plan({ id: '2026-12-10', kind: 'off', slots: [] }), plan({ id: '2026-12-20' })] });
    expect(['2026-12-09', '2026-12-10', '2026-12-19', '2026-12-20'].map((d) => times(m, d).length)).toEqual([2, 0, 0, 2]);
  });
  it('a plan written in the afternoon does not begin with a missed morning', () => {
    const p = plan({ id: D, gone: goneBy(plan().slots, null, at(D, '15:00')) });
    expect(p.gone).toEqual(['08:00']);
    expect([D, addDays(D, 1)].map((d) => times(med('a', { plans: [p] }), d))).toEqual([['20:00'], ['08:00', '20:00']]);
    expect(goneBy(plan().slots, null, at(D, '08:30'))).toEqual([]); // just now: it may still be taken
    expect(goneBy(plan().slots, plan(), at(D, '15:00'))).toEqual([]); // it was already owed
  });
  it('groups a day by the clock', () => {
    const g = dayOf([med('a', { order: 2 }), med('b', { order: 1, plans: [plan({ slots: [{ t: '08:00', n: 1 }] })] })], D, {});
    expect(g.map((x) => [x.t, x.doses.map((d) => d.med.id)])).toEqual([['08:00', ['b', 'a']], ['20:00', ['a']]]);
  });
});

describe('where a dose stands', () => {
  const [am, pm] = dosesOf(med('a'), D, {});
  it('goes from later to missed', () => {
    expect(['07:00', '07:40', '08:59', '09:30', '19:59'].map((t) => stateOf(am, at(D, t)))).toEqual(['later', 'now', 'now', 'late', 'late']);
    expect(stateOf(am, at(D, '20:00'))).toBe('missed'); // the next one is due
    expect(stateOf(pm, at(addDays(D, 1), '03:00'))).toBe('late'); // the night is not over
    expect(stateOf(pm, at(addDays(D, 1), '05:00'))).toBe('missed');
  });
  it('knows the next one, today or on another day', () => {
    expect(nextAfter(am, {})).toMatchObject({ day: D, t: '20:00' });
    expect(nextAfter(pm, {})).toMatchObject({ day: '2026-12-28', t: '08:00' });
    expect(nextAfter(dosesOf(med('a', { plans: [plan({ until: D })] }), D, {})[1], {})).toBeNull();
  });
});

describe('as needed', () => {
  const m = med('p', { plans: [plan({ kind: 'need', slots: [], dose: 2, gap: 6, max: 6 })] });
  const e = (when: number, n = 2) => ({ [`p|${D}|@${when}`]: { s: 't' as const, at: when, n } });
  it('waits the hours between two', () => {
    expect(needOf(m, D, {}, at(D, '10:00')).from).toBeNull();
    expect(needOf(m, D, e(at(D, '08:00')), at(D, '10:00')).from).toBe(at(D, '14:00'));
    expect(needOf(m, D, e(at(D, '08:00')), at(D, '14:00')).from).toBeNull();
  });
  it('stops at the most in 24 hours, across midnight too', () => {
    const log = { ...e(at(D, '01:00')), ...e(at(D, '07:00')), ...e(at(D, '13:00')) };
    expect(needOf(m, D, log, at(D, '20:00'))).toMatchObject({ full: true, from: at(addDays(D, 1), '01:00') });
    const next = addDays(D, 1);
    expect(needOf(m, next, log, at(next, '00:30')).from).toBe(at(next, '01:00'));
    expect(needOf(m, next, log, at(next, '01:01')).from).toBeNull();
  });
});

describe('the box', () => {
  const m = med('a', { stock: { have: 5, at: at(D, '07:00') } });
  it('goes down by what was taken since it was counted', () => {
    expect(leftIn(m, { ...took('a', addDays(D, -1), '20:00'), ...took('a', D, '08:00', undefined, 1.5) })).toBe(3.5);
    expect(leftIn(med('a'), {})).toBeNull();
  });
  it('says which day it cannot cover', () => {
    expect(runsOut(m, {}, at(D, '07:00'))).toBe('2026-12-29'); // 2, 2, then one of two
    expect(runsOut(m, took('a', D, '08:00'), at(D, '09:00'))).toBe('2026-12-29');
    expect(runsOut(med('a', { stock: { have: 4, at: 0 }, plans: [plan({ until: '2026-12-28' })] }), {}, at(D, '07:00'))).toBeNull(); // just enough
  });
});

describe('how it went', () => {
  const m = med('a');
  const log = { ...took('a', '2026-12-25', '08:00'), ...took('a', '2026-12-25', '20:00', at('2026-12-25', '22:30')), ...took('a', '2026-12-26', '08:00') };
  it('counts only what is over', () => {
    expect(tally([m], '2026-12-25', D, log, at(D, '07:50'))).toEqual({ due: 4, taken: 3, skipped: 0, missed: 1, onTime: 2 });
  });
  it('names the weak part of the day only when it is a habit', () => {
    expect(weakest([m], '2026-12-25', D, log, at(D, '07:50'))).toBeNull();
    const mornings = Object.assign({}, ...Array.from({ length: 10 }, (_, i) => took('a', addDays('2026-12-10', i), '08:00')));
    expect(weakest([m], '2026-12-10', '2026-12-19', mornings, at(D, '07:50'))).toEqual({ part: 'evening', missed: 10, due: 10 });
  });
  it('the index finds the same doses', () => expect(dosesOf(m, '2026-12-25', log, index(log))).toEqual(dosesOf(m, '2026-12-25', log)));
});

describe('the same ingredient twice', () => {
  const panadol = med('b', { ingredient: 'باراسيتامول' });
  it('is found under another name, and inside a mix', () => {
    expect(twin({ id: 'n', personId: 'me', ingredient: 'باراسيتامول + كافيين' }, [panadol], D)?.id).toBe('b');
    expect(twin({ id: 'n', personId: 'mum', ingredient: 'باراسيتامول' }, [panadol], D)).toBeNull();
    expect(twin({ id: 'n', personId: 'me', ingredient: '' }, [med('c')], D)).toBeNull();
    expect(twin({ id: 'n', personId: 'me', ingredient: 'باراسيتامول' }, [med('b', { ingredient: 'باراسيتامول', plans: [plan({ until: '2026-12-20' })] })], D)).toBeNull();
  });
});
