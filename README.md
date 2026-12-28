<div align="center">

<img src="docs/readme/cover.webp" alt="Dawak on a laptop and two phones, each sitting in its own bubble of a big blister strip" width="100%" />

# خدت دواك؟ — Dawak

### “Did you take your medicine?” The day is a blister strip. An empty bubble means taken.

[![Live](https://img.shields.io/badge/Open_the_app-khadet--dawak.web.app-2138b8?style=for-the-badge)](https://khadet-dawak.web.app)

![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-Android-119EFF?style=flat-square&logo=capacitor&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-optional_sync-DD2C00?style=flat-square&logo=firebase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-works_offline-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

</div>

---

Anyone who takes a daily medicine knows the question: did I take it, or did I only mean to? The strip in the box already answers it, because the pill is either there or gone. Dawak puts that strip on the screen, for one person or a whole family, and rings when it is time. It speaks Syrian Arabic.

<table>
<tr>
<td width="38%"><img src="docs/readme/press.webp" alt="Taking three medicines at once: the pills break through the foil, three rays of the sun light up, and the strip folds away" /></td>
<td>

### Press the pill

You take it, you press it, and it breaks through the foil. When a time of day is finished, its part of the strip folds up and makes room for the next one.

- **One press on time.** Early or late, the app asks first, because then it may be a slip
- **Take a whole time at once,** or press the pills one by one
- **Take it back** if your finger was faster than you
- **Missed one?** It reminds you never to double up, and to ask the pharmacist

</td>
</tr>
</table>

## The sun is the day

<div align="center">

| Morning | Evening | Night |
|:---:|:---:|:---:|
| <img src="docs/readme/morning.webp" width="240" alt="Morning: a yellow sun with its rays still empty" /> | <img src="docs/readme/evening.webp" width="240" alt="Evening: an orange sun, most rays lit" /> | <img src="docs/readme/night.webp" width="240" alt="Night, dark theme: a moon with one ray left" /> |

</div>

Every dose is a ray, and it lights up when you take it. A glance tells you how much of the day is left. The sun turns orange in the evening and becomes a moon at night.

## Six palettes

<img src="docs/readme/palettes.webp" width="100%" alt="Six phones side by side: cobalt, pistachio, mulberry, rose, amber and tin, some by day and some by night" />

Cobalt, pistachio, mulberry, rose, amber and tin. Each one colours the card, the foil and the page together, and has its own day and night. Pick one in the settings and it spreads from under your finger.

## What it does

| | |
|---|---|
| 🔔 **Rings with the app closed** | On Android, to the minute, and again after a restart. Nobody answered? It rings again. Answer from the notification itself: taken, in ten minutes, or skip. |
| 📢 **A stronger ring** | For the medicines that matter most, on the alarm’s own volume. |
| 👨‍👩‍👧 **The whole family** | Your medicines and your parents’ on one device, each with their own strip. |
| 📦 **What is left in the box** | Counts down with every dose and speaks up before it runs out. |
| ⏳ **Only when needed** | For painkillers and the like: the least time between two doses, and the most in a day. |
| 🩺 **A page for the doctor** | Every medicine, dose and time, with the last 30 days. Print it or send it. |
| ☁️ **Sync if you want it** | Works offline with no account. Sign in with Google and phone and laptop join what they hold instead of overwriting each other. |
| 👓 **Easy to read** | Three text sizes, light and dark, Arabic or Western digits, works by keyboard, and stands still when the system asks for less motion. |

## On a laptop, the week is the pharmacist’s pack

<img src="docs/readme/tour.webp" width="100%" alt="Pressing a pill on today’s strip while the same pill leaves the week’s pack, then opening Tuesday and the month" />

A column for each day, a bubble for each time, and today’s strip beside it. Press a pill on one and it leaves the other.

<table>
<tr>
<td width="50%" align="center"><img src="docs/readme/deskdark.webp" alt="The week’s pack in the dark theme" /><br /><b>In the evening</b><br />The same pack after dark</td>
<td width="50%" align="center"><img src="docs/readme/doctor.webp" alt="The doctor’s page: a table of medicines, doses and times" /><br /><b>For the doctor</b><br />One sheet, ready to print</td>
</tr>
</table>

<div align="center">

| The boxes | The month |
|:---:|:---:|
| <img src="docs/readme/meds.webp" width="240" alt="The list of medicines, with a bar for what is left in the box" /> | <img src="docs/readme/log.webp" width="240" alt="A month of circles, each filled as far as the day was" /> |

<sub>Screens show sample data.</sub>

</div>

## What it does not do

Dawak reminds and records. It is not a medical device.

- It does **not** suggest doses or check interactions. It only warns when two medicines were written with the same active ingredient.
- The short list that fills in an ingredient from a brand name ([`known.ts`](src/lib/known.ts)) has **not been reviewed by a pharmacist yet**.
- A closed browser cannot ring. The Android app can. On an iPhone, the settings can put the times into the phone’s calendar.

## Run it

```bash
git clone https://github.com/Nawar-Altibi/dawak.git
cd dawak
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the app locally, without an account |
| `npm test` | Check the dose, stock, reminder, sync and wording rules |
| `npm run build` | Type-check and build the website into `dist/` |
| `npm run build:app` | Put the web files inside the Android app, then `cd android && ./gradlew assembleDebug` (JDK 21) |
| `npm run emulators` + `npm run dev:account` | Try accounts against a local Firebase |

Google sign-in opens on the published address and in the Android app, not on localhost.

## How it is built

```
src/
├─ lib/         doses, remind, sync, words, dates: plain functions with tests beside them
├─ views/       today, week, medicines, log, doctor, settings, the form and the sheets
├─ blister.tsx  the foil, the bubble, and what happens when a pill goes through it
├─ pill.tsx     every shape of medicine, drawn in one hand
├─ sun.tsx      the day as rays
├─ glide.tsx    the marker that slides between choices, and the strip that folds
├─ wash.ts      new colours, spreading from under the finger
├─ store.ts     state, saving on the device, backup
├─ cloud.ts     Firestore, loaded only when an account is used
└─ styles/      palettes.css holds every palette, day and night; desk.css is the laptop’s layout
android/        Reminders.java keeps one exact alarm for the next ring and answers its buttons
firestore.rules each save is readable and writable by its owner alone
```

React 19, TypeScript, Vite, Zustand, Motion, Capacitor, Firebase Auth and Firestore.

<details>
<summary><b>How the reminders work</b></summary>

- The web side works out every ring for the next 45 days and hands the list to Android. Android keeps the list and sets one exact alarm, for the next ring only. When it goes off, the following one is set.
- A press on the notification is written down even while the app is closed, and joins the log the next time it opens.
- Android plays only the first of two notifications posted at the same moment, so the strong ones are posted first. Keep that order in `Reminders.java`.
- The list survives a restart, an update, and a change of clock or time zone.

</details>

<details>
<summary><b>Using your own Firebase project</b></summary>

- Turn on Google sign-in and Firestore, put the web settings in `LIVE` in `src/firebase-config.ts`, and replace `android/app/google-services.json` with your own. Those values only name the project; `firestore.rules` decides who reads what.
- `npm test`, `npm run build`, then `npx firebase-tools@16 deploy --only hosting,firestore`.
- Changing the shape of the data needs a new `persist` version with a migration in `src/store.ts`, and a new `v` in `src/cloud.ts` and `firestore.rules`.

</details>

## License

© Nawar Al-Tibi. All rights reserved. Bug reports are welcome through [Issues](https://github.com/Nawar-Altibi/dawak/issues).
