import type { Paint } from './types';

/** The colours a medicine comes in, as the buttons that choose them show them. The pills themselves are pictures. */
export const PAINTS: Record<Paint, { name: string; hex: string }> = {
  white: { name: 'أبيض', hex: '#f6f4f0' }, cream: { name: 'كريمي', hex: '#f3dfae' }, yellow: { name: 'أصفر', hex: '#ffc629' }, orange: { name: 'برتقاني', hex: '#ff8a2b' },
  coral: { name: 'مرجاني', hex: '#ff6a5a' }, red: { name: 'أحمر', hex: '#e0283a' }, pink: { name: 'زهر', hex: '#ff8fb6' }, lilac: { name: 'ليلكي', hex: '#a98ff0' },
  blue: { name: 'أزرق', hex: '#3d6cf2' }, sky: { name: 'سماوي', hex: '#6fc2f7' }, green: { name: 'أخضر', hex: '#35ac6b' }, mint: { name: 'نعنعي', hex: '#8fe0c4' },
  brown: { name: 'بني', hex: '#9a5c34' }, grey: { name: 'رمادي', hex: '#a4acbc' },
};
export const PAINT_IDS = Object.keys(PAINTS) as Paint[];
