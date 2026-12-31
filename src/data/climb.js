// The Sky Climb: one list that the model builder, the collisions and the game all read, so what you see is what you can stand on.
// Every step winds round the mast in the laboratory yard. Units are metres; x runs along the route, z across it.
import { byId } from './locations.js';

export const MAST = { x: 3.2, z: 3.0, r: 1.15 }, RING = 7;
// [kind, gap from the last edge, rise, length, depth, extras]
const route = [
  // 1. Scaffold: wide, forgiving, teaches jump and pull-up
  ['crate', 0, 0.85, 1.7, 1.7], ['crate', 0.5, 0.85, 1.5, 1.5], ['deck', 1.0, 0.7, 3.0, 2.2], ['deck', 1.7, 0.7, 2.6, 2.0, { shard: 1 }], ['beam', 0.25, 0.1, 4.4, 0.62], ['deck', 0.3, 0.75, 2.4, 2.0], ['deck', 1.2, 1.7, 2.4, 2.2], ['deck', 1.5, 0.75, 3.4, 2.8, { check: 1 }],
  // 2. Drifting stones: smaller, further apart, two of them travel
  ['stone', 1.9, 0.75, 2.4, 2.2], ['stone', 2.2, 0.7, 1.9, 1.8, { shard: 1 }], ['cart', 2.9, 0.35, 2.3, 2.0, { slide: 1.3, period: 7 }], ['stone', 2.9, 0.55, 2.1, 2.0], ['beam', 0.3, 0.3, 5.0, 0.5, { shard: 1 }], ['stone', 0.5, 1.7, 2.3, 2.1], ['stone', 2.5, 0.75, 1.8, 1.7], ['cart', 0.9, 0.25, 2.2, 2.0, { lift: 3.0, period: 8 }], ['deck', 0.9, 3.1, 3.4, 2.8, { check: 1 }],
  // 3. Clockwork: the floor turns, and one arm sweeps it
  ['gear', 1.3, 0.55, 3.8, 3.8, { turn: 0.55 }], ['gear', 1.6, 0.8, 3.2, 3.2, { turn: -0.8, shard: 1 }], ['deck', 1.3, 0.6, 5.2, 2.8, { sweep: 1.5 }], ['beam', 0.4, 0.45, 4.2, 0.46], ['gear', 1.7, 0.75, 3.0, 3.0, { turn: 1.05 }], ['deck', 2.0, 1.75, 2.2, 2.0, { shard: 1 }], ['deck', 1.7, 0.8, 3.4, 2.8, { check: 1 }],
  // 4. Lantern garden: hanging plates, thin beams, the long jumps
  ['swing', 2.6, 0.7, 1.8, 1.8, { slide: 0.35, period: 4.2 }], ['swing', 2.8, 0.8, 1.7, 1.7, { slide: 0.45, period: 3.8, shard: 1 }], ['swing', 2.9, 0.8, 1.6, 1.6, { slide: 0.5, period: 4.6 }], ['beam', 0.7, 0.6, 4.2, 0.42, { shard: 1 }], ['cart', 1.0, 0.2, 2.0, 1.9, { lift: 3.2, period: 7.5 }], ['stone', 1.6, 3.4, 2.0, 1.9], ['deck', 2.9, 1.2, 2.2, 2.0, { shard: 1 }], ['deck', 1.4, 1.75, 2.4, 2.4],
];
const THICK = { crate: 0.85, deck: 0.34, beam: 0.26, stone: 0.7, cart: 0.3, gear: 0.3, swing: 0.2 };

let a = 2.15, y = 0.1, half = 0;
export const steps = route.map(([kind, gap, rise, w, d, more = {}], i) => {
  a += i ? (half + gap + w / 2) / RING : 0; half = w / 2; y += rise;
  const top = more.lift ? y + 0 : y; return { i, kind, w, d, h: THICK[kind], a, x: MAST.x + Math.cos(a) * RING, z: MAST.z + Math.sin(a) * RING, y: top, ry: Math.atan2(-Math.cos(a), -Math.sin(a)), ...more };
});
export const SUMMIT = { x: MAST.x, z: MAST.z, y: y + 1.3, r: 3.7 };

// ---- in world space ----
const L = byId.lab, C = Math.cos(L.yaw), S = Math.sin(L.yaw);
export const place = (x, h, z) => [L.x + x * C + z * S, L.y + h, L.z - x * S + z * C];
export const YAW = L.yaw;
export const moves = (s) => !!(s.slide || s.lift || s.turn);
export const HEIGHT = Math.round(SUMMIT.y);
export const TOTAL_SHARDS = steps.filter((s) => s.shard).length;
