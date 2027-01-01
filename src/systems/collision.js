// Capsule-ish player against flat-topped circles and boxes. Small, predictable and fast enough to run every frame.
import { coast } from '../world/terrain.js';
import { world } from './runtime.js';

export const RADIUS = 0.32, HEIGHT = 1.6, STEP = 0.46;
const CELL = 8, grid = new Map(), key = (i, j) => i * 1000 + j;
const out = { x: 0, z: 0, blocked: false };

/** Put every static collider in a coarse grid so a query only sees its neighbours. */
export function indexColliders(list) {
  grid.clear();
  for (const c of list) {
    const r = c.reach ?? (c.t === 'c' ? c.r : Math.hypot(c.hw, c.hd)); // moving colliders declare how far they reach
    for (let i = Math.floor((c.x - r - 1) / CELL); i <= Math.floor((c.x + r + 1) / CELL); i++) for (let j = Math.floor((c.z - r - 1) / CELL); j <= Math.floor((c.z + r + 1) / CELL); j++) {
      const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c);
    }
  }
}
const none = [];
const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? none;

/** Signed distance on the ground plane, with the push-out direction. */
const sd = { d: 0, nx: 0, nz: 0 };
export function distance(c, x, z) {
  const dx = x - c.x, dz = z - c.z;
  if (c.t === 'c') { const l = Math.hypot(dx, dz) || 1e-5; sd.d = l - c.r; sd.nx = dx / l; sd.nz = dz / l; return sd; }
  const k = Math.cos(c.a), s = Math.sin(c.a), u = dx * k - dz * s, v = dx * s + dz * k, qu = Math.abs(u) - c.hw, qv = Math.abs(v) - c.hd;
  let nu, nv;
  if (qu > 0 && qv > 0) { const l = Math.hypot(qu, qv); sd.d = l; nu = (qu / l) * Math.sign(u); nv = (qv / l) * Math.sign(v); } else if (qu > qv) { sd.d = qu; nu = Math.sign(u) || 1; nv = 0; } else { sd.d = qv; nu = 0; nv = Math.sign(v) || 1; }
  sd.nx = nu * k + nv * s; sd.nz = -nu * s + nv * k;
  return sd;
}

/** Highest surface the feet can stand on at (x, z), given the feet are at height y. */
export function floorAt(x, z, y) {
  let h = world.ground.at(x, z), ride = null;
  for (const c of near(x, z)) if (c.y1 <= y + STEP && c.y1 > h && distance(c, x, z).d < 0.08) h = c.y1;
  for (const m of world.movers) if (m.y <= y + STEP && m.y > h && Math.abs(x - m.x) < (m.reach ?? 3) && m.contains(x, z)) { h = m.y; ride = m; }
  floorAt.ride = ride;
  return h;
}

/** Lowest underside above the head, so a jump stops at a platform instead of passing through it. */
export function ceilingAt(x, z, y) {
  let h = 1e9; for (const c of near(x, z)) if (c.y0 > y + HEIGHT - 0.3 && c.y0 < h && distance(c, x, z).d < 0.12) h = c.y0; return h;
}
/** Something ahead with a top edge within arm's reach and room to stand on it? Returns the height and how far away the edge is. */
const ledge = { y: 0, d: 0, ride: null, x: 0, z: 0 };
export function ledgeAt(x, z, y, yaw, lo = STEP + 0.02, hi = 1.62) {
  const sx = Math.sin(yaw), sz = Math.cos(yaw), px = x + sx * 0.62, pz = z + sz * 0.62; let top = -1e9, from = null, ride = null;
  for (const c of near(px, pz)) if (c.y1 > y + lo && c.y1 < y + hi && c.y1 > top && (c.t === 'c' ? c.r : Math.min(c.hw, c.hd)) > 0.34 && distance(c, px, pz).d < -0.04) { top = c.y1; from = c; }
  for (const m of world.movers) if (m.y > y + lo && m.y < y + hi && m.y > top && m.contains(px, pz)) { top = m.y; from = m; ride = m; }
  if (!from || ceilingAt(px, pz, top) < top + HEIGHT) return null;
  for (const c of near(px, pz)) if (c.y1 > top + 0.3 && c.y0 < top + HEIGHT && distance(c, px, pz).d < RADIUS * 0.8) return null; // a wall stands on the edge
  let d = 0; while (d < 0.62 && !(ride ? ride.contains(x + sx * d, z + sz * d) : distance(from, x + sx * d, z + sz * d).d < 0)) d += 0.04;
  ledge.y = top; ledge.d = d; ledge.ride = ride; ledge.x = x + sx * (d + 0.42); ledge.z = z + sz * (d + 0.42); return ledge;
}

/** Slide out of anything too tall to step onto, and stay on the island. */
export function resolve(x, z, y) {
  out.blocked = false;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const c of near(x, z)) {
      if (c.y1 <= y + STEP || c.y0 >= y + HEIGHT) continue;
      const q = distance(c, x, z);
      if (q.d < RADIUS) { const p = RADIUS - q.d + 1e-4; x += q.nx * p; z += q.nz * p; moved = out.blocked = true; }
    }
    for (const c of world.loose) {
      if (c.off || c.y1 <= y + STEP || c.y0 >= y + HEIGHT || Math.abs(c.x - x) > 2 || Math.abs(c.z - z) > 2) continue;
      const q = distance(c, x, z); if (q.d < RADIUS) { const p = RADIUS - q.d + 1e-4; x += q.nx * p; z += q.nz * p; moved = out.blocked = true; }
    }
    if (!moved) break;
  }
  const r = Math.hypot(x, z);
  if (r > 45) { const lim = coast(Math.atan2(z, x)) - 1.9; if (r > lim) { x *= lim / r; z *= lim / r; out.blocked = true; } }
  out.x = x; out.z = z;
  return out;
}

/** Posts, rails and ropes stop him, but the camera swings past them: pulling in for every post would make it jump. */
const thin = (c) => (c.t === 'c' ? c.r < 0.17 : Math.min(c.hw, c.hd) < 0.06 && c.y1 - c.y0 < 0.4);
/** Can the camera be here? */
export function cameraBlocked(x, y, z) {
  if (y < world.ground.at(x, z) + 0.28) return true;
  for (const c of near(x, z)) if (y > c.y0 && y < c.y1 + 0.1 && !thin(c) && distance(c, x, z).d < 0.22) return true;
  return false;
}
