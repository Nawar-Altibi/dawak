import type { Data, Log, Med, Plan, Settings } from '../types';

export const plan = (x: Partial<Plan> = {}): Plan => ({ id: '2026-12-01', kind: 'daily', slots: [{ t: '08:00', n: 1 }, { t: '20:00', n: 1 }], ...x });
export const med = (id: string, x: Partial<Med> = {}): Med => ({
  id, personId: 'me', name: id, ingredient: '', strength: '', why: '', note: '', form: 'round', unit: 'tab', c1: 'white', c2: 'white', food: 'any',
  plans: [plan()], stock: null, remind: true, strong: false, order: 1, ...x,
});
export const data = (x: Partial<Data> = {}, s: Partial<Settings> = {}): Data => ({
  people: [{ id: 'me', name: 'أنا', order: 1 }], meds: [], log: {}, started: true, ...x,
  settings: { slots: { morning: '08:00', noon: '14:00', evening: '20:00', night: '23:00' }, again: 10, times: 3, warn: 7, digits: 'arab', theme: 'auto', palette: 'cobalt', text: 'normal', person: 'me', ...s },
});
export const at = (day: string, t: string) => new Date(`${day}T${t}:00`).getTime();
export const took = (id: string, day: string, t: string, when = at(day, t), n = 1): Log => ({ [`${id}|${day}|${t}`]: { s: 't', at: when, n } });
