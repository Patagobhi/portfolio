// Deterministic planting. Returns { type: Float32Array of [x, y, z, yaw, scale] } plus colliders for solid things.
import { locations } from '../data/locations.js';
import { rng, noise3 } from './math.js';
import { coast, groundHeight, nearestPath } from './terrain.js';
import { flowers } from './flowers.js';

const ENTRY_LINE = (x, z) => z > 4 && z < 27 && Math.abs(x - 0.6) < 5.2 + (z - 4) * 0.12; // keep the entry shot open

/** Keep the view of every front door open. */
const doorstep = (x, z, pad = 0) => locations.some((l) => { if (!l.foot) return false; const dx = x - l.x, dz = z - l.z, c = Math.cos(l.yaw), s = Math.sin(l.yaw), u = dx * c - dz * s, v = dx * s + dz * c; return v > 0 && v < 21 && Math.abs(u) < 5.4 + pad + v * 0.08; });

export function scatter() {
  const r = rng(2026), out = {}, colliders = [], taken = [];
  const put = (type, x, z, s, yaw = r() * 6.283, sink = 0) => (out[type] ??= []).push(x, groundHeight(x, z) - sink, z, yaw, s);
  const free = (x, z, pad) => taken.every((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (t[2] + pad) ** 2);
  const siteGap = (x, z) => Math.min(...locations.map((l) => Math.hypot(x - l.x, z - l.z) - l.radius));
  const spot = (max = 60) => { const a = r() * 6.283, q = Math.sqrt(r()) * max; return [Math.cos(a) * q, Math.sin(a) * q, a, q]; };
  const tree = (x, z, type, s) => {
    if (doorstep(x, z, 1)) return;
    put(type, x, z, s, undefined, 0.12); taken.push([x, z, 1.5 * s]);
    const y = groundHeight(x, z); colliders.push({ t: 'c', x, z, r: 0.35 * s, y0: y - 1, y1: y + 4 * s });
  };
  const boulder = (x, z, type, s) => {
    if (doorstep(x, z)) return;
    const top = groundHeight(x, z), low = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => groundHeight(x + Math.sin(i * 0.785) * s * 0.85, z + Math.cos(i * 0.785) * s * 0.85))), sink = 0.1 * s + Math.min(top - low, 0.7 * s);
    put(type, x, z, s, undefined, sink); taken.push([x, z, s * 1.05]);
    const y = top - sink + 0.1 * s; colliders.push({ t: 'c', x, z, r: s * { rockA: 1, rockB: 0.9, rockC: 0.98 }[type], y0: y - 1, y1: y + s * { rockA: 0.72, rockB: 1.25, rockC: 0.55 }[type] });
  };

  // Hand-placed: they frame the entry shot and the views between places
  for (const [x, z, t, s] of [
    [-7.8, 12.6, 'pineB', 1.05], [-10.8, 9.4, 'pineA', 1.15], [-12.6, 14.2, 'pineC', 1.2], [10.8, 11.2, 'crimson', 1.12], [13.6, 7.8, 'pineA', 1.0], [14.8, 13.4, 'pineC', 1.25],
    [-11.8, -4.4, 'magenta', 1.12], [12.8, -4.8, 'ember', 1.15], [-34, -22, 'pineB', 1.35], [-31, -28, 'pineA', 1.3], [-14.5, -28.5, 'pineB', 1.2], [-12, -21, 'crimson', 1.0],
    [13.5, -27, 'pineA', 1.25], [35, -25, 'pineB', 1.4], [32.5, -29.5, 'magenta', 1.25], [-13, -44, 'pineB', 1.3], [15, -46, 'pineA', 1.35], [12.2, -39, 'crimson', 1.15], [-11.5, -38, 'ember', 1.1],
  ]) tree(x, z, t, s);
  for (const [x, z, t, s] of [[-6.2, 14.6, 'rockA', 0.9], [8.6, 13.2, 'rockC', 1.1], [9.4, 14.2, 'rockB', 0.7], [-9.5, -31, 'rockB', 1.9], [8.4, -33, 'rockA', 1.8], [-10, -52, 'rockB', 2.3], [12, -53, 'rockB', 2.0]]) boulder(x, z, t, s);

  const kinds = ['pineA', 'pineB', 'pineC', 'pineA', 'pineB', 'crimson', 'magenta', 'ember'];
  for (let i = 0, n = 0; i < 1500 && n < 105; i++) {
    const [x, z, a, q] = spot(61);
    const grove = noise3(x * 0.05 + 2, z * 0.05, 6);
    if (grove < -0.12 || q > coast(a) - 3.2 || siteGap(x, z) < 1.8 || nearestPath(x, z).d < 3.1 || ENTRY_LINE(x, z) || !free(x, z, 1.7)) continue;
    const warm = noise3(x * 0.07, z * 0.07 + 40, 3) > 0.15;
    tree(x, z, warm ? r.pick(kinds.slice(4)) : r.pick(kinds.slice(0, 5)), r.range(0.8, 1.35)); n++;
  }
  for (let i = 0, n = 0; i < 700 && n < 46; i++) {
    const [x, z, a, q] = spot(62); const edge = q > coast(a) - 6;
    if (q > coast(a) - 1.2 || siteGap(x, z) < 1 || nearestPath(x, z).d < 2.7 || ENTRY_LINE(x, z) || !free(x, z, 0.8) || (!edge && r() > 0.35)) continue;
    boulder(x, z, r.pick(['rockA', 'rockB', 'rockC']), r.range(0.45, edge ? 1.8 : 1.1)); n++;
  }
  const small = (type, count, sMin, sMax, near, clump = 0.05) => {
    for (let i = 0, n = 0; i < count * 14 && n < count; i++) {
      const [x, z, a, q] = spot(60); const p = nearestPath(x, z).d, g = siteGap(x, z);
      if (q > coast(a) - 1.8 || g < -0.6 || p < 1.75 || !free(x, z, 0.1) || (near && Math.min(p - 1.7, Math.max(0, g + 1)) > 5 && r() > 0.25) || noise3(x * 0.16 + sMin * 50, z * 0.16, type.length) < clump) continue;
      put(type, x, z, r.range(sMin, sMax), undefined, 0.03); n++;
    }
  };
  small('bushTeal', 70, 0.7, 1.35, false); small('bushRed', 46, 0.65, 1.2, true);
  small('mushrooms', 48, 0.8, 1.5, false, 0.2);
  const trees = [], rocks = []; for (const [type, v] of Object.entries(out)) if (/rock/.test(type)) for (let i = 0; i < v.length; i += 5) rocks.push([v[i], v[i + 2], v[i + 4] * 0.9]); else if (!/bush|mush/.test(type)) for (let i = 0; i < v.length; i += 5) trees.push([v[i], v[i + 2], v[i + 4] * 0.35]);
  Object.assign(out, flowers(trees, rocks));
  return { instances: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, new Float32Array(v)])), colliders };
}

