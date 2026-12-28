import type { Alarm } from './lib/remind';

/** Whether this is the Android app, not a browser. The app puts its bridge in before the page runs. */
export const onPhone: boolean =
  (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() ?? false;

/** What was pressed on a notification while the app was closed. */
export interface Answer { doses: { key: string; n: number }[]; s: 't' | 'k'; at: number }
export interface Allowed { /** notifications */ notify: boolean; /** at the very minute */ exact: boolean; /** not put to sleep to save battery */ awake: boolean }

/** The Android side: PhonePlugin.java. */
interface Phone {
  setAlarms(o: { alarms: Alarm[]; again: number; times: number; /** The button that puts it off, in the person's own digits. */ later: string }): Promise<void>;
  answers(): Promise<{ answers: Answer[] }>;
  /** Drops the first `n`, once they are written down. */
  heard(o: { n: number }): Promise<void>;
  status(): Promise<Allowed>;
  ask(o: { what: keyof Allowed }): Promise<Allowed>;
  test(o: { strong: boolean }): Promise<void>;
  save(o: { name: string; type: string; data: string }): Promise<{ done: boolean }>;
  share(o: { title: string; text: string }): Promise<void>;
  print(o: { name: string }): Promise<void>;
  /** What shows behind the page: on older phones, the strips under the clock and the gesture bar. */
  paint(o: { colour: string }): Promise<void>;
  addListener(event: 'answer', f: () => void): Promise<{ remove: () => void }>;
}

/** Wrapped, because a plugin handed out of a promise is taken for a promise itself. */
let phone: Promise<{ Phone: Phone }> | undefined;
export const usePhone = (): Promise<{ Phone: Phone }> => {
  phone ??= import('@capacitor/core').then(({ registerPlugin }) => ({ Phone: registerPlugin<Phone>('Phone') }));
  return phone;
};

const base64 = (blob: Blob) =>
  new Promise<string>((done, no) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result).split(',')[1] ?? '');
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

/** Downloads do nothing inside an app: Android asks where to save the file. */
export async function saveOnPhone(blob: Blob, name: string): Promise<boolean> {
  const { Phone } = await usePhone();
  return (await Phone.save({ name, type: blob.type.split(';')[0], data: await base64(blob) })).done;
}

/** Google's window cannot open inside an app; the phone's own account picker does its job. */
export async function pickGoogle(): Promise<string | undefined> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  return (await FirebaseAuthentication.signInWithGoogle()).credential?.idToken;
}

/** So the next sign-in asks which account again. */
export async function forgetGoogle() {
  await (await import('@capacitor-firebase/authentication')).FirebaseAuthentication.signOut();
}

/** The phone's own signs, at the top and at the foot: dark over a light colour, light over a dark one. */
export function barsOver(top: string, foot: string) {
  if (!onPhone) return;
  void import('@capacitor/core').then(({ SystemBars, SystemBarsStyle, SystemBarType }) => {
    const style = (colour: string) => (isLight(colour) ? SystemBarsStyle.Light : SystemBarsStyle.Dark);
    return Promise.all([
      SystemBars.setStyle({ bar: SystemBarType.StatusBar, style: style(top) }),
      SystemBars.setStyle({ bar: SystemBarType.NavigationBar, style: style(foot) }),
    ]);
  }).then(usePhone).then(({ Phone }) => Phone.paint({ colour: top })).catch(() => {});
}

/** Painted once and read back, so any way of writing a colour will do. */
function isLight(colour: string) {
  const c = document.createElement('canvas').getContext('2d')!;
  c.fillStyle = colour;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}
