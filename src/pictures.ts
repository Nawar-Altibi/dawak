import type { FormId, Med, Paint } from './types';

/* Every medicine is a picture, rendered once in one light: each shape in each colour. A capsule is two, one half over the other,
   so any two colours meet. What falls out of the foil has twelve more, side by side, turning over (`turn-…`). */
const FILES = import.meta.glob<string>('./pills/*.webp', { eager: true, query: '?url', import: 'default' });
export const pic = (name: string) => FILES[`./pills/${name}.webp`];

export type Look = Pick<Med, 'form' | 'c1' | 'c2'> & { half?: boolean };
const parts = (form: FormId, c1: Paint, c2: Paint, half?: boolean) =>
  form === 'capsule' ? [`capb-${c2}`, `capa-${c1}`] : [`${half && form === 'round' ? 'half' : half && form === 'oval' ? 'halfoval' : form}-${c1}`];

/** From the lowest up. */
export const layers = ({ form, c1, c2, half }: Look): string[] => parts(form, c1, c2, half).map(pic);
/** The same while it turns in the air, for what can. */
export const turning = ({ form, c1, c2, half }: Look): string[] | null => (['round', 'oval', 'capsule', 'softgel'].includes(form) ? parts(form, c1, c2, half).map((n) => pic(`turn-${n}`)) : null);
