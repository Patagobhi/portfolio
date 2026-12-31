// Voxel light baker: ambient occlusion + warm lamp light, stored per vertex.
import { clamp } from '../../src/world/math.js';

const DIRS = Array.from({ length: 34 }, (_, i) => { // Fibonacci sphere
  const y = 1 - ((i + 0.5) / 34) * 2, r = Math.sqrt(1 - y * y), t = i * 2.399963;
  return [Math.cos(t) * r, y, Math.sin(t) * r];
});

export function bake(solid, lights, { cell = 0.17, ground = true, reach = 2.4, extra = null, strength = 1 } = {}) {
  const P = solid.p, N = solid.n, count = P.length / 3;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) { const a = i % 3; lo[a] = Math.min(lo[a], P[i]); hi[a] = Math.max(hi[a], P[i]); }
  const dim = lo.map((l, a) => Math.ceil((hi[a] - l) / cell) + 3), org = lo.map((l) => l - cell);
  const grid = new Uint8Array(dim[0] * dim[1] * dim[2]);
  const idx = (x, y, z) => {
    const i = ((x - org[0]) / cell) | 0, j = ((y - org[1]) / cell) | 0, k = ((z - org[2]) / cell) | 0;
    return i < 0 || j < 0 || k < 0 || i >= dim[0] || j >= dim[1] || k >= dim[2] ? -1 : i + dim[0] * (j + dim[1] * k);
  };
  const mark = (p) => {
    for (let t = 0; t < p.length; t += 9) {
      const e1 = [p[t + 3] - p[t], p[t + 4] - p[t + 1], p[t + 5] - p[t + 2]], e2 = [p[t + 6] - p[t], p[t + 7] - p[t + 1], p[t + 8] - p[t + 2]];
      const n = Math.max(1, Math.ceil(Math.max(Math.hypot(...e1), Math.hypot(...e2)) / (cell * 0.7)));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
        const u = a / n, v = b / n, q = idx(p[t] + e1[0] * u + e2[0] * v, p[t + 1] + e1[1] * u + e2[1] * v, p[t + 2] + e1[2] * u + e2[2] * v);
        if (q >= 0) grid[q] = 1;
      }
    }
  };
  mark(P); if (extra) mark(extra);
  const solidAt = (x, y, z) => { const q = idx(x, y, z); return q >= 0 && grid[q]; };

  const ao = new Float32Array(count), light = new Float32Array(count * 3), cache = new Map();
  for (let i = 0; i < count; i++) {
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const key = `${(x * 40) | 0},${(y * 40) | 0},${(z * 40) | 0},${(nx * 6) | 0},${(ny * 6) | 0},${(nz * 6) | 0}`;
    const hit = cache.get(key);
    if (hit !== undefined) { ao[i] = ao[hit]; for (let a = 0; a < 3; a++) light[i * 3 + a] = light[hit * 3 + a]; continue; }
    cache.set(key, i);
    const o = cell * 1.55, ox = x + nx * o, oy = y + ny * o, oz = z + nz * o;
    let occ = 0, tot = 0;
    for (const d of DIRS) {
      const c = d[0] * nx + d[1] * ny + d[2] * nz;
      if (c < 0.08) continue;
      tot += c;
      for (let s = cell; s < reach; s += cell * 1.25) {
        const py = oy + d[1] * s;
        if (ground && py < 0) { occ += c * 0.45 * (1 - s / reach); break; }
        if (solidAt(ox + d[0] * s, py, oz + d[2] * s)) { occ += c * (1 - (s / reach) ** 1.5); break; }
      }
    }
    ao[i] = clamp(1 - (occ / tot) * 1.25 * strength) ** 1.15;
    for (const L of lights) {
      const dx = L.p[0] - ox, dy = L.p[1] - oy, dz = L.p[2] - oz, D = Math.hypot(dx, dy, dz);
      if (D > L.reach) continue;
      const ndl = clamp(((dx * nx + dy * ny + dz * nz) / (D || 1)) * 0.75 + 0.25);
      if (ndl <= 0) continue;
      let vis = 1;
      for (let s = cell; s < D - 0.5; s += cell) if (solidAt(ox + (dx / D) * s, oy + (dy / D) * s, oz + (dz / D) * s)) { vis -= 0.34; if (vis <= 0) break; }
      if (vis <= 0) continue;
      const f = (1 - D / L.reach) ** 2 * ndl * vis * L.power * (1 + 0.9 / (0.5 + D * D));
      for (let a = 0; a < 3; a++) light[i * 3 + a] += L.c[a] * f;
    }
  }
  return { ao, light };
}
