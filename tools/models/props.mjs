// Small props shared by every place.
import { MAT, V } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';
export const stoneDisc = (k, r, h = 0.3, c = pal.stone) => {
  k.lathe(0, -0.5, 0, [[r + 0.12, 0], [r + 0.1, 0.45 + h], [r - 0.02, 0.5 + h]], { n: 40, c: pal.stone, wobble: 0.01 });
  const rings = Math.round(r / 0.8);
  for (let i = 0; i < rings; i++) {
    const r0 = (r * i) / rings, r1 = (r * (i + 1)) / rings - 0.035, n = Math.max(5, Math.round((r1 * 6.283) / 1.05)), off = k.r();
    for (let j = 0; j < n; j++) {
      const a0 = ((j + off) / n) * 6.283, a1 = ((j + off + 1) / n) * 6.283 - 0.035 / Math.max(r1, 0.4), am = (a0 + a1) / 2, y = h + k.r.range(-0.012, 0.022);
      const p = (a, q) => V(Math.sin(a) * q, y, Math.cos(a) * q);
      k.poly([p(a0, r0), p(a0, r1), p(am, r1 * 1.01), p(a1, r1), p(a1, r0)], k.color([c, pal.stoneWarm, pal.stone, pal.path], 0.1), { mat: MAT.stone });
    }
  }
};
export const barrel = (k, x, z, s = 1) => k.at(x, 0, z, (q) => { // bellied staves, hoops that follow the belly, a recessed lid and a bung
  const R = (y) => 0.265 + 0.1 * Math.sin((y / 0.86) * Math.PI) ** 0.8, n = 14; for (let i = 0; i < n; i++) { const a0 = (i / n) * 6.283 + 0.012, a1 = ((i + 1) / n) * 6.283 - 0.012, c = q.color([pal.wood, pal.wood, '#8a4a3a'], 0.09); for (let j = 0; j < 6; j++) { const y0 = (j / 6) * 0.86, y1 = ((j + 1) / 6) * 0.86, P = (a, y) => V(Math.sin(a) * R(y), y, Math.cos(a) * R(y)); q.poly([P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1)], c, { mat: MAT.wood, uv: [[y0, a0], [y0, a1], [y1, a1], [y1, a0]] }); } }
  q.lathe(0, 0, 0, [[0.262, 0.86], [0.225, 0.86], [0.225, 0.81], [0.001, 0.81]], { n, c: pal.woodLight, mat: MAT.wood }); q.lathe(0, 0, 0, [[0.255, 0.02], [0.355, 0.43], [0.255, 0.84]], { n: 12, c: '#3a1c2a', mat: MAT.wood });
  for (const y of [0.09, 0.27, 0.59, 0.77]) q.lathe(0, y, 0, [[R(y - 0.028) + 0.004, -0.028], [R(y - 0.028) + 0.018, -0.026], [R(y + 0.028) + 0.018, 0.026], [R(y + 0.028) + 0.004, 0.028]], { n: 20, c: pal.iron, mat: MAT.smooth }); q.sphere(0, 0.43, 0.37, 0.035, { c: pal.woodLight, rings: 4, n: 8 }); q.collide(0, 0, 0.38, 0.85); }, { s, ry: x });
