import { describe, expect, it } from 'vitest';
import type { FormId } from './types';
import { FORMS } from './lib/words';
import { PAINT_IDS } from './paint';
import { layers, pic, turning } from './pictures';

describe('the pictures', () => {
  it('has one for every shape in every colour, whole and halved, lying and falling', () => {
    for (const form of Object.keys(FORMS) as FormId[]) for (const c1 of PAINT_IDS) for (const half of [false, true]) {
      const look = { form, c1, c2: PAINT_IDS[PAINT_IDS.length - 1 - PAINT_IDS.indexOf(c1)], half };
      expect(layers(look).every(Boolean), `${form} ${c1}`).toBe(true);
      expect(turning(look)?.every(Boolean) ?? true, `${form} ${c1} falling`).toBe(true);
    }
  });
  it('has the foil', () => { for (const n of ['cup', 'dome', 'torn0', 'torn1', 'torn2']) expect(pic(n), n).toBeTruthy(); });
});
