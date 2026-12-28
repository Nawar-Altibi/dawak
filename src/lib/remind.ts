import type { Data, HM, ISO } from '../types';
import { addDays, moment, partOf, PART_NAMES, toISO } from './dates';
import { dosesOf, index, running, runsOut, stateOf } from './doses';
import { amount, clockLong, dayName, foodHint, medsWord, toWhom } from './words';

/** One ring. The Android side keeps the list and rings each `at`; `doses` is what «خدتهم» on the notification writes down. */
export interface Alarm { id: string; at: number; title: string; body: string; strong: boolean; doses: { key: string; n: number }[] }

/** Android rings from this list with the app closed, so it runs far ahead; the app writes it again each time it opens. */
export const AHEAD = 45;
/** A dose nobody answered keeps its notification this long. */
export const OPEN = 6 * 3_600_000;

export function alarms({ people, meds, log, settings }: Data, now: number, ahead = AHEAD): Alarm[] {
  const today = toISO(new Date(now));
  const out: Alarm[] = [];
  const byDay = index(log);
  for (const p of people) {
    const mine = meds.filter((m) => m.personId === p.id && m.remind);
    const whose = people.length > 1 ? ` ${toWhom(p.name)}` : '';
    for (let i = -1; i <= ahead; i++) {
      const day = addDays(today, i);
      const groups = new Map<HM, Alarm>();
      for (const m of mine) for (const d of dosesOf(m, day, log, byDay)) {
        if (d.entry || d.at < now - OPEN || stateOf(d, now) === 'missed') continue;
        const line = [m.name, amount(d.n, m.unit), foodHint(m)].filter(Boolean).join('، ');
        const g = groups.get(d.t);
        if (g) { g.body += `\n${line}`; g.strong ||= m.strong; g.doses.push({ key: d.key, n: d.n }); }
        else groups.set(d.t, { id: `${p.id}|${day}|${d.t}`, at: d.at, title: `دوا ${PART_NAMES[partOf(d.t)]}${whose}`, body: line, strong: m.strong, doses: [{ key: d.key, n: d.n }] });
      }
      for (const g of groups.values()) out.push({ ...g, title: g.doses.length > 1 ? `${g.title}: ${medsWord(g.doses.length)}` : g.title });
    }
    for (const m of mine) {
      const end = running(m, today) && runsOut(m, log, now);
      if (!end) continue;
      const at = moment(addDays(end, -settings.warn), '10:00');
      if (at > now) out.push({ id: `stock|${m.id}`, at, title: `${m.name} قرّب يخلص${whose}`, body: `العلبة بتكفي لحد يوم ${dayName(addDays(end, -1))}. جيب غيرها قبل ما تنقطع.`, strong: false, doses: [] });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/* ---------- a calendar file, for a phone that cannot run the Android app ---------- */

const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const stamp = (day: ISO, t: HM) => `${day.replaceAll('-', '')}T${t.replace(':', '')}00`;
const text = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
/** Lines over 75 bytes are folded, never inside a letter. */
function foldLine(line: string): string {
  const enc = new TextEncoder();
  let out = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) { out += '\r\n '; size = 1; }
    out += ch;
    size += n;
  }
  return out;
}

export function calendar({ people, meds }: Data, now: number): string {
  const today = toISO(new Date(now));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dawak//AR', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${text('خدت دواك؟')}`];
  for (const m of meds) {
    const p = m.plans.at(-1);
    if (!p || p.kind === 'off' || p.kind === 'need' || (p.until && p.until < today)) continue;
    // The first day it falls on, from today or from when it begins.
    let first = p.id > today ? p.id : today;
    for (let i = 0; i < 400 && !dosesOf({ ...m, plans: [p] }, first, {}).length; i++) first = addDays(first, 1);
    if (p.until && first > p.until) continue;
    const rule = p.kind === 'daily' ? 'FREQ=DAILY' : p.kind === 'every' ? `FREQ=DAILY;INTERVAL=${p.every}` : `FREQ=WEEKLY;BYDAY=${(p.days ?? []).map((d) => BY[d]).join(',')}`;
    const whose = people.length > 1 ? ` (${people.find((x) => x.id === m.personId)?.name})` : '';
    for (const s of p.slots) lines.push(
      'BEGIN:VEVENT', `UID:${m.id}-${s.t.replace(':', '')}@dawak`, `DTSTAMP:${new Date(now).toISOString().replace(/[-:]|\.\d+/g, '')}`,
      `DTSTART:${stamp(first, s.t)}`, 'DURATION:PT10M', `RRULE:${rule}${p.until ? `;UNTIL=${stamp(p.until, '23:59')}` : ''}`,
      `SUMMARY:${text(`${m.name}، ${amount(s.n, m.unit)}${whose}`)}`, `DESCRIPTION:${text([foodHint(m), m.note].filter(Boolean).join('\n'))}`,
      'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${text(`${m.name}، ${clockLong(s.t)}`)}`, 'END:VALARM', 'END:VEVENT',
    );
  }
  return [...lines, 'END:VCALENDAR', ''].map(foldLine).join('\r\n');
}
