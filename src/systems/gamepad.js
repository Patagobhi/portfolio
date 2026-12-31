// Gamepad support (standard mapping). Polls only while a pad is connected.
// World: left stick moves, right stick looks, A jump, X interact, Y scooter, B or RT sprint, View map, Menu pause.
// Menus and the title screen: stick or d-pad moves the highlight, A presses it, B goes back, LB and RB turn the page.
import { useStore, isBlocked } from './store.js';
import { look, press, steer, using } from './controls.js';

const was = {}; let raf = 0, last = 0, wait = 0;
const dead = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
const focusable = () => {
  const root = document.querySelector('.dialog') ?? document.querySelector('.entry:not(.is-leaving), .browse, .loading.is-error'); if (!root) return [];
  return [...root.querySelectorAll('button, a[href], input, [tabindex="0"]')].filter((n) => !n.disabled && n.offsetParent);
};
function step(d) { const l = focusable(); if (!l.length) return; const i = l.indexOf(document.activeElement); (i < 0 ? l.find((n) => !n.closest('.dialog__close')) ?? l[0] : l[(i + d + l.length) % l.length]).focus({ focusVisible: true }); }
function nudge(d) { // left and right change a slider, otherwise they move the highlight
  const el = document.activeElement; if (el?.type !== 'range') return step(d);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, Number(el.value) + d * Number(el.step || 1)); el.dispatchEvent(new Event('input', { bubbles: true }));
}
function poll(now) {
  const pad = [...navigator.getGamepads()].find((p) => p?.connected); if (!pad) { raf = 0; steer('pad', { x: 0, y: 0, run: false }); return; }
  raf = requestAnimationFrame(poll); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const b = (i) => pad.buttons[i]?.pressed, hit = (i) => { const h = b(i) && !was[i]; was[i] = b(i); return h; }, s = useStore.getState();
  const [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => dead(pad.axes[i] ?? 0)), hits = Object.fromEntries([0, 1, 2, 3, 4, 5, 8, 9, 12, 13, 14, 15].map((i) => [i, hit(i)]));
  if (lx || ly || rx || ry || pad.buttons.some((q) => q.pressed)) using('pad');
  if (s.phase === 'world' && !isBlocked(s)) {
    steer('pad', { x: lx, y: -ly, run: b(1) || (pad.buttons[7]?.value ?? 0) > 0.4 }); if (rx || ry) look(rx * Math.abs(rx) * dt * 3.1, ry * Math.abs(ry) * dt * 2.4);
    if (hits[0]) press('jump'); if (hits[2]) press('interact'); if (hits[3]) press('scooter'); if (hits[8]) press('map'); if (hits[9]) press('pause');
    return;
  }
  steer('pad', { x: 0, y: 0, run: false }); wait -= dt; const stick = wait <= 0 && Math.max(Math.abs(lx), Math.abs(ly)) > 0.55; if (stick) wait = 0.24; if (!lx && !ly) wait = 0;
  if (hits[12] || (stick && ly < -0.55)) step(-1); if (hits[13] || (stick && ly > 0.55)) step(1); if (hits[14] || (stick && lx < -0.55)) nudge(-1); if (hits[15] || (stick && lx > 0.55)) nudge(1);
  if (hits[0]) { if (focusable().includes(document.activeElement)) document.activeElement.click(); else step(1); }
  if (hits[1] || hits[9]) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
  const pager = document.querySelectorAll('.panel__pager button'); if (hits[4]) pager[0]?.click(); if (hits[5]) pager[1]?.click();
}
const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(poll); } };
window.addEventListener('gamepadconnected', () => { start(); useStore.getState().notify('Gamepad connected'); });
if ([...(navigator.getGamepads?.() ?? [])].some(Boolean)) start();
