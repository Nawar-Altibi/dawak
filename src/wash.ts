/* New colours arrive like paint: a drop grows from under the finger until it covers the page, then thins away over the
   page in its new colours. It is one element that no press touches. View Transitions would do the same in fewer lines, but
   they swallow every press made meanwhile, and two close together crash Chromium. */

const GROW = 360;
const THIN = 300;
const root = document.documentElement;

/** Puts colours on the page at once, without each button fading to its own at its own pace. */
export function dress(theme: string, palette: string) {
  root.dataset.turning = '';
  root.dataset.theme = theme;
  root.dataset.palette = palette;
  void document.body.offsetWidth; // settles the new colours while nothing may fade
  delete root.dataset.turning;
}

/** `done` runs once the page is covered. Returns what calls it off, for a second choice made meanwhile. */
export function wash(theme: string, palette: string, at: { x: number; y: number }, done: () => void): () => void {
  const worn = [root.dataset.theme!, root.dataset.palette!] as const;
  dress(theme, palette);
  const css = getComputedStyle(root);
  const [ground, edge] = [css.getPropertyValue('--ground'), css.getPropertyValue('--card')];
  dress(...worn);

  const drop = document.createElement('div');
  drop.className = 'wash';
  drop.ariaHidden = 'true';
  const far = Math.hypot(Math.max(at.x, innerWidth - at.x), Math.max(at.y, innerHeight - at.y)) + 4;
  // The strip's colour leads, the ground follows. Circles that grow, not a clip that opens: the clip left black squares.
  for (const [colour, delay] of [[edge, 0], [ground, 50]] as const) {
    const round = drop.appendChild(document.createElement('i'));
    Object.assign(round.style, { background: colour, left: `${at.x - far}px`, top: `${at.y - far}px`, width: `${far * 2}px`, height: `${far * 2}px` });
    round.animate({ transform: ['scale(0)', 'scale(1)'] }, { duration: GROW - 50, delay, easing: 'cubic-bezier(0.4, 0, 0.3, 1)', fill: 'both' });
  }
  document.body.append(drop);

  const thin = (ms: number) => { drop.animate({ opacity: [1, 0] }, { duration: ms, easing: 'ease-out', fill: 'forwards' }); setTimeout(() => drop.remove(), ms); };
  const covered = setTimeout(() => { done(); thin(THIN); over = true; }, GROW + 20);
  let over = false;
  return () => { if (!over) { clearTimeout(covered); thin(140); } };
}
