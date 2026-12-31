// One set of game actions. Keyboard, touch and gamepad all come through here, so every device does exactly the same things.
import { input, view } from './runtime.js';
import { useStore, isBlocked } from './store.js';
import { settings } from './settings.js';
import { interact } from './interactions.js';
import { toggleScooter } from './scooter.js';

const sources = { keys: { x: 0, y: 0, run: false }, touch: { x: 0, y: 0, run: false }, pad: { x: 0, y: 0, run: false } };
/** Each device reports its own stick; the one pushed furthest wins. */
export function steer(source, next) {
  Object.assign(sources[source], next); let best = sources.keys, m = -1;
  for (const s of Object.values(sources)) { const l = Math.hypot(s.x, s.y); if (l > m) { m = l; best = s; } }
  input.x = best.x; input.y = best.y; input.run = Object.values(sources).some((s) => s.run);
  if (m > 0.2 && !useStore.getState().hintsSeen && !isBlocked(useStore.getState())) useStore.getState().set({ hintsSeen: true });
}
export const halt = () => { for (const s of Object.values(sources)) Object.assign(s, { x: 0, y: 0, run: false }); input.x = input.y = 0; input.run = input.jump = false; };
export const look = (dx, dy) => { const { look: k, invert } = settings(); view.yaw -= dx * k; view.pitch = Math.min(1.15, Math.max(-0.32, view.pitch + dy * k * (invert ? -0.8 : 0.8))); };

const game = { jump: () => { input.jump = true; }, interact, scooter: toggleScooter };
export function press(action) {
  const s = useStore.getState(); if (s.phase !== 'world' || s.travelling) return;
  if (action === 'map') { if (!s.panel) s.toggleMenu('map'); return; }
  if (action === 'pause') { if (!s.panel && !s.menu) s.toggleMenu('pause'); return; }
  if (!isBlocked(s)) game[action]?.();
}
/** Which device is in the visitor's hands right now: decides the hints and whether the touch controls show. */
export const using = (device) => { if (useStore.getState().device !== device) useStore.getState().set({ device }); };
