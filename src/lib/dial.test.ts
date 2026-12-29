import { expect, test } from 'vitest';
import { angle, pointed, stepped, typedIn } from './dial';

test('a finger on the hours keeps the half of the day', () => {
  expect(pointed('20:30', 'h', 0, -100, false)).toBe('12:30'); // twelve
  expect(pointed('08:30', 'h', 0, -100, false)).toBe('00:30');
  expect(pointed('20:30', 'h', 100, 0, false)).toBe('15:30');
  expect(pointed('08:30', 'h', -100, 0, false)).toBe('09:30');
});
test('a tap on the minutes goes to the nearest five, a drag to the very one', () => {
  const at = (min: number) => [Math.sin((min * Math.PI) / 30) * 90, -Math.cos((min * Math.PI) / 30) * 90] as const;
  expect(pointed('20:30', 'm', ...at(17), true)).toBe('20:15');
  expect(pointed('20:30', 'm', ...at(17), false)).toBe('20:17');
  expect(pointed('20:30', 'm', ...at(59), true)).toBe('20:00');
});
test('the arrow keys go round', () => {
  expect(stepped('23:00', 'h', 1)).toBe('00:00');
  expect(stepped('08:00', 'm', -1)).toBe('08:59');
});
test('typing', () => {
  expect(typedIn('20:30', 'h', '9')).toBe('21:30');
  expect(typedIn('20:30', 'h', '12')).toBe('12:30');
  expect(typedIn('08:30', 'h', '12')).toBe('00:30');
  expect(typedIn('08:30', 'h', '15')).toBe('15:30');
  expect(typedIn('20:30', 'h', '0')).toBe('00:30');
  expect(typedIn('20:30', 'm', '75')).toBe(null);
});
test('the hand takes the short way', () => {
  expect(angle('11:00', 'h', 0)).toBe(-30);
  expect(angle('12:05', 'm', 354)).toBe(390);
});
