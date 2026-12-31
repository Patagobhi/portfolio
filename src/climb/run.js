// One attempt at the Sky Climb: when it starts, where you go back to after a fall, how it ends. The best result is kept in this browser.
import gsap from 'gsap';
import { steps, SUMMIT, TOTAL_SHARDS, place } from '../data/climb.js';
import { byId } from '../data/locations.js';
import { fx, player, view, world } from '../systems/runtime.js';
import { useStore } from '../systems/store.js';
import { emit } from '../systems/audio.js';

const KEY = 'simant.climb', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
export const checks = steps.filter((s) => s.check), top = place(SUMMIT.x, SUMMIT.y, SUMMIT.z);
export const run = { on: false, t: 0, step: -1, check: -1, shards: new Set(), falls: 0, burst: -10, back: 0, last: null, best: read() };
export const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const show = () => useStore.getState().set({ climb: run.on ? { t: run.t, check: run.check, shards: run.shards.size, high: Math.max(0, player.y - byId.lab.y) } : null });

export function begin() { Object.assign(run, { on: true, t: 0, check: -1, shards: new Set(), falls: 0, last: null }); show(); }
export function quit() { run.on = false; show(); }
/** The wind carries you down: a slow fall away from the mast, steered as usual. */
export function windDown() {
  quit(); const x = player.x - top[0], z = player.z - top[2], d = Math.hypot(x, z) || 1, a = d < 4.5 ? view.yaw + Math.PI : Math.atan2(x, z);
  Object.assign(player, { vy: 9, vx: Math.sin(a) * 11, vz: Math.cos(a) * 11, yaw: a, grounded: false, ride: null, glide: true }); emit('wind');
}
function restore() {
  const s = checks[run.check], [x, y, z] = place(s.x, s.y, s.z); run.back = 1; run.falls++;
  gsap.timeline().to(fx, { portal: 0.9, duration: 0.22, ease: 'power2.in' }).add(() => { Object.assign(player, { x, y: y + 0.05, z, vx: 0, vy: 0, vz: 0, fell: 0, grounded: true, ride: null, climb: null, teleport: player.teleport + 1 }); emit('back'); }).to(fx, { portal: 0, duration: 0.35, ease: 'power2.out', onComplete: () => { run.back = 0; } });
}
function finish() {
  run.on = false; run.burst = world.time; const r = { t: run.t, shards: run.shards.size, falls: run.falls }, record = !run.best.t || r.t < run.best.t; run.last = { ...r, record };
  run.best = { t: record ? r.t : run.best.t, shards: Math.max(run.best.shards ?? 0, r.shards) }; try { localStorage.setItem(KEY, JSON.stringify(run.best)); } catch { /* private window: the result lasts until you leave */ }
  emit('win'); show(); useStore.getState().set({ champion: true }); setTimeout(() => { if (useStore.getState().phase === 'world' && !useStore.getState().panel) useStore.getState().openPanel({ type: 'climb' }); }, 1900);
}
if (run.best.t) queueMicrotask(() => useStore.getState().set({ champion: true }));

let tick = 0;
/** Called once a frame with the step the player stands on (or -1). */
export function track(dt, on) {
  const { notify } = useStore.getState(), away = Math.hypot(player.x - top[0], player.z - top[2]);
  if (on >= 0 && on !== run.step) { run.step = on; if (!run.on && on <= 1 && !player.glide) { begin(); notify('The clock is running. Checkpoints keep your progress.'); } if (run.on && steps[on].check) { const c = checks.indexOf(steps[on]); if (c > run.check) { run.check = c; emit('check'); notify(`Checkpoint ${c + 1} of ${checks.length}`); } } }
  if (!run.on) return; run.t += dt;
  if (!run.back) {
    if (run.check >= 0) { const s = checks[run.check]; if (player.y < byId.lab.y + s.y - 3.4) restore(); } else if (player.grounded && on < 0) { run.step = -1; if (away > 15) return quit(); }
    if (player.grounded && away < 2.4 && Math.abs(player.y - top[1]) < 0.4) finish();
  }
  if ((tick += dt) > 0.1) { tick = 0; show(); }
}
export function collect(i) { if (!run.on || run.shards.has(i)) return false; run.shards.add(i); emit('shard'); if (run.shards.size === TOTAL_SHARDS) useStore.getState().notify('That was the last sky crystal.'); return true; }
