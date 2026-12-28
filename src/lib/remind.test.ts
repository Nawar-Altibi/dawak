import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { at, data, med, plan, took } from './fixtures';
import { alarms, calendar } from './remind';

const D = '2026-12-27';
describe('what rings', () => {
  it('one ring for each person and moment, without what was taken', () => {
    const d = data({ meds: [med('a', { name: 'كونكور', food: 'after' }), med('b', { name: 'زنك', strong: true, plans: [plan({ slots: [{ t: '08:00', n: 0.5 }] })] }), med('c', { remind: false })], log: took('a', D, '20:00') });
    const list = alarms(d, at(D, '07:00'), 1);
    expect(list.map((x) => x.id)).toEqual([`me|${D}|08:00`, 'me|2026-12-28|08:00', 'me|2026-12-28|20:00']);
    expect(list[0]).toMatchObject({ title: 'دوا الصبح: دوايين', body: 'كونكور، حبة وحدة، بعد الأكل\nزنك، نص حبة', strong: true, doses: [{ key: `a|${D}|08:00`, n: 1 }, { key: `b|${D}|08:00`, n: 0.5 }] });
    expect(list[1].at).toBe(at('2026-12-28', '08:00'));
  });
  it('keeps an unanswered one for a while, and lets a missed one go', () => {
    const one = data({ meds: [med('a')] });
    expect(alarms(one, at(D, '10:00'), 0).map((x) => x.id)).toEqual([`me|${D}|08:00`, `me|${D}|20:00`]);
    expect(alarms(one, at(D, '15:00'), 0).map((x) => x.id)).toEqual([`me|${D}|20:00`]);
    expect(alarms(one, at(addDays(D, 1), '01:00'), 0)[0].id).toBe(`me|${D}|20:00`); // last night's, after midnight
  });
  it('says whose it is when there is more than one person', () => {
    const d = data({ people: [{ id: 'me', name: 'أنا', order: 1 }, { id: 'mum', name: 'أمي', order: 2 }], meds: [med('a', { personId: 'mum' })] });
    expect(alarms(d, at(D, '07:00'), 0)[0].title).toBe('دوا الصبح لـأمي');
  });
  it('warns before the box is empty, once', () => {
    const d = data({ meds: [med('a', { name: 'كونكور', stock: { have: 20, at: at(D, '06:00') } })] });
    expect(alarms(d, at(D, '07:00')).find((x) => x.id === 'stock|a')).toMatchObject({ at: at('2026-12-30', '10:00'), doses: [], body: 'العلبة بتكفي لحد يوم الثلاثاء. جيب غيرها قبل ما تنقطع.' });
  });
});

it('writes a calendar other phones can read', () => {
  const d = data({ meds: [
    med('a', { name: 'كونكور، ٥', plans: [plan({ kind: 'days', days: [1], until: '2027-01-30', slots: [{ t: '08:00', n: 1 }] })] }),
    med('b', { plans: [plan({ kind: 'every', every: 2, slots: [{ t: '21:00', n: 1 }] })] }),
    med('n', { plans: [plan({ kind: 'need', slots: [] })] }),
  ] });
  const ics = calendar(d, at(D, '07:00'));
  const flat = ics.replaceAll('\r\n ', '');
  expect(flat.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(flat).toContain('DTSTART:20261228T080000');
  expect(flat).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270130T235900');
  expect(flat).toContain('RRULE:FREQ=DAILY;INTERVAL=2');
  expect(flat).toContain('SUMMARY:كونكور، ٥، حبة وحدة');
  expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
});
