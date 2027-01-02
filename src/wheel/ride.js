// Getting on, going round and getting off the Sunset Wheel. The wheel really stops with your cabin at the deck; nothing is faked with a cut.
import { WHEEL } from '../data/wheel.js';
import { byId } from '../data/locations.js';
import { places } from '../world/generated/index.js';
import { player, view } from '../systems/runtime.js';
import { useStore } from '../systems/store.js';
import { scooter, dismount } from '../systems/scooter.js';
import { emit } from '../systems/audio.js';

const TAU = Math.PI * 2, L = byId.wheel, C = Math.cos(L.yaw), S = Math.sin(L.yaw), CRUISE = TAU / WHEEL.turn;
export const ride = { angle: 0, v: CRUISE, mode: 'idle', cabin: 0, left: 0, gone: 0, t: 0, from: null }; // idle -> call -> board -> on -> home -> leave -> idle
export const toWorld = (x, y, z, out) => { out.x = L.x + x * C + z * S; out.y = L.y + y; out.z = L.z - x * S + z * C; return out; };
const base = -Math.PI / 2, angleOf = (i) => ride.angle + (i / WHEEL.n) * TAU, toBottom = (i) => (((base - angleOf(i)) % TAU) + TAU) % TAU;
const say = (label) => useStore.getState().set({ prompt: label && { id: 'wheel:board', label } });

/** Which cabin can stop here next without braking hard? */
export function call() {
  if (ride.mode !== 'idle') return; if (scooter.riding) dismount(); let best = 0, d = 99; for (let i = 0; i < WHEEL.n; i++) { const q = toBottom(i); if (q > 0.16 && q < d) { d = q; best = i; } }
  Object.assign(ride, { mode: 'call', cabin: best }); useStore.getState().notify('Your cabin is on its way down.');
}
export function getOff() { if (ride.mode === 'on') { ride.mode = 'home'; say('Heading down to the deck'); emit('switch'); } }

const ease = (t) => t * t * (3 - 2 * t), HOP = 0.34, p = {}; // HOP: between the cabin's front wall and its awning, sitting already
/** Runs before the player each frame. Returns the wheel's angle. */
export function turn(dt) {
  const q = toBottom(ride.cabin); let want = CRUISE;
  if (ride.mode === 'call' || (ride.mode === 'home' && ride.gone > 0.5)) want = Math.min(ride.mode === 'home' ? 0.5 : 0.24, 0.012 + q * 0.9); else if (ride.mode === 'board' || ride.mode === 'leave') want = 0;
  ride.v += (want - ride.v) * (1 - Math.exp(-(want < ride.v ? 5 : 1.1) * dt)); let step = ride.v * dt;
  if ((ride.mode === 'call' || ride.mode === 'home') && (q < 0.004 || step >= q) && (ride.mode === 'call' || ride.gone > 0.5)) {
    step = q; ride.v = 0; ride.t = 0; if (ride.mode === 'call') { const far = Math.hypot(player.x - places.wheel.anchors.board.p[0], player.z - places.wheel.anchors.board.p[2]) > 2.4 || player.y > L.y + 2; ride.mode = far ? 'idle' : 'board'; if (!far) { ride.from = { x: player.x, y: player.y, z: player.z, yaw: player.yaw }; emit('doorOpen'); } } else { ride.mode = 'leave'; ride.from = null; emit('doorOpen'); }
  }
  ride.angle = (ride.angle + step) % TAU; if (ride.mode === 'on' || ride.mode === 'home') { ride.gone += step; if (ride.mode === 'on' && ride.gone > TAU - 0.9) { ride.mode = 'home'; say('Heading down to the deck'); } }
}
/** Put the player where his cabin is. `seat` is the cabin's seat in world space, `roll` how far the cabin hangs over. */
export function carry(dt, seat, hands, roll) {
  const { mode } = ride; if (mode === 'idle' || mode === 'call') return; ride.t += dt;
  if (mode === 'board') { const k = ease(Math.min(1, ride.t / 1.1)), f = ride.from; player.seat = { x: f.x + (seat.x - f.x) * k, y: f.y + (seat.y - f.y) * k + Math.sin(k * Math.PI) * HOP, z: f.z + (seat.z - f.z) * k, yaw: f.yaw + Math.atan2(Math.sin(L.yaw - f.yaw), Math.cos(L.yaw - f.yaw)) * k, roll: roll * k, sit: k > 0.36, hands: k > 0.85 ? hands : null }; if (ride.t > 1.25) { Object.assign(ride, { mode: 'on', gone: 0, t: 0 }); view.yaw = L.yaw + Math.PI; view.pitch = 0.1; emit('doorClose'); say('Get off at the deck'); } }
  else if (mode === 'leave') { const k = ease(Math.min(1, ride.t / 1.1)), a = places.wheel.anchors.exit.p; Object.assign(p, { x: a[0], y: a[1], z: a[2] }); player.seat = { x: seat.x + (p.x - seat.x) * k, y: seat.y + (p.y - seat.y) * k + Math.sin(k * Math.PI) * HOP * 0.6, z: seat.z + (p.z - seat.z) * k, yaw: L.yaw, roll: roll * (1 - k), sit: k < 0.42, hands: null }; if (ride.t > 1.15) { player.seat = null; Object.assign(player, { ...p, grounded: true, land: 0.5, vx: 0, vy: 0, vz: 0 }); ride.mode = 'idle'; view.yaw = L.yaw + Math.PI; say(null); emit('doorClose'); } }
  else player.seat = { x: seat.x, y: seat.y, z: seat.z, yaw: L.yaw, roll, sit: true, hands };
}
export function reset() { if (ride.mode !== 'idle') { ride.mode = 'idle'; player.seat = null; say(null); } }