/** Flagstones along the paths. */
export function flagstones(lines) {
  const r = rng(77), out = { slabA: [], slabB: [] };
  for (const L of lines) for (let d = 2; d < L.len - 2; d += 0.62) {
    let i = 0; while (L.cum[i + 1] < d) i++;
    const t = (d - L.cum[i]) / (L.cum[i + 1] - L.cum[i]), a = L.pts[i], b = L.pts[i + 1], nx = -(b[1] - a[1]), nz = b[0] - a[0], n = Math.hypot(nx, nz);
    for (const s of [-0.95, -0.32, 0.32, 0.95]) {
      if (r() < (Math.abs(s) > 0.5 ? 0.34 : 0.1)) continue;
      const o = s + r.range(-0.12, 0.12), x = a[0] + (b[0] - a[0]) * t + (nx / n) * o + r.range(-0.1, 0.1), z = a[1] + (b[1] - a[1]) * t + (nz / n) * o + r.range(-0.1, 0.1);
      if (locations.some((l) => Math.hypot(x - l.x, z - l.z) < { plaza: 5.6, studio: 6, arcade: 6, lab: 9.5, hall: 6.5, tower: 7.5, wheel: 8.6 }[l.id])) continue;
      out[r() < 0.5 ? 'slabA' : 'slabB'].push(x, groundHeight(x, z) - 0.035, z, r() * 6.283, r.range(0.55, 0.78));
    }
  }
  return { slabA: new Float32Array(out.slabA), slabB: new Float32Array(out.slabB) };
}
