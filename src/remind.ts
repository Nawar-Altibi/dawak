import { alarms, type Alarm } from './lib/remind';
import { onPhone, usePhone, type Allowed, type Answer } from './native';
import { snapshot, useStore } from './store';
import { minutes } from './lib/words';

/* Who rings: on Android the phone itself, from a list this hands over, with the app closed or open. In a browser only
   the open page can, so the settings say so and offer a calendar file instead. */

/** Writes down what was pressed on notifications. What the person already answered in the app stays as it is. */
function hear(answers: Answer[]) {
  const { log, meds, mark } = useStore.getState();
  const fresh = answers.flatMap((a) => a.doses.map((d) => [d.key, { s: a.s, at: a.at, n: d.n }] as const))
    .filter(([key]) => !log[key] && meds.some((m) => key.startsWith(`${m.id}|`)));
  if (fresh.length) mark(Object.fromEntries(fresh));
}

async function listen() {
  const { Phone } = await usePhone();
  const { answers } = await Phone.answers();
  if (!answers.length) return;
  hear(answers);
  await Phone.heard({ n: answers.length });
}

async function tell() {
  const { Phone } = await usePhone();
  const data = snapshot();
  await Phone.setAlarms({ alarms: alarms(data, Date.now()), again: data.settings.again, times: data.settings.times, later: `بعد ${minutes(data.settings.again)}` });
}

let queue: Promise<unknown> = Promise.resolve();
/** Answers first, or the new list would ring again for a dose that was just answered. */
const sync = () => { queue = queue.then(listen).then(tell).catch(() => {}); };

/* ---------- the open page ---------- */

let timers: ReturnType<typeof setTimeout>[] = [];
const rung = new Map<string, number>();
export const pageCanRing = () => 'Notification' in window && Notification.permission === 'granted';

async function ring(a: Alarm) {
  const options = { body: a.body, tag: a.id, renotify: true, icon: './icon-192.png', badge: './icon-192.png', lang: 'ar', dir: 'rtl', requireInteraction: a.strong } as NotificationOptions;
  const sw = await navigator.serviceWorker?.getRegistration();
  if (sw?.active) await sw.showNotification(a.title, options);
  else new Notification(a.title, options);
}

function plan() {
  timers.forEach(clearTimeout);
  timers = [];
  if (!pageCanRing()) return;
  const { settings } = snapshot();
  const now = Date.now();
  for (const a of alarms(snapshot(), now, 1)) {
    const n = rung.get(a.id) ?? 0;
    if (n > settings.times) continue;
    // The first ring at its time; the rest after it while nobody answers. One long gone is not rung at opening.
    const at = a.at + n * settings.again * 60_000;
    if (at < now - 60_000 && !n) { rung.set(a.id, settings.times + 1); continue; }
    if (at - now > 86_400_000) continue;
    timers.push(setTimeout(() => { rung.set(a.id, n + 1); void ring(a).catch(() => {}); plan(); }, Math.max(0, at - now)));
  }
}

export async function askPage(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  const yes = (await Notification.requestPermission()) === 'granted';
  plan();
  return yes;
}

/* ---------- both ---------- */

export function keepReminding() {
  const go = onPhone ? sync : plan;
  let wait: ReturnType<typeof setTimeout> | undefined;
  useStore.subscribe((s, before) => {
    if (s.meds === before.meds && s.log === before.log && s.people === before.people && s.settings === before.settings) return;
    clearTimeout(wait);
    wait = setTimeout(go, 400);
  });
  document.addEventListener('visibilitychange', () => { clearTimeout(wait); go(); });
  if (onPhone) void usePhone().then(({ Phone }) => Phone.addListener('answer', go));
  go();
}

export const allowed = async (): Promise<Allowed> => (await usePhone()).Phone.status();
export const askPhone = async (what: keyof Allowed): Promise<Allowed> => (await usePhone()).Phone.ask({ what });
export const testPhone = async (strong: boolean) => (await usePhone()).Phone.test({ strong });
