import type { FormId } from '../types';
import { fold } from './doses';

/* Brand names people know, and what is in them, so the ingredient is not typed by hand. It only fills a field the
   person can see and change: the box itself is what counts. No doses here on purpose. */
const LIST: [names: string, ingredient: string, form?: FormId][] = [
  ['سيتامول|cetamol', 'باراسيتامول'], ['بانادول|panadol', 'باراسيتامول', 'oval'], ['يونادول|unadol', 'باراسيتامول'],
  ['بروفين|brufen', 'إيبوبروفين'], ['فولتارين|voltaren', 'ديكلوفيناك'], ['أسبرين|aspirin', 'حمض أسيتيل ساليسيليك'],
  ['كونكور|concor', 'بيزوبرولول'], ['نورفاسك|norvasc', 'أملوديبين'], ['ديوفان|diovan', 'فالسارتان'], ['كوزار|cozaar', 'لوسارتان'],
  ['لازكس|lasix', 'فوروسيميد'], ['بلافيكس|plavix', 'كلوبيدوغريل'], ['كزاريلتو|xarelto', 'ريفاروكسابان'], ['إليكويس|eliquis', 'أبيكسابان'],
  ['ليبيتور|lipitor', 'أتورفاستاتين', 'oval'], ['كريستور|crestor', 'روزوفاستاتين'],
  ['غلوكوفاج|جلوكوفاج|glucophage', 'ميتفورمين'], ['أماريل|amaryl', 'غليميبيريد', 'oval'], ['دياميكرون|diamicron', 'غليكلازيد', 'oval'], ['جانوفيا|januvia', 'سيتاغليبتين'],
  ['لانتوس|lantus', 'أنسولين غلارجين', 'injection'],
  ['التروكسين|eltroxin', 'ليفوثيروكسين'], ['يوثيروكس|euthyrox', 'ليفوثيروكسين'],
  ['نكسيوم|nexium', 'إيزوميبرازول', 'oval'], ['كونترولوك|controloc', 'بانتوبرازول', 'oval'], ['موتيليوم|motilium', 'دومبيريدون'],
  ['أوغمنتين|augmentin', 'أموكسيسيلين + حمض الكلافولانيك', 'oval'], ['زيتروماكس|zithromax', 'أزيثروميسين'], ['فلاجيل|flagyl', 'ميترونيدازول'],
  ['فنتولين|ventolin', 'سالبوتامول', 'inhaler'], ['سينغولير|singulair', 'مونتيلوكاست'], ['زيرتك|zyrtec', 'سيتيريزين', 'oval'], ['كلاريتين|claritine', 'لوراتادين'],
  ['سيبرالكس|cipralex', 'إيسيتالوبرام'], ['زولوفت|zoloft', 'سيرترالين', 'oval'], ['تيغريتول|tegretol', 'كاربامازيبين'], ['ديباكين|depakine', 'فالبروات'], ['ليريكا|lyrica', 'بريغابالين', 'capsule'],
  ['فيتامين د|vitamin d', 'فيتامين د٣', 'softgel'], ['أوميغا ٣|omega 3', 'أوميغا ٣', 'softgel'], ['حديد', 'حديد'], ['كالسيوم|calcium', 'كالسيوم', 'oval'], ['زنك|zinc', 'زنك'],
];
export interface Known { name: string; ingredient: string; form?: FormId }
const ALL = LIST.flatMap(([names, ingredient, form]) => names.split('|').map((name, i) => ({ name, ingredient, form, main: i === 0, key: fold(name) })));

/** Up to four names that begin with what is typed. */
export function suggest(text: string): Known[] {
  const q = fold(text);
  if (q.length < 2) return [];
  const seen = new Set<string>();
  return ALL.filter((k) => k.key.startsWith(q) && k.key !== q && !seen.has(k.ingredient + k.main) && seen.add(k.ingredient + k.main)).slice(0, 4);
}
export const knownAs = (text: string): Known | undefined => { const q = fold(text); return ALL.find((k) => q === k.key || q.startsWith(`${k.key} `)); };
