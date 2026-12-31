// The island as a function. Collision, grass, scatter, the terrain mesh and the asset pipeline all call groundHeight().
import { locations, paths, byId } from '../data/locations.js';
import { clamp, lerp, smooth, noise3, fbm3 } from './math.js';

export const ISLAND_R = 62;
export const WORLD_HALF = 72; // half-size of the square covered by the ground maps

/** Radius of the coastline in a given direction. */
export function coast(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return ISLAND_R + 5 * noise3(c * 1.6 + 5, s * 1.6 + 9, 2) + 2.2 * noise3(c * 5 + 1, s * 5, 7) + 0.7 * noise3(c * 17, s * 17, 3);
}

// Catmull-Rom sampled polylines, with heights
const lines = paths.map(({ a, b, via }) => {
  const A = byId[a], B = byId[b];
  const pts = [[A.x, A.z], ...via, [B.x, B.z]];
  const P = (i) => pts[clamp(i, 0, pts.length - 1)];
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < 9; k++) {
      const t = k / 9, [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t ** 3)));
    }
  }
  out.push([B.x, B.z]);
  let len = 0;
  const cum = out.map((p, i) => (len += i ? Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) : 0));
  const pad = (r) => (r * 0.86) / len;
  return { pts: out, cum, len, h: (t) => lerp(A.y, B.y, smooth(pad(A.radius), 1 - pad(B.radius), t)) };
});
export const pathLines = lines;

const hit = { d: 1e9, h: 0 };
/** Nearest path: distance and the height the path wants there. */
export function nearestPath(x, z) {
  hit.d = 1e9; hit.h = 0;
  for (const L of lines) {
    const p = L.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const ax = p[i][0], az = p[i][1], bx = p[i + 1][0] - ax, bz = p[i + 1][1] - az;
      const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz));
      const d = Math.hypot(x - ax - bx * t, z - az - bz * t);
      if (d < hit.d) { hit.d = d; hit.h = L.h(lerp(L.cum[i], L.cum[i + 1], t) / L.len); }
    }
  }
  return hit;
}

/** 0 on grass, 1 on trodden stone. */
export function pathMask(x, z) {
  const edge = noise3(x * 0.55, z * 0.55, 4) * 0.45 + noise3(x * 1.7, z * 1.7, 8) * 0.2;
  let m = smooth(1.95, 1.05, nearestPath(x, z).d + edge);
  for (const l of locations) {
    const r = l.radius * (l.id === 'plaza' ? 0.62 : 0.56);
    m = Math.max(m, smooth(r + 1, r - 0.6, Math.hypot(x - l.x, z - l.z) + edge * 1.6));
  }
  // under a building nothing grows, right out to its corners
  for (const l of locations) if (l.foot) { const dx = x - l.x, dz = z - l.z, c = Math.cos(l.yaw), s = Math.sin(l.yaw); m = Math.max(m, smooth(0.9, 0.1, Math.max(Math.abs(dx * c - dz * s) - l.foot[0], Math.abs(dx * s + dz * c - (l.foot[2] ?? 0)) - l.foot[1]) + edge * 0.5)); }
  return m;
}

export function groundHeight(x, z) {
  let h = 1.0 * noise3(x * 0.045 + 3, z * 0.045, 1) + 0.55 * noise3(x * 0.11, z * 0.11 + 9, 5) + 0.35;
  // land rises toward the north so the tower crowns the skyline
  h += smooth(-20, -60, z) * 3.4;
  const p = nearestPath(x, z);
  h = lerp(h, p.h, smooth(6.2, 1.6, p.d));
  for (const l of locations) {
    const d = Math.hypot(x - l.x, z - l.z);
    const outer = l.id === 'tower' ? l.radius + 4.6 : l.radius + 6.5;
    if (d < outer) {
      const w = smooth(outer, l.radius - 0.6, d);
      // keep the tower's approach ramp walkable: the path wins over the cliff
      h = lerp(h, l.y, l.id === 'tower' ? w * (1 - smooth(5.5, 1.8, p.d) * smooth(l.radius - 2, l.radius + 1, d)) : w);
    }
  }
  const r = Math.hypot(x, z);
  if (r > 50) {
    const c = coast(Math.atan2(z, x));
    h += smooth(c - 9, c - 3, r) * 0.5 - smooth(c - 2.4, c + 0.4, r) * 1.7;
  }
  return h;
}

export function groundNormal(x, z, out, e = 0.35) {
  out.x = groundHeight(x - e, z) - groundHeight(x + e, z);
  out.y = 2 * e;
  out.z = groundHeight(x, z - e) - groundHeight(x, z + e);
  const l = Math.hypot(out.x, out.y, out.z);
  out.x /= l; out.y /= l; out.z /= l;
  return out;
}
export { fbm3 };