export const crate = (k, x, y, z, s, ry = 0) => k.at(x, y, z, (q) => { q.block(0, 0.02, 0, s * 0.92, s * 0.94, s * 0.92, { c: pal.wood, mat: MAT.wood }); for (const a of [0, 1.5708, 3.1416, 4.7124]) q.at(0, 0, 0, (e) => { const h = s / 2; for (const t of [-1, 1]) { e.beam([t * h * 0.88, 0, h], [t * h * 0.88, s, h], 0.13 * s, 0.09 * s, { c: pal.woodLight, seg: 1, up: [0, 0, 1] }); } e.beam([-h, 0.09 * s, h], [h, 0.09 * s, h], 0.09 * s, 0.14 * s, { c: pal.woodLight, seg: 1 }).beam([-h, 0.91 * s, h], [h, 0.91 * s, h], 0.09 * s, 0.14 * s, { c: pal.woodLight, seg: 1 }).beam([-h * 0.8, 0.14 * s, h * 0.97], [h * 0.8, 0.86 * s, h * 0.97], 0.05 * s, 0.12 * s, { c: pal.woodLight, seg: 1 }); }, { ry: a }); q.collideBox(0, 0, s, s, s); }, { ry });
export const bench = (k, x, z, ry) => k.at(x, 0, z, (q) => { // stone feet, a split-log seat worn along the front, a slatted back on two raked posts, iron straps
  const T = { c: pal.woodLight, chamfer: 0.24 }, iron = { c: pal.iron ?? '#2c2b45', mat: MAT.smooth };
  for (const e of [-0.72, 0.72]) { q.block(e, 0, 0.02, 0.3, 0.1, 0.52, { c: pal.rockDark, mat: MAT.stone, chamfer: 0.3 }).block(e, 0.1, 0.02, 0.21, 0.33, 0.4, { c: pal.stone, mat: MAT.stone, chamfer: 0.26 }); q.beam([e, 0.3, -0.2], [e, 1.02, -0.36], 0.11, 0.09, { c: pal.woodDark ?? pal.wood, chamfer: 0.24 }); q.beam([e, 0.545, 0.27], [e, 0.545, -0.27], 0.055, 0.014, iron); for (const z of [0.2, -0.14]) q.sphere(e, 0.555, z, 0.016, { c: pal.brass, mat: MAT.smooth }); }
  q.beam([-1.02, 0.485, 0.17], [1.02, 0.485, 0.17], 0.2, 0.1, { ...T, bow: 0.012 }).beam([-0.98, 0.485, -0.045], [1.0, 0.485, -0.045], 0.19, 0.1, { ...T, c: pal.wood }).beam([-1.0, 0.485, -0.235], [0.97, 0.485, -0.235], 0.14, 0.09, T);
  q.beam([-0.98, 0.74, -0.25], [0.98, 0.74, -0.25], 0.045, 0.13, { ...T, c: pal.wood }).beam([-1.0, 0.93, -0.292], [1.0, 0.93, -0.292], 0.05, 0.15, { ...T, bow: 0.03, bowDir: null });
  q.collideBox(0, 0, 2, 0.6, 0.54); q.collideBox(0, -0.28, 2, 0.1, 1.0);
}, { ry });
export const planter = (k, x, z, w = 1.5) => k.at(x, 0, z, (q) => { // a slatted trough on feet, soil inside, something actually planted in it
  const T = { c: [pal.wood, pal.woodLight, pal.wood], bow: 0, wobble: 0.03, seg: 2 }; for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) { q.beam([-w / 2, 0.115 + i * 0.13, e * 0.235], [w / 2, 0.115 + i * 0.13, e * 0.235], 0.045, 0.12, T); q.beam([e * (w / 2 - 0.02), 0.115 + i * 0.13, -0.22], [e * (w / 2 - 0.02), 0.115 + i * 0.13, 0.22], 0.045, 0.12, { ...T, seg: 1 }); } for (const z of [-1, 1]) q.beam([e * (w / 2 - 0.02), -0.05, z * 0.25], [e * (w / 2 - 0.02), 0.46, z * 0.25], 0.085, 0.085, { c: pal.woodDark, bow: 0, seg: 1 }); }
  q.beam([-w / 2, 0.36, 0], [w / 2, 0.36, 0], 0.44, 0.04, { c: '#4a2a3a', mat: MAT.leaf, bow: 0, seg: 2 }); q.blooms(-w / 2 + 0.08, w / 2 - 0.08, 0.38, 0.15, Math.round(w * 13)); q.collideBox(0, 0, w, 0.5, 0.45); });
export const bunting = (k, a, b, sag, n = 9) => { const at = (t) => V(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t); const cols = [pal.cloth, pal.emberHot, '#2fb3a8', pal.magenta, pal.clothAlt]; for (let i = 0; i < n; i++) k.beam(at(i / n), at((i + 1) / n), 0.025, 0.025, { c: pal.woodDark, seg: 1, caps: false }); const d = V(b[0] - a[0], 0, b[2] - a[2]).normalize(); for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n), w = 0.17; const q = [p.clone().addScaledVector(d, -w), p.clone().add(V(0, -0.42, 0)), p.clone().addScaledVector(d, w)], c = k.color(cols[i % 5], 0.04); k.poly(q, c, { mat: MAT.smooth }); k.poly([...q].reverse(), c, { mat: MAT.smooth }); } };
