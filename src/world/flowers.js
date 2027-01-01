// Where the wild flowers grow. Each kind has ground it likes, spreads from a few seed plants in loose uneven drifts, and throws the odd one further out.
// Returns { kind: [x, y, z, yaw, scale, ...] }. Everything comes from one seed, so the meadow is the same on every visit.
import { locations } from '../data/locations.js';
import { clamp, noise3, rng, smooth } from './math.js';
import { coast, groundHeight, nearestPath, pathMask } from './terrain.js';

const band = (v, a, b, c, d) => smooth(a, b, v) * (1 - smooth(c, d, v));
const KINDS = [ // models and how often, plants, plants in a drift, how far it spreads (m), sizes, what it likes: p = metres to the path, t = to a tree, r = to a rock, e = to the coast
  { of: [['daisyA', 0.4], ['daisyB', 0.25], ['daisyC', 0.35]], n: 460, drift: [3, 13], spread: 1.5, size: [0.78, 1.16], like: (p, t) => band(p, 1.7, 2.3, 5, 11) * smooth(0.8, 2, t) + 0.08 },
  { of: [['cupsA', 0.55], ['cupsB', 0.45]], n: 400, drift: [4, 16], spread: 1.2, size: [0.8, 1.25], like: (p, t, r, e) => Math.max(band(p, 1.6, 1.9, 3, 5), band(e, 2, 3.5, 7, 11) * 0.8) },
  { of: [['cosmosA', 0.5], ['cosmosB', 0.5]], n: 260, drift: [2, 8], spread: 1.5, size: [0.74, 1.08], like: (p, t) => smooth(2.2, 3.6, p) * smooth(1.6, 3.5, t) },
  { of: [['poppyA', 0.45], ['poppyB', 0.55]], n: 300, drift: [2, 10], spread: 1.7, size: [0.78, 1.14], like: (p, t, r, e, warm) => smooth(1.9, 3, p) * smooth(1.2, 2.6, t) * (0.25 + 0.75 * smooth(-0.1, 0.35, warm)) },
  { of: [['lupinA', 0.45], ['lupinB', 0.55]], n: 180, drift: [2, 6], spread: 1.0, size: [0.72, 1.12], like: (p, t, r) => smooth(2.2, 3.2, p) * Math.max(band(t, 0.9, 1.7, 3.5, 6), band(r, 0.3, 0.7, 1.8, 3.5)) },
  { of: [['bellsA', 0.5], ['bellsB', 0.5]], n: 220, drift: [3, 9], spread: 0.8, size: [0.78, 1.2], like: (p, t, r) => smooth(1.8, 2.4, p) * Math.max(band(t, 0.5, 0.9, 2.2, 4), band(r, 0.1, 0.4, 1.4, 2.6)) },
];
/** Seed plants set by hand where the title picture and the first steps look: [x, z, kind]. */
const PLACED = [[-2.9, 16.6, 4], [-3.6, 15.8, 0], [-4.3, 17.1, 3], [-2.5, 14.9, 1], [4.4, 16.5, 3], [5.2, 15.6, 2], [3.5, 15.0, 0], [5.9, 17.0, 0], [-4.9, 14.9, 2], [6.2, 14.3, 5]];

export function flowers(trees, rocks) {
  const r = rng(411), out = {}, CELL = 0.5, grid = new Map(), key = (i, j) => i * 4096 + j;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r() * 0.999)) * Math.cos(r() * 6.283);
  const gap = (list, x, z) => { let d = 99; for (const q of list) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - q[2]); return d; };
  const roomFor = (x, z, own) => { const i = Math.floor(x / CELL) + 2048, j = Math.floor(z / CELL) + 2048; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of grid.get(key(i + a, j + b)) ?? []) if (Math.hypot(x - q[0], z - q[1]) < own + q[2]) return false; return true; };
  const canGrow = (x, z) => {
    const q = Math.hypot(x, z); if (q > 61 || locations.some((l) => Math.hypot(x - l.x, z - l.z) < l.radius - 0.4) || gap(trees, x, z) < 0.25 || gap(rocks, x, z) < 0.02 || q > coast(Math.atan2(z, x)) - 1.9 || nearestPath(x, z).d < 1.5 || pathMask(x, z) > 0.3) return false; // cheapest questions first
    return Math.abs(groundHeight(x + 0.3, z) - groundHeight(x - 0.3, z)) + Math.abs(groundHeight(x, z + 0.3) - groundHeight(x, z - 0.3)) < 0.55;
  };
  const plant = (k, x, z, young) => {
    const own = 0.09 + 0.1 * k.size[1]; if (!canGrow(x, z) || !roomFor(x, z, own)) return false;
    let pick = r(), type = k.of[0][0]; for (const [name, w] of k.of) { if (pick < w) { type = name; break; } pick -= w; }
    const s = (k.size[0] + (k.size[1] - k.size[0]) * r() ** 0.8) * (1 - 0.28 * young * r());
    (out[type] ??= []).push(x, groundHeight(x, z) - 0.012, z, r() * 6.283, s);
    const c = key(Math.floor(x / CELL) + 2048, Math.floor(z / CELL) + 2048); if (!grid.has(c)) grid.set(c, []); grid.get(c).push([x, z, own]); return true;
  };
  const drift = (k, x, z) => { // an uneven patch, longer one way, thinning out towards its edge with younger plants
    const m = Math.round(k.drift[0] + (k.drift[1] - k.drift[0]) * r() ** 1.8), a = r() * 6.283, ca = Math.cos(a), sa = Math.sin(a), long = k.spread * r.range(0.8, 1.5), wide = k.spread * r.range(0.35, 0.8); let n = 0;
    for (let i = 0, t = 0; i < m && t < m * 4; t++) { const far = r() < 0.12 ? 2.6 : 1, u = gauss() * long * 0.6 * far, v = gauss() * wide * 0.6 * far; if (plant(k, x + ca * u - sa * v, z + sa * u + ca * v, clamp(Math.hypot(u, v) / (long * 1.2)))) { n++; i++; } }
    return n;
  };
  const count = KINDS.map(() => 0);
  for (const [x, z, i] of PLACED) count[i] += drift(KINDS[i], x, z);
  KINDS.forEach((k, i) => {
    for (let t = 0; t < 9000 && count[i] < k.n; t++) {
      const a = r() * 6.283, q = Math.sqrt(r()) * 60, x = Math.cos(a) * q, z = Math.sin(a) * q, taste = smooth(-0.35, 0.3, noise3(x * 0.09 + i * 17, z * 0.09 - i * 9, 5)), dice = r(); if (dice >= taste) continue;
      const like = k.like(nearestPath(x, z).d, gap(trees, x, z), gap(rocks, x, z), coast(a) - q, noise3(x * 0.07, z * 0.07 + 40, 3)) * taste;
      if (dice < like) count[i] += r() < 0.3 ? +plant(k, x, z, 0.3) : drift(k, x, z);
    }
  });
  return out;
}
