import { expect, it } from 'vitest';
import { plan } from './fixtures';
import { suggest, knownAs } from './known';
import { amount, clockLong, planWords, readNumber, setDigits, span } from './words';

it('says amounts the way people do', () => {
  expect([0.5, 1, 1.5, 2, 2.5, 3, 11].map((n) => amount(n, 'tab'))).toEqual(['نص حبة', 'حبة وحدة', 'حبة ونص', 'حبتين', 'حبتين ونص', '٣ حبّات', '١١ حبة']);
  expect([amount(7.5, 'ml'), amount(10, 'iu'), amount(2, 'puff')]).toEqual(['٧٫٥ مل', '١٠ وحدات', 'بخّتين']);
});
it('says times and plans', () => {
  expect(['00:05', '08:00', '12:30', '18:00', '23:00'].map(clockLong)).toEqual(['١٢:٠٥ الليل', '٨:٠٠ الصبح', '١٢:٣٠ الضهر', '٦:٠٠ المسا', '١١:٠٠ الليل']);
  expect([25, 60, 95, 150, 60 * 50].map((m) => span(m * 60_000))).toEqual(['٢٥ دقيقة', 'ساعة', 'ساعة ونص', 'ساعتين ونص', 'يومين']);
  expect(planWords(plan())).toBe('كل يوم، ٨:٠٠ الصبح و٨:٠٠ المسا');
  expect(planWords(plan({ kind: 'every', every: 3, slots: [{ t: '08:00', n: 1 }] }))).toBe('كل ٣ أيام، ٨:٠٠ الصبح');
  setDigits('latn');
  expect(clockLong('08:00')).toBe('8:00 الصبح');
  setDigits('arab');
  expect([readNumber('٢٫٥'), readNumber('2,5'), readNumber('كتير')]).toEqual([2.5, 2.5, null]);
});
it('knows a brand from its first letters, in both alphabets', () => {
  expect(suggest('كونك')[0]).toMatchObject({ name: 'كونكور', ingredient: 'بيزوبرولول' });
  expect(suggest('conc')[0].name).toBe('concor');
  expect(suggest('ك')).toEqual([]);
  expect(knownAs('كونكور ٥')?.ingredient).toBe('بيزوبرولول');
  expect(knownAs('حديدان')).toBeUndefined();
});
