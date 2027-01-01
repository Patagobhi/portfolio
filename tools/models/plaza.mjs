// The heart of the island: the fountain, the About Me kiosk and the signpost. The water itself lives in src/scenes/Fountain.jsx.
import { Kit, MAT, V } from '../lib/kit.mjs';
import { letters } from '../lib/letters.mjs';
import { pal } from '../../src/world/palette.js';
import { byId } from '../../src/data/locations.js';
import { FOUNTAIN as FT } from '../../src/data/fountain.js';
import { stoneDisc, barrel, crate, bench, planter, bunting } from './props.mjs';

const S = { mat: MAT.smooth, bow: 0, seg: 1, wobble: 0.01 };
export function plaza() {
  const k = new Kit(101);
  k.at(0, -0.02, 0, (q) => stoneDisc(q, 5.8, 0.06, pal.pathLight));
  // ---- fountain: carved basin, two bowls and a crystal that keeps the light
  const B = FT.basin, M = FT.mid, T = FT.top;
  k.lathe(0, 0, 0, [[B.r + 0.62, 0], [B.r + 0.6, 0.14], [B.r + 0.34, 0.2], [B.r + 0.3, 0.42], [B.r + 0.42, 0.5], [B.r + 0.42, 0.62], [B.r + 0.06, 0.64], [B.r, 0.56], [B.r - 0.05, 0.08], [0.001, 0.05]], { n: 40, c: '#d8b9ae', colors: [null, null, null, '#b99cb4', null, '#ecd2bf', '#ecd2bf', '#4f9fae', '#2f8198'] });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; k.at(Math.sin(a) * (B.r + 0.36), 0.18, Math.cos(a) * (B.r + 0.36), (q) => q.beam([0, 0, 0], [0, 0.32, 0], 0.16, 0.14, { c: '#ecd2bf', mat: MAT.stone, bow: 0, seg: 1, up: [0, 0, 1] }), { ry: a }); }
  // carved stonework: a coping of separate blocks, a panel between every pair of pilasters, petals under both bowls
  const wedge = (n, r0, r1, y0, y1, c, gap = 0.012) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * 6.283 + gap / r0, a1 = ((i + 1) / n) * 6.283 - gap / r0, m = (a0 + a1) / 2, col = k.color(c, 0.05), P = (a, r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r), e = 0.022; const O = { mat: MAT.stone };
    for (const [p, q] of [[a0, m], [m, a1]]) { k.poly([P(p, r1 - e, y1), P(q, r1 - e, y1), P(q, r0 + e, y1), P(p, r0 + e, y1)], col, O); k.poly([P(p, r1, y1 - e), P(q, r1, y1 - e), P(q, r1 - e, y1), P(p, r1 - e, y1)], col.map((v) => v * 1.12), O); k.poly([P(p, r1, y0), P(q, r1, y0), P(q, r1, y1 - e), P(p, r1, y1 - e)], col, O); k.poly([P(q, r0, y0), P(p, r0, y0), P(p, r0, y1 - e), P(q, r0, y1 - e)], col, O); k.poly([P(q, r0, y1 - e), P(p, r0, y1 - e), P(p, r0 + e, y1), P(q, r0 + e, y1)], col.map((v) => v * 1.12), O); } } };
  wedge(24, B.r + 0.03, B.r + 0.46, 0.5, 0.655, ['#ecd2bf', '#e4c6b6', '#f0dac8']); wedge(28, B.r + 0.36, B.r + 0.68, -0.02, 0.165, ['#d8b9ae', '#cfaea8', '#dfc2b4']);
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * 6.283; k.at(Math.sin(a) * (B.r + 0.325), 0.335, Math.cos(a) * (B.r + 0.325), (q) => { const w = (B.r * 6.283) / 16 - 0.34; for (const y of [-0.095, 0.095]) q.beam([-w / 2, y, 0], [w / 2, y, 0], 0.03, 0.022, { c: '#ecd2bf', mat: MAT.stone, bow: 0, seg: 1, wobble: 0 }); for (const x of [-1, 1]) q.beam([x * w / 2, -0.1, 0], [x * w / 2, 0.1, 0], 0.022, 0.03, { c: '#ecd2bf', mat: MAT.stone, bow: 0, seg: 1, wobble: 0, up: [0, 0, 1] }); q.at(0, 0, 0.03, (d) => { d.beam([0, 0, -0.05], [0, 0, 0], 0.19, 0.19, { c: '#dfc2b4', mat: MAT.stone, round: 14, bow: 0, seg: 1, wobble: 0 }); for (let j = 0; j < 8; j++) { const b = j * 0.7854; d.poly([V(0, 0, 0.022), V(Math.cos(b - 0.3) * 0.055, Math.sin(b - 0.3) * 0.055, 0.012), V(Math.cos(b) * 0.082, Math.sin(b) * 0.082, 0.004), V(Math.cos(b + 0.3) * 0.055, Math.sin(b + 0.3) * 0.055, 0.012)], d.color('#ecd2bf', 0.03), { mat: MAT.stone }); } }); }, { ry: a }); }
  const petals = (n, r0, y0, r1, y1, w, c) => { for (let i = 0; i < n; i++) k.at(0, 0, 0, (q) => { for (let j = 0; j < 4; j++) { const f = (t) => [0, y0 + (y1 - y0) * t ** 1.5 - 0.012, r0 + (r1 - r0) * t], g = (t) => w * (0.35 + 0.85 * Math.sin(Math.min(1, t * 0.8 + 0.12) * 2.6)); q.beam(f(j / 4), f((j + 1) / 4), g((j + 0.5) / 4), 0.045, { c, mat: MAT.stone, bow: 0, seg: 1, wobble: 0, chamfer: 0.45, caps: j === 3 }); } }, { ry: (i / n) * 6.283 }); };
  petals(18, 0.5, M.y - 0.31, M.r + 0.03, M.y - 0.015, 0.2, '#e4c6b6'); petals(12, 0.2, T.y - 0.2, T.r + 0.01, T.y + 0.02, 0.13, '#e4c6b6');
  for (let i = 0; i < 8; i++) k.at(0, 0, 0, (q) => { q.beam([0, 0.42, 0.44], [0, 0.98, 0.34], 0.07, 0.05, { c: '#ecd2bf', mat: MAT.stone, bow: 0.08, seg: 3, chamfer: 0.4 }); q.at(0, 0.28, 0.72, (l) => l.sphere(0, 0, 0, 0.07, { c: '#ecd2bf', mat: MAT.stone, rings: 5, n: 8 })); }, { ry: i * 0.7854 }); for (const [y, r] of [[1.02, 0.36], [0.38, 0.52]]) k.torus(0, y, 0, r, 0.028, { c: pal.brass, n: 28, k: 6 });
  k.torus(0, 0.665, 0, B.r + 0.24, 0.022, { c: pal.brass, n: 56, k: 5 });
  k.lathe(0, 0.05, 0, [[0.95, 0], [0.9, 0.2], [0.5, 0.34], [0.36, 0.6], [0.42, 0.82], [0.32, 1.0], [0.34, 1.12]], { n: 24, c: '#d8b9ae' });
  k.lathe(0, 0, 0, [[0.3, M.y - 0.34], [0.8, M.y - 0.24], [M.r + 0.06, M.y - 0.03], [M.r + 0.1, M.y + 0.05], [M.r + 0.02, M.y + 0.07], [M.r - 0.06, M.y - 0.03], [0.001, M.y - 0.12]], { n: 32, c: '#ecd2bf', colors: [null, null, null, null, '#6fb3bd', '#3b8ea3'] }); k.torus(0, M.y + 0.02, 0, M.r + 0.1, 0.03, { c: pal.brass, n: 40, k: 5 });
  k.lathe(0, M.y - 0.12, 0, [[0.26, 0], [0.17, 0.16], [0.14, 0.42], [0.2, 0.56]], { n: 16, c: '#d8b9ae' }); k.lathe(0, 0, 0, [[0.14, T.y - 0.22], [0.4, T.y - 0.12], [T.r + 0.04, T.y + 0.03], [T.r, T.y + 0.05], [T.r - 0.06, T.y - 0.02], [0.001, T.y - 0.06]], { n: 24, c: '#ecd2bf', colors: [null, null, null, '#6fb3bd', '#3b8ea3'] });
  k.lathe(0, T.y - 0.05, 0, [[0.1, 0], [0.07, 0.18], [0.13, 0.26], [0.001, 0.28]], { n: 12, c: pal.brass, mat: MAT.smooth });
  k.lathe(0, T.y + 0.24, 0, [[0.001, 0], [0.17, 0.2], [0.11, 0.44], [0.001, 0.62]], { n: 6, c: '#ffd27a', glow: true, jitter: 0 });
  // under-water lamps
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.4, r = B.r - 0.5; k.lathe(Math.sin(a) * r, 0.1, Math.cos(a) * r, [[0.12, 0], [0.12, 0.05], [0.001, 0.07]], { n: 10, c: i % 2 ? pal.cyan : pal.emberHot, glow: true }); k.light(Math.sin(a) * (r - 0.2), 0.75, Math.cos(a) * (r - 0.2), i % 2 ? pal.cyan : pal.emberHot, 1.0, 4); }
  k.light(0, T.y + 0.7, 0.5, pal.emberHot, 1.5, 5); k.light(0, T.y + 0.7, -0.5, pal.emberHot, 1.2, 5);
  k.collide(0, 0, B.r + 0.42, 0.64); k.collide(0, 0, 0.85, 1.2); k.collide(0, 0, M.r + 0.08, M.y + 0.05); k.anchor('fountain', 0, 0, 0);

  // ---- About Me: a small kiosk with his old computer in it
  k.at(-4.55, 0, 2.75, (q) => {
    q.lathe(0, -0.3, 0, [[1.75, 0], [1.72, 0.42], [1.6, 0.48], [0.001, 0.48]], { n: 8, c: pal.stoneWarm }); q.collide(0, 0, 1.6, 0.18); q.at(0, 0.18, 0, (p) => {
      for (const e of [-1, 1]) { p.beam([e * 1.12, 0, -0.35], [e * 1.12, 2.75, -0.35], 0.22, 0.22, { c: pal.woodRed }); p.beam([e * 1.12, 2.1, -0.35], [e * 0.6, 2.7, -0.35], 0.12, 0.14, { c: pal.wood }); p.collide(e * 1.12, -0.35, 0.16, 2.8); }
      p.beam([-1.12, 1.35, -0.42], [1.12, 1.35, -0.42], 0.1, 2.1, { c: '#7a3f5c', bow: 0, seg: 3 }); p.beam([-1.2, 0.82, -0.02], [1.2, 0.82, -0.02], 0.72, 0.1, { c: pal.woodLight, bow: 0 }); for (const e of [-0.95, 0.95]) p.beam([e, 0, 0.1], [e, 0.78, 0.1], 0.14, 0.14, { c: pal.wood }); p.collideBox(0, -0.1, 2.4, 0.8, 1.9);
      p.at(-0.42, 1.27, -0.08, (m) => { m.beam([0, 0, -0.28], [0, 0, 0.2], 1.02, 0.8, { c: '#e9c9a4', mat: MAT.smooth, bow: 0, wobble: 0, chamfer: 0.12, seg: 1, up: [0, 1, 0] }); m.beam([0, 0.02, 0.14], [0, 0.02, 0.25], 0.88, 0.65, { ...S, c: pal.iron }); m.sign(0, 0.02, 0.262, 0.76, 0.54, { type: 'screen', id: 'welcome' }); m.light(0, 0, 0.8, pal.cyan, 1, 3.5); });
      p.beam([-0.75, 0.89, 0.24], [-0.1, 0.89, 0.24], 0.2, 0.05, { ...S, c: '#e9c9a4' }); for (let i = 0; i < 24; i++) p.block(-0.7 + (i % 8) * 0.075, 0.915, 0.17 + Math.floor(i / 8) * 0.062, 0.056, 0.02, 0.045, { ...S, c: i % 7 ? pal.iron : pal.ember });
      p.at(0.66, 1.5, -0.34, (f) => { f.beam([0, -0.46, 0], [0, 0.46, 0], 0.74, 0.06, { ...S, c: pal.brass, up: [0, 0, 1] }); f.sign(0, 0, 0.04, 0.64, 0.82, { type: 'portrait' }); }); p.lathe(0.78, 0.87, 0.12, [[0.08, 0], [0.09, 0.17], [0.075, 0.17], [0.07, 0.1], [0.001, 0.1]], { n: 10, c: pal.cloth, mat: MAT.smooth });
      p.at(0, 3.5, -0.35, (r) => r.gable(3.1, 1.05, 0.72, { row: 0.32, tile: 0.34, boardSize: 0.12, c: ['#b8434a', '#a03a52', '#c9564a'] })); p.beam([-1.15, 2.45, -0.18], [1.15, 2.45, -0.18], 0.12, 0.52, { c: pal.woodDark, bow: 0 }); p.at(0, 2.33, -0.11, (l) => letters(l, 'ABOUT ME', { size: 0.35, depth: 0.05, c: '#ffe2b0', power: 0.5, track: 0.06 })); p.lantern(-1.38, 2.0, -0.2, { s: 1.05, chain: 0.35 }); p.lantern(1.38, 2.0, -0.2, { s: 1.05, chain: 0.35 }); p.at(0, 0, -0.55, (v) => v.ivy(1.05, 2.6, 0.7, 1.9, 34), { ry: Math.PI });
      p.anchor('about', 0, 1.4, 0.55, { r: 2.4 });
    });
  }, { ry: 0.82 });

  // ---- signpost: every arm points at the real building
  const px = 4.7, pz = 3.4;
  k.at(px, 0, pz, (q) => {
    q.beam([0, -0.4, 0], [0, 3.15, 0], 0.22, 0.22, { c: pal.wood }); q.collide(0, 0, 0.22, 3); q.block(0, -0.12, 0, 0.62, 0.24, 0.62, { c: pal.stone, mat: MAT.stone, chamfer: 0.2 }); for (const a of [0.785, 2.356, 3.927, 5.498]) q.beam([Math.sin(a) * 0.3, 0.1, Math.cos(a) * 0.3], [Math.sin(a) * 0.08, 0.5, Math.cos(a) * 0.08], 0.09, 0.09, { c: pal.woodDark, seg: 1 }); q.lathe(0, 3.13, 0, [[0.2, 0], [0.13, 0.14], [0.001, 0.32]], { n: 6, c: pal.cloth, mat: MAT.wood });
    [['studio', 'SKILLS', '#2d9c94'], ['arcade', 'PROJECTS', '#c2508f'], ['tower', 'CONTACT', '#cf6b46'], ['hall', 'ACHIEVEMENTS', '#a8691e'], ['lab', 'SKY CLIMB', '#4a6fb0'], ['wheel', 'WHEEL', '#9a5fb0']].forEach(([id, t, c], i) => {
      const l = byId[id], dir = Math.atan2(l.x - px, l.z - pz), L = 0.75 + t.length * 0.105;
      q.at(0, 2.86 - i * 0.34, 0, (s) => { if (i > 3) s.collideBox(L / 2 + 0.1, 0, L + 0.2, 0.1, 0.15, -0.15); s.beam([0.08, 0, 0], [L, 0, 0], 0.09, 0.29, { c, bow: 0, seg: 1 }); s.beam([L - 0.04, 0, 0], [L + 0.22, 0, 0], 0.08, 0.29, { c, taper: 0.15, bow: 0, seg: 1 }); for (const y of [-0.115, 0.115]) for (const f of [-1, 1]) s.beam([0.2, y, 0.047 * f], [L - 0.05, y, 0.047 * f], 0.01, 0.018, { ...S, c: '#fff0dc', caps: false }); s.torus(0, 0, 0, 0.135, 0.028, { c: pal.iron, n: 14, k: 5 }); for (const b of [-0.07, 0.07]) s.sphere(0.2, b, 0.055, 0.02, { c: pal.brass, rings: 3, n: 7 }); for (const f of [1, -1]) s.at((L + 0.2) / 2, -0.065, 0.045 * f, (e) => letters(e, t, { size: 0.18, depth: 0.012, c: '#fff0dc' }), { ry: f > 0 ? 0 : Math.PI }); }, { ry: dir - Math.PI / 2 });
    });
  });
  for (const [x, z, d] of [[-6.9, -3.4, 1.2], [6.8, -3.8, -1.1], [7.2, 5.4, -2.3], [-7.4, 6.4, 2.4]]) k.lampPost(x, z, { dir: d });
  bench(k, -5.6, -1.2, 1.36); bench(k, 5.7, -0.9, -1.4); bench(k, 1.9, -6.2, -0.3); bunting(k, [-6.9, 2.6, -3.4], [-1.4, 2.9, -7.4], 0.35, 11); bunting(k, [6.8, 2.6, -3.8], [2.2, 2.9, -7.9], 0.35, 10);
  for (const [x, z] of [[-1.4, -7.4], [2.2, -7.9]]) { k.beam([x, -0.4, z], [x, 3.2, z], 0.2, 0.2, { c: pal.wood }); k.collide(x, z, 0.2, 3.2); k.lantern(x, 2.7, z + 0.24, { s: 1 }); }
  k.at(8.3, 0, 1.2, (q) => { q.stoneWall(3.0, 1.0, { course: 0.4, d: 0.5, back: false, skip: (x, y) => y > 0.45 && x > 0.2 }); q.collideBox(0, 0, 3, 0.6, 0.6); q.ivy(-0.8, 1.05, 1.2, 0.9, 40); }, { ry: -1.2 });
  crate(k, -7.2, 0, 3.9, 0.7, 0.4); barrel(k, 7.4, -1.9, 0.95); planter(k, -3.4, -6.3, 1.7); planter(k, 4.6, -5.6, 1.7);
  return k;
}
