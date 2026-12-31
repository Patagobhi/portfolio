import { Color } from 'three';
import { Kit, MAT, V } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';
import { noise3, fbm3, clamp, lerp, rng } from '../../src/world/math.js';
import { coast, groundHeight } from '../../src/world/terrain.js';

/** Hanging rock below a coastline r(angle). Strata, buttresses, a long broken keel. */
function keel(k, coastR, topY, depth, n, m, seed) {
  const A = new Color(pal.rock), B = new Color(pal.rockLight), D = new Color(pal.rockDark), out = new Color();
  const pt = (i, j) => {
    const t = j / m, a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = coastR(a);
    const prof = (1 - t) ** 0.62 * (1 - 0.12 * Math.sin(t * 9)) + 0.02;
    const but = 1 + (0.24 * fbm3(c * 3 + seed, s * 3, t * 2.5) + 0.12 * noise3(c * 9, s * 9, t * 5 + seed)) * Math.min(1, t * 6);
    const y = topY(a) - 0.05 - t ** 1.25 * depth * (1 + 0.35 * noise3(c * 2.2 + seed, s * 2.2, 3) * t) - (t > 0 ? 0.6 * noise3(c * 7, s * 7, t * 9) : 0);
    return V(c * R * prof * but, y, s * R * prof * but);
  };
  const g = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n }, (_, i) => pt(i, j)));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const q = [g[j][i], g[j][(i + 1) % n], g[j + 1][(i + 1) % n], g[j + 1][i]], c = q[0], t = j / m;
    for (const tr of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      out.copy(A).lerp(B, clamp(0.5 + 0.9 * noise3(c.x * 0.05, c.y * 0.42 + noise3(c.x * 0.1, c.z * 0.1) * 1.2, c.z * 0.05))).lerp(D, clamp(t * 0.9 - 0.1));
      if (j === 0) out.lerp(new Color(pal.moss), 0.75);
      k.poly(tr, [out.r, out.g, out.b], { mat: MAT.stone, uv: tr.map((p) => [(p.x + p.z) * 0.3, p.y * 0.3]) });
    }
  }
}

function islet(seed, R, depth, fill) {
  const k = new Kit(seed), cr = (a) => R * (1 + 0.22 * noise3(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5, 2) + 0.06 * noise3(Math.cos(a) * 6, Math.sin(a) * 6, seed));
  const top = (x, z) => 0.9 * fbm3(x * 0.16 + seed, z * 0.16, 1) * Math.min(1, R / 6) + 0.12 * R * Math.exp(-(x * x + z * z) / (R * R * 0.4));
  keel(k, cr, (a) => top(Math.cos(a) * cr(a), Math.sin(a) * cr(a)), depth, 34, 9, seed);
  const n = 34, m = 6, lo = new Color(pal.grass), hi = new Color(pal.grassTip), c = new Color();
  const p = (i, j) => { const a = (i / n) * 6.28318, r = cr(a) * (j / m); return V(Math.cos(a) * r, top(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r); };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)].reverse(); c.copy(lo).lerp(hi, clamp(0.35 + 0.5 * noise3(q[0].x * 0.6, q[0].z * 0.6, seed)));
    k.poly(j ? q : q.slice(0, 3), [c.r, c.g, c.b], { mat: MAT.leaf });
  }
  fill?.(k, top);
  return k;
}

function mountains() {
  const k = new Kit(9), r = rng(4), A = new Color('#e8a68c'), S = new Color('#7a5a9c'), W = new Color('#ffe3cb'), c = new Color();
  const peaks = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + r.range(-0.08, 0.08), north = Math.max(0, -Math.sin(a)); peaks.push([a, r.range(225, 330), r.range(40, 74) * (0.62 + 0.75 * north), r.range(44, 74)]); }
  for (const [a, d, h, w] of peaks) {
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, s = r() * 90, n = 22, m = 11;
    const pt = (i, j) => { const t = j / m, b = (i / n) * 6.283, ridge = Math.abs(noise3(Math.cos(b) * 2.6 + s, Math.sin(b) * 2.6, t * 1.4)); const rad = w * t ** 0.86 * (0.72 + 0.62 * ridge); return V(cx + Math.cos(b) * rad, -42 + (h + 42) * (1 - t) ** 1.12 + 5 * noise3(Math.cos(b) * 5 + s, Math.sin(b) * 5, t * 7) * Math.min(1, t * 5), cz + Math.sin(b) * rad); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const q = [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)].reverse();
      for (const t of j ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[2]]]) { const y = t[0].y; c.copy(S).lerp(A, clamp((y + 30) / 62)).lerp(W, clamp((y - h * 0.5) / (h * 0.42)) * 0.85); k.poly(t, [c.r, c.g, c.b], { mat: MAT.stone, uv: t.map((e) => [e.x * 0.04, e.y * 0.04]) }); }
    }
  }
  return k;
}

const hut = (k, x, y, z, ry, s = 1) => k.at(x, y, z, (q) => {
  q.stoneWall(3, 1.2, { d: 0.3 }); for (const e of [-1, 1]) q.at(e * 1.5, 0, -1.3, (w) => w.stoneWall(2.6, 1.8), { ry: (e * Math.PI) / 2 });
  q.plankWall(3, 1.9, { c: pal.woodLight }); q.window(0.6, 1.1, 0.7, 0.8, { reach: 4 }); q.block(-0.7, 0, 0.1, 0.8, 1.6, 0.14, { c: pal.woodRed });
  q.at(0, 3.3, -1.3, (w) => w.gable(3.7, 2.1, 1.7));
}, { ry, s });

export const scenery = () => {
  const main = new Kit(3); keel(main, coast, (a) => groundHeight(Math.cos(a) * coast(a), Math.sin(a) * coast(a)), 46, 132, 15, 3);
  return {
    keel: { kit: main, bake: { cell: 0.9, reach: 8, ground: false } },
    mountains: { kit: mountains(), bake: false },
    isletA: { kit: islet(5, 9, 13, (k, t) => { hut(k, 0.5, t(0, 0) - 0.1, 0.8, 0.5, 1.25); k.rock(-4.5, 0.6, 2.5, 1.6); k.rock(4.8, 0.3, -2, 1.1); }), bake: { cell: 0.3, ground: false } },
    isletB: { kit: islet(6, 5.5, 9, (k) => { k.rock(1.8, 0.7, 1, 1.5, { sy: 1.6 }); k.rock(-2, 0.4, -1, 0.9); }), bake: { cell: 0.3, ground: false } },
    isletC: { kit: islet(8, 13, 17, (k, t) => { // observatory ruin
      const y = t(0, 0); k.lathe(0, y - 0.6, 0, [[3.4, 0], [3.3, 2.6], [3.6, 2.8], [3.6, 3.2]], { c: pal.stoneWarm, n: 18 }); k.lathe(0, y + 2.6, 0, [[3.2, 0], [3.1, 1.1], [2.3, 2.3], [1.1, 3.05], [0.02, 3.3]], { c: pal.slate, n: 18, mat: MAT.slate });
      for (let i = 0; i < 6; i++) k.at(0, y + 1, 0, (q) => q.window(0, 0.4, 0.7, 1.1, { reach: 4 }), { ry: i * 1.047 }).at(0, 0, 0, () => {});
      k.log([0, y + 4.2, 0.6], [1.2, y + 6.6, 4], 0.8, { c: pal.brass, mat: MAT.smooth }); k.rock(7, 0.8, 3, 2.2); k.rock(-7.5, 0.6, -2, 1.8); }), bake: { cell: 0.35, ground: false } },
  };
};
