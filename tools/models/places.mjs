// The project cabinets and the open-air systems yard. Local space: ground at y = 0, front faces +z.
import { Kit, MAT, V } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';
import { lerp } from '../../src/world/math.js';

import { stoneDisc, barrel, crate } from './props.mjs';
import { INK, HERO, SKELETON, ZOMBIE, BULL, GOBLIN, HEART } from '../../src/data/lehenga.js';

/** Pixel art with thickness: one letter per pixel, map = { letter: [colour, depth, glow] }. Only faces that can be seen are made. */
const voxels = (k, rows, s, map) => { const w = rows[0].length, h = rows.length, cell = (i, j) => map[rows[j]?.[i]], deep = (i, j) => cell(i, j)?.[1] ?? 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const m = cell(i, j); if (!m) continue; const [c, z, glow] = m, x0 = (i - w / 2) * s, x1 = x0 + s, y1 = (h / 2 - j) * s, y0 = y1 - s, o = { mat: MAT.smooth, glow: !!glow }, col = k.color(c, 0), f = (...p) => k.poly(p.map((v) => V(...v)), col, o);
    f([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); if (!cell(i - 1, j)) { let e = i; while (cell(e + 1, j)) e++; const xe = x0 + (e - i + 1) * s; f([xe, y0, 0], [x0, y0, 0], [x0, y1, 0], [xe, y1, 0]); } const r = deep(i + 1, j), l = deep(i - 1, j), u = deep(i, j - 1), d = deep(i, j + 1);
    if (r < z) f([x1, y0, z], [x1, y0, r], [x1, y1, r], [x1, y1, z]); if (l < z) f([x0, y0, l], [x0, y0, z], [x0, y1, z], [x0, y1, l]); if (u < z) f([x0, y1, z], [x1, y1, z], [x1, y1, u], [x0, y1, u]); if (d < z) f([x0, y0, d], [x1, y0, d], [x1, y0, z], [x0, y0, z]); } };

/** A temple roof with hollow slopes and lifted corners. y = the eaves. */
const roof = (k, y, z, { W, D, w, d, h, lift, c, n = 8, m = 3 }) => { const edge = k.color('#5c2a20', 0), under = k.color('#2b1512', 0), cols = c.map((q) => k.color(q, 0));
  for (let side = 0; side < 4; side++) k.at(0, y, z, (q) => { const [A, B, a, b] = side % 2 ? [D, W, d, w] : [W, D, w, d], at = (i, j, drop = 0) => { const t = j / m, s = (i / n) * 2 - 1, up = lift * Math.abs(s) ** 3 * (1 - t) ** 2; return V(s * lerp(A / 2, a / 2, t), h * t ** 1.5 + up - drop, lerp(B / 2, b / 2, t)); }, o = { mat: MAT.smooth };
    for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) q.poly([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], cols[i % cols.length], o); q.poly([at(i, 0, 0.045), at(i + 1, 0, 0.045), at(i + 1, 0), at(i, 0)], edge, o); const p = at(i + 1, 0, 0.045), r = at(i, 0, 0.045); q.poly([p, r, V(r.x * 0.5, 0, b / 2), V(p.x * 0.5, 0, b / 2)], under, o); } }, { ry: (side * Math.PI) / 2 }); };

export function machines() {
  const out = {}, S = (x) => ({ mat: MAT.smooth, bow: 0, wobble: 0.01, seg: 1, ...x });
  const mk = (id, seed, fn) => { const k = new Kit(seed); fn(k); out[id] = { kit: k }; };
  const panel = (k, y, z, w, cols) => k.at(0, y, z, (q) => { q.beam([-w / 2, 0, 0], [w / 2, 0, 0], 0.5, 0.1, S({ c: pal.iron })); q.lathe(-w * 0.27, 0.05, 0, [[0.06, 0], [0.018, 0.03], [0.018, 0.15]], { n: 14, c: '#222544', mat: MAT.smooth }); q.lathe(-w * 0.27, 0.05, 0, [[0.085, 0], [0.08, 0.012], [0.001, 0.014]], { n: 20, c: '#3a3f72', mat: MAT.smooth }); q.sphere(-w * 0.27, 0.23, 0, 0.065, { c: cols[0], rings: 9, n: 16 });
    cols.forEach((c, i) => { const x = w * (0.02 + i * 0.13), z = i % 2 ? 0.06 : -0.05; q.lathe(x, 0.05, z, [[0.064, 0], [0.06, 0.016], [0.048, 0.018]], { n: 18, c: '#171a38', mat: MAT.smooth }); q.lathe(x, 0.05, z, [[0.045, 0.01], [0.045, 0.034], [0.036, 0.042], [0.001, 0.038]], { n: 18, c, glow: true, jitter: 0 }); });
    q.beam([-w / 2 + 0.02, 0.0, 0.255], [w / 2 - 0.02, 0.0, 0.255], 0.03, 0.05, S({ c: cols[1] })); for (const e of [-1, 1]) for (const z of [-0.19, 0.19]) q.sphere(e * (w / 2 - 0.06), 0.052, z, 0.014, { c: pal.brass, rings: 3, n: 7 }); }, { rx: 0.28 }); // bezel strip, collars and corner screws
  const coin = (k, y, z, c) => k.at(0, y, z, (q) => { q.beam([0, 0, -0.03], [0, 0, 0.02], 0.4, 0.42, S({ c: '#191c3a', chamfer: 0.06 })); q.beam([0, 0, 0.02], [0, 0, 0.03], 0.34, 0.36, S({ c: '#3a3f72', chamfer: 0.06 })); for (const e of [-1, 1]) { q.beam([e * 0.08, 0.07, 0.03], [e * 0.08, 0.07, 0.045], 0.09, 0.12, S({ c: pal.brass, chamfer: 0.12 })); q.beam([e * 0.08, 0.07, 0.044], [e * 0.08, 0.07, 0.048], 0.014, 0.07, S({ c: '#0f1128' })); q.beam([e * 0.08, -0.09, 0.03], [e * 0.08, -0.09, 0.042], 0.09, 0.07, { c, glow: true, bow: 0, seg: 1, wobble: 0, jitter: 0 }); } });


  mk('broadcast-404', 1, (k) => { // haunted radio console with a mast
    k.block(0, 0, -0.1, 1.42, 0.95, 0.95, { c: '#4a2b30', mat: MAT.wood }); k.block(0, 0.95, -0.22, 1.36, 1.2, 0.72, { c: '#5a3335', mat: MAT.wood });
    k.lathe(0, 2.15, -0.22, [[0.68, 0], [0.62, 0.12], [0.3, 0.24], [0.1, 0.26]], { n: 4, c: '#3b2230', mat: MAT.wood });
    k.beam([0, 1.62, 0.1], [0, 1.62, 0.2], 1.12, 0.86, S({ c: '#20213f', chamfer: 0.16 })); k.sign(0, 1.62, 0.215, 0.94, 0.7, { type: 'screen', id: 'broadcast-404' }); k.light(0, 1.6, 0.9, '#ff6a4a', 1.4, 4);
    panel(k, 0.99, 0.32, 1.25, ['#ff4a35', '#ffb04d', '#ff4a35']); k.at(0, 0.5, 0.385, (g) => { for (let i = 0; i < 9; i++) g.beam([-0.5, -0.28 + i * 0.07, 0], [0.5, -0.28 + i * 0.07, 0], 0.03, 0.035, S({ c: pal.brass })); });
    for (const x of [-0.2, 0.2]) for (const z of [-0.4, 0]) k.beam([x, 2.25, z], [x * 0.25, 3.75, -0.2 + (z + 0.2) * 0.25], 0.045, 0.045, S({ c: pal.iron })); for (let i = 0; i < 5; i++) { const t = i / 5, w = 0.2 * (1 - t * 0.72), y = 2.35 + t * 1.35; k.beam([-w, y, -0.2 + w], [w, y + 0.2, -0.2 + w], 0.025, 0.025, S({ c: pal.iron })).beam([-w, y + 0.2, -0.2 - w], [w, y, -0.2 - w], 0.025, 0.025, S({ c: pal.iron })); }
    k.sphere(0, 3.85, -0.2, 0.1, { c: '#ff3a28', glow: true }); k.light(0, 3.9, 0.1, '#ff4a35', 1.2, 4); k.torus(0, 3.4, -0.2, 0.36, 0.018, { c: pal.brass, axis: 'z' });
    k.at(0, 2.33, 0.47, (s) => { for (const e of [-0.28, 0.28]) s.beam([e, 0, -0.02], [e, -0.08, -0.34], 0.04, 0.05, S({ c: pal.iron })); s.beam([-0.46, 0, -0.01], [0.46, 0, -0.01], 0.1, 0.28, S({ c: pal.brass })); s.beam([-0.42, 0, 0], [0.42, 0, 0], 0.12, 0.24, S({ c: '#2a1c33' })); s.sign(0, 0, 0.065, 0.76, 0.18, { type: 'text', text: 'ON AIR', style: 'neon', color: '#ff5a3c' }); });
  });
  mk('orb-of-valor', 2, (k) => { // the sealed chamber of the game: lit pillars, maze walls, the code wall, and the artifact in its cradle
    const cap = '#1d4a38', dark = '#232638', step = (q, x, y, z, list) => list.reduce((h, [w, t]) => { q.block(x, h, z, w, t, w, { c: cap, mat: MAT.smooth, wobble: 0 }); return h + t; }, y);
    k.lathe(0, 0, -0.12, [[0.84, 0], [0.84, 0.07], [0.76, 0.075], [0.76, 0.14], [0.68, 0.145], [0.68, 0.2], [0.001, 0.205]], { n: 30, c: dark, mat: MAT.smooth, jitter: 0, colors: [dark, '#9aa3b8', dark, '#9aa3b8', dark, '#4a4f66'] });
    k.block(0, 0.2, -0.2, 1.06, 2.12, 0.6, { c: dark, mat: MAT.stone }); for (const e of [-1, 1]) k.block(e * 0.525, 0.3, -0.2, 0.05, 1.92, 0.5, { c: '#5f2735', mat: MAT.stone, wobble: 0.03 });
    k.at(0, 0.56, 0.1, (q) => voxels(q, ['aaaaa.aaaaa.aaa', 'a...a.a...a...a', 'a.a.a.a.a.aaa.a', 'a.a...a.a.....a', 'a.aaaaa.aaaaa.a', 'a.............a', 'aaa.aaaaa.aaaaa', '..a.a...a.a....', 'a.a.a.a.a.a.aaa', 'a...a.a...a...a', 'aaaaa.aaaaaaa.a'], 0.064, { a: ['#9c9781', 0.032] }));
    k.beam([0, 1.58, 0.05], [0, 1.58, 0.14], 1.02, 0.8, S({ c: cap, chamfer: 0.14 })); k.sign(0, 1.58, 0.152, 0.88, 0.66, { type: 'screen', id: 'orb-of-valor' }); k.light(0, 1.6, 0.9, '#ffe2b0', 1.1, 4); panel(k, 1.0, 0.32, 1.1, ['#ffc14d', '#ff9df0', '#59d63a']); coin(k, 0.6, 0.18, '#ffc14d');
    for (const e of [-1, 1]) { // pillars of light
      const x = e * 0.76, z = 0.02, y = step(k, x, 0.14, z, [[0.36, 0.1], [0.3, 0.09], [0.24, 0.08]]); k.lathe(x, y, z, [[0.082, 0], [0.082, 2.28 - y]], { n: 14, c: '#ff9df0', glow: true, jitter: 0 }); for (const [dx, dz] of [[-0.1, 0.04], [0.1, 0.04]]) k.beam([x + dx, y, z + dz], [x + dx, 2.28, z + dz], 0.016, 0.016, S({ c: '#14202a' })); step(k, x, 2.28, z, [[0.22, 0.07], [0.28, 0.08], [0.35, 0.09], [0.4, 0.07]]);
      k.light(x, 0.9, 0.35, '#ff9df0', 1, 2.4); k.light(x, 1.8, 0.35, '#ff9df0', 1, 2.4);
    }
    const icon = (x, c, rows) => k.at(x, 2.15, 0.1, (q) => voxels(q, rows, 0.022, { a: [c, 0.025, 1] })); // the three worlds
    icon(-0.31, '#8fe05a', ['.......aaa.', '.......aaaa', '.......aa..', 'a.....aaa..', 'aa...aaaaa.', '.aaaaaaa...', '..aaaaaa...', '...aa.aa...', '...a...a...']); icon(0, '#ffc14d', ['a.a.....a.a', 'aaa.a.a.aaa', 'aaaaaaaaaaa', '.aaaaaaaaa.', '.aaa...aaa.', '.aa.....aa.', '.aa.....aa.', '.aa.....aa.']); icon(0.31, '#62e6f0', ['....a......', '....aa..a..', 'aa..aa..aa.', 'aaa.a.a.aaa', 'a.a.aaa.a.a', 'aaa.a.a.aaa', 'a.a.aaa.a.a', 'aaaaaaaaaaa']);
    k.block(0, 2.3, -0.38, 1.02, 0.94, 0.1, { c: cap, mat: MAT.smooth, wobble: 0 }); const greens = ['#081c08', '#0d340a', '#16520f', '#237217', '#379822']; for (let j = 0; j < 9; j++) for (let i = 0; i < 10; i++) { const x = -0.43 + i * 0.086, y = 2.38 + j * 0.088; k.poly([V(x, y, -0.325), V(x + 0.086, y, -0.325), V(x + 0.086, y + 0.088, -0.325), V(x, y + 0.088, -0.325)], k.color(greens[(i * 7 + j * 11 + ((i * j) % 3)) % 5], 0), { mat: MAT.smooth, glow: true }); } // the code wall
    k.lathe(0, 2.31, 0, [[0.42, 0], [0.42, 0.05], [0.33, 0.055], [0.33, 0.1], [0.2, 0.105], [0.2, 0.08], [0.001, 0.08]], { n: 26, c: dark, mat: MAT.smooth, jitter: 0, colors: [dark, '#9aa3b8', dark, '#9aa3b8', dark, '#ffb84a'] }); for (let i = 0; i < 6; i++) k.at(0, 2.38, 0, (q) => q.torus(0, 0, 0, 0.37, 0.026, { c: i % 2 ? '#2b6b4a' : '#1d4a38', axis: 'z', arc: 0.17, n: 7, k: 6 }), { ry: (i * Math.PI) / 3 });
    k.sphere(0, 2.66, 0, 0.19, { c: '#ffc95a', glow: true, n: 18, rings: 11, jitter: 0, colors: ['#a84a10', '#bd5a14', '#d06c1a', '#e07f22', '#ec932e', '#f5a83e', '#fbbc54', '#ffcf70', '#ffdf92', '#ffebb4', '#fff3cf'] }); k.torus(0, 2.66, 0, 0.27, 0.009, { c: '#ffd98a', glow: true, axis: 'z', n: 30, k: 4 }); k.light(0, 2.68, 0.3, '#ffc14d', 1.9, 3.4);
  });
  mk('aura-maxxers', 3, (k) => { // the lobby of the game: its pagoda between cherry trees, a billboard for each minigame, and the aura behind it all
    const wood = '#3d1d19', red = '#a83a22', frame = '#5b3f9c', shoji = (q, rows) => voxels(q, rows, 0.056, { k: ['#2a1310', 0.024], w: ['#ffd893', 0.006, 1] });
    k.block(0, 0, -0.08, 2.5, 0.09, 1.1, { c: '#9a90b4', mat: MAT.stone }); k.block(0, 0.09, -0.12, 1.6, 0.08, 0.92, { c: '#7a3a26', mat: MAT.wood }); k.block(0, 0.17, -0.16, 1.1, 0.8, 0.66, { c: wood, mat: MAT.wood }); k.block(0, 0.97, -0.24, 1.06, 1.18, 0.5, { c: wood, mat: MAT.wood });
    for (const e of [-1, 1]) { k.beam([e * 0.6, 0.17, 0.14], [e * 0.6, 2.16, 0.06], 0.11, 0.11, { c: red, mat: MAT.wood, seg: 1, bow: 0 }); k.at(e * 0.37, 0.56, 0.17, (q) => shoji(q, ['kkkkk', 'kwkwk', 'kwkwk', 'kkkkk', 'kwkwk', 'kwkwk', 'kkkkk', 'kwkwk', 'kwkwk', 'kkkkk'])); }
    k.beam([0, 1.62, 0], [0, 1.62, 0.1], 0.98, 0.76, S({ c: '#22121a', chamfer: 0.14 })); k.sign(0, 1.62, 0.112, 0.86, 0.62, { type: 'screen', id: 'aura-maxxers', v: 1 }); k.light(0, 1.5, 0.9, '#ffd9a0', 1.3, 4); panel(k, 1.0, 0.3, 1.15, ['#ff7a2c', '#49c6ff', '#8be04e']); coin(k, 0.58, 0.19, '#ff7ad0');
    k.beam([-0.74, 2.12, 0.09], [0.74, 2.12, 0.09], 0.12, 0.2, S({ c: red })); k.sign(0, 2.12, 0.156, 1.06, 0.17, { type: 'text', text: 'AURA MAXXERS', style: 'neon', color: '#ff7ad0' });
    roof(k, 2.22, -0.16, { W: 1.84, D: 1.3, w: 0.84, d: 0.46, h: 0.26, lift: 0.15, c: ['#4b4f74', '#585d86'] }); k.block(0, 2.4, -0.18, 0.84, 0.46, 0.48, { c: wood, mat: MAT.wood }); k.at(0, 2.64, 0.06, (q) => shoji(q, ['kkkkkkkkkkkkk', 'kwkwkwkwkwkwk', 'kwkwkwkwkwkwk', 'kkkkkkkkkkkkk', 'kwkwkwkwkwkwk', 'kkkkkkkkkkkkk'])); roof(k, 2.84, -0.16, { W: 1.34, D: 0.98, w: 0.56, d: 0.06, h: 0.36, lift: 0.14, c: ['#a9adc4', '#bcc0d4'] }); k.beam([-0.33, 3.21, -0.16], [0.33, 3.21, -0.16], 0.07, 0.07, S({ c: '#6b3320' }));
    k.at(0, 3.4, -0.14, (q) => { q.at(0, 0, -0.03, (o) => o.lathe(0, 0, 0, [[0.001, 0], [0.17, 0], [0.17, 0.045], [0.135, 0.05], [0.001, 0.05]], { n: 24, c: '#2c86e6', glow: true, jitter: 0, colors: ['#1b5cb0', '#7cc4ff', '#7cc4ff', '#2c86e6'] }), { rx: Math.PI / 2 }); voxels(q, ['....y....', '...yyy...', 'yyyyyyyyy', '.yyyyyyy.', '..yyyyy..', '.yyy.yyy.', '.yy...yy.'], 0.024, { y: ['#fff3c0', 0.035, 1] }); }); // an Aura Point
    for (const e of [-1, 1]) {
      k.at(e * 1.03, 0, 0.06, (q) => { for (const x of [-0.26, 0.26]) q.beam([x, 0.09, -0.02], [x, 1.42, -0.02], 0.065, 0.065, S({ c: frame })); q.beam([0, 1.58, -0.04], [0, 1.58, 0.03], 0.74, 0.56, S({ c: frame, chamfer: 0.06 })); q.beam([-0.4, 1.89, 0], [0.4, 1.89, 0], 0.11, 0.055, S({ c: '#7a5cc4' })); q.sign(0, 1.58, 0.038, 0.63, 0.455, { type: 'screen', id: 'aura-maxxers', v: e < 0 ? 0 : 2 }); q.light(0, 1.6, 0.6, e < 0 ? '#9fb8ff' : '#7dffb0', 0.8, 2.6); }, { ry: -e * 0.4 });
      k.beam([e * 0.98, 0.09, -0.46], [e * 1.06, 2.15, -0.42], 0.13, 0.13, { c: '#7d4540', mat: MAT.wood, bow: 0.05, seg: 3, taper: 0.6 }); [[0.95, 2.26, 0.2], [1.2, 2.16, 0.18], [1.38, 2.3, 0.15], [1.12, 2.42, 0.21], [0.84, 2.46, 0.15], [1.31, 2.52, 0.15], [1.0, 2.62, 0.16], [1.17, 2.7, 0.12], [0.78, 2.2, 0.12]].forEach(([x, y, r], i) => k.sphere(e * x, y, -0.42 + ((i * 2) % 5) * 0.06, r, { c: ['#f3b3d3', '#e99bc6', '#fbd0e4', '#efa6cc'][i % 4], rings: 7, n: 9, sy: 0.86, wobble: 0.34, jitter: 0.05 })); k.light(e * 1.15, 2.3, 0.35, '#ffc4e6', 1, 2.2);
      k.beam([e * 0.84, 2.3, 0.4], [e * 0.84, 2.12, 0.4], 0.014, 0.014, S({ c: '#2a1310' })); k.sphere(e * 0.84, 2.05, 0.4, 0.075, { c: '#ffd27a', glow: true, rings: 7, n: 12 }); k.block(e * 0.84, 2.11, 0.4, 0.07, 0.025, 0.07, S({ c: '#2a1310' })); k.light(e * 0.84, 1.9, 0.55, '#ffc46a', 0.9, 1.8);
    }
    k.torus(0, 1.95, -0.6, 1.3, 0.034, { c: pal.magenta, glow: true, axis: 'z', n: 44, k: 6 }); k.torus(0, 1.95, -0.64, 1.45, 0.018, { c: pal.cyan, glow: true, axis: 'z', n: 44, k: 5 });
  });
  mk('clueless', 4, (k) => { // a piece of the game's stone wall, with the mask being worn on top and the two others waiting at the sides
    k.block(0, 0, -0.08, 1.5, 0.14, 1.06, { c: '#6f7a24', mat: MAT.smooth, wobble: 0.02 }); for (let i = 0; i < 10; i++) { const x = -0.7 + (i % 5) * 0.28, z = i < 5 ? 0.42 : 0.16; k.poly([V(x, 0.146, z), V(x + 0.28, 0.146, z), V(x + 0.28, 0.146, z - 0.26), V(x, 0.146, z - 0.26)], k.color(i % 2 ? '#95a636' : '#76852a', 0), { mat: MAT.smooth }); }
    k.block(0, 0.14, -0.2, 1.26, 2.2, 0.62, { c: '#2f2766', mat: MAT.stone }); const low = { course: 0.34, d: 0.13, c: ['#4a3f9c', '#3e3588', '#594cb0'] }, high = { course: 0.36, d: 0.15, c: ['#cf9bca', '#dcb0d6', '#c48cc0'] };
    for (const [x, z, w, ry] of [[0, 0.1, 1.3, 0], [-0.63, -0.2, 0.6, -Math.PI / 2], [0.63, -0.2, 0.6, Math.PI / 2]]) { k.at(x, 0.15, z, (q) => q.stoneWall(w, 0.86, low), { ry }); k.at(x, 1.0, z, (q) => q.stoneWall(w, 1.32, ry ? high : { ...high, course: 0.27, skip: (a, y) => Math.abs(a) < 0.47 && y > 0.04 && y < 1.06 }), { ry }); }
    for (let i = 0; i < 4; i++) k.block(-0.54 + i * 0.36, 2.3, -0.16, 0.34, 0.12 + (i % 2) * 0.03, 0.74, { c: i % 3 ? '#e6c0df' : '#d6a5d0', mat: MAT.stone, wobble: 0.05 }); for (let i = 0; i < 22; i++) { const x = -0.64 + i * 0.061; k.poly([V(x - 0.035, 0.146, 0.2), V(x + 0.035, 0.146, 0.2), V(x + ((i * 7) % 5 - 2) * 0.01, 0.22 + ((i * 3) % 4) * 0.022, 0.215)], k.color('#7be04a', 0.06), { mat: MAT.smooth }); }
    k.beam([0, 1.68, 0.05], [0, 1.68, 0.24], 1.12, 0.86, S({ c: '#1f1a3f', chamfer: 0.14 })); k.sign(0, 1.68, 0.255, 0.94, 0.7, { type: 'screen', id: 'clueless' }); k.light(0, 1.7, 0.95, '#ffd9a0', 1.3, 4);
    panel(k, 1.05, 0.4, 1.15, ['#8fdc4a', '#ff9a2e', '#f4f1ff']); coin(k, 0.62, 0.21, '#8fdc4a');
    k.at(0, 2.98, -0.02, (q) => { voxels(q, ['..wwwwwww..', '.wwwwwwwww.', 'wwwwwwwwwww', 'wwwwwgwwwww', 'wddddwddddw', 'wddddwddddw', 'wwddwdwddww', '.wwwwdwwww.', '..wwwwwww..', '..wdwdwdw..', '..wdwdwdw..'], 0.078, { w: ['#f1f0f8', 0.15], g: ['#c9c6da', 0.15], d: ['#2a2434', 0.05] }); q.block(0, -0.55, 0.03, 0.34, 0.14, 0.24, { c: '#c48cc0', mat: MAT.stone }); q.light(0, 0.05, 0.85, '#fff6e6', 0.9, 2.2);
      for (const [a, b] of [[[-0.53, -0.47], [0.53, -0.47]], [[0.53, -0.47], [0.53, 0.55]], [[0.53, 0.55], [-0.53, 0.55]], [[-0.53, 0.55], [-0.53, -0.47]]]) q.beam([...a, -0.08], [...b, -0.08], 0.036, 0.036, { c: '#8fdc4a', glow: true, round: 6, bow: 0, seg: 1, wobble: 0, jitter: 0 }); });
    const side = (e, fn) => { k.beam([e * 0.6, 2.24, 0], [e * 1.0, 2.24, 0.03], 0.05, 0.05, S({ c: pal.iron })); k.beam([e * 0.97, 2.25, 0.03], [e * 0.97, 2.02, 0.04], 0.022, 0.022, S({ c: pal.brass })); k.at(e * 0.97, 1.85, 0.03, fn, { ry: e * 0.22 }); k.light(e * 0.95, 1.9, 0.8, '#ffe9c8', 0.6, 1.6); };
    side(-1, (q) => voxels(q, ['....kkk.....', 'cttttttttttt', 'ctrttttttttt', 'kkkkttkkkkkt', 'kGwkkkkGwkkk', 'kkkkttkkkkkt', 'cttttttttttt', 'cttttttttttt'], 0.046, { t: ['#3f9c76', 0.07], c: ['#62ffcf', 0.07], r: ['#ff3a3a', 0.07], k: ['#1a1724', 0.1], G: ['#3dff3d', 0.07, 1], w: ['#eaffea', 0.07, 1] }));
    side(1, (q) => voxels(q, ['......ll..', '.....ll...', '.....ll...', '..bbbbbb.b', '.bbbbbbbbb', 'bbeeebeeeb', 'bbeneBeneb', 'bbeeebeeeb', 'bbbbBBbbbb', '.bbbBbbbb.'], 0.05, { l: ['#9dff4a', 0.05], b: ['#9a5a44', 0.09], B: ['#6e3b30', 0.09], e: ['#74b6ff', 0.06], n: ['#1d2f52', 0.06] }));
  });
  mk('lehenga-me-ak47', 5, (k) => { // midnight in the crypt: the hooded hero before the moon of the title screen, and the four kinds of enemy closing in from both sides
    const gold = '#e2b96c', deep = { n: 0.2, N: 0.2, y: 0.215, V: 0.12, v: 0.13, w: 0.135, a: 0.3, A: 0.3, k: 0.08, e: 0.09, W: 0.1, i: 0.12, Y: 0.12, h: 0.03 }, map = Object.fromEntries(Object.entries(INK).map(([l, c]) => [l, [c, deep[l] ?? 0.16, 'wiYh'.includes(l)]]));
    k.block(0, 0, -0.06, 2.3, 0.12, 1.08, { c: '#1f2c62', mat: MAT.stone, wobble: 0.02 }); k.block(0, 0.12, -0.2, 1.24, 2.22, 0.64, { c: '#39415f', mat: MAT.stone }); for (const e of [-1, 1]) k.beam([e * 0.6, 0.14, 0.125], [e * 0.6, 2.1, 0.125], 0.05, 0.04, S({ c: gold }));
    k.beam([0, 1.56, 0.1], [0, 1.56, 0.22], 1.1, 0.82, S({ c: '#0f1530', chamfer: 0.14 })); k.sign(0, 1.56, 0.232, 0.94, 0.68, { type: 'screen', id: 'lehenga-me-ak47' }); k.light(0, 1.56, 0.9, '#a9ccff', 1.3, 4); coin(k, 0.6, 0.14, '#ffd91a');
    for (let i = 0; i < 5; i++) k.at((i - 2) * 0.17, 2.045, 0.125, (q) => voxels(q, HEART, 0.02, map)); // five lives
    k.at(0, 2.23, 0.12, (q) => { q.beam([0, 0, 0], [0, 0, 0.08], 1.36, 0.25, S({ c: '#ffd91a', chamfer: 0.08 })); q.beam([0, 0, 0.08], [0, 0, 0.1], 1.28, 0.18, S({ c: '#12173a', chamfer: 0.06 })); q.sign(0, 0, 0.108, 1.18, 0.16, { type: 'text', text: 'LEHENGA ME AK47', style: 'neon', color: '#ffd91a' }); }, { rz: 0.035 });
    k.at(0, 1.0, 0.36, (q) => { // the two touch sticks of the game, and the three powers between them
      q.beam([-0.6, 0, 0], [0.6, 0, 0], 0.5, 0.1, S({ c: pal.iron })); q.beam([-0.58, 0, 0.255], [0.58, 0, 0.255], 0.03, 0.05, S({ c: '#ffd91a' }));
      for (const [e, c, dark] of [[-1, '#4f8fd6', '#27466e'], [1, '#d6525a', '#6e2a30']]) { const x = e * 0.37, z = 0.01; q.lathe(x, 0.05, z, [[0.18, 0], [0.18, 0.022], [0.155, 0.024], [0.15, 0.012], [0.001, 0.012]], { n: 26, mat: MAT.smooth, jitter: 0, colors: ['#dfe5ef', '#dfe5ef', dark, dark] }); q.lathe(x, 0.062, z, [[0.1, 0], [0.1, 0.05], [0.085, 0.064], [0.001, 0.06]], { n: 22, c, mat: MAT.smooth });
        for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, s = Math.sin(a), o = Math.cos(a), at = (u, w) => V(x + s * u + o * w, 0.13, z + o * u - s * w); if (e < 0) q.poly([at(0.045, -0.022), at(0.045, 0.022), at(0.076, 0)], q.color('#ffffff', 0), { mat: MAT.smooth, glow: true }); else q.beam([x + s * 0.02, 0.126, z + o * 0.02], [x + s * 0.08, 0.126, z + o * 0.08], 0.01, 0.008, S({ c: '#ffffff' })); } }
      for (const [x, z, c] of [[-0.085, 0.06, '#ff6a24'], [0.085, 0.06, '#ffc52e'], [0, -0.09, '#8a4cff']]) { q.lathe(x, 0.05, z, [[0.066, 0], [0.062, 0.016], [0.05, 0.018]], { n: 18, c: '#dfe5ef', mat: MAT.smooth }); q.lathe(x, 0.05, z, [[0.048, 0.01], [0.048, 0.036], [0.038, 0.044], [0.001, 0.04]], { n: 18, c, glow: true, jitter: 0 }); }
    }, { rx: 0.28 });
    k.at(0.05, 3.0, -0.42, (q) => { const disc = (x, y, z, r, c) => q.beam([x, y, z], [x, y, z + 0.05], r * 2, r * 2, { c, glow: true, round: 30, bow: 0, seg: 1, wobble: 0, jitter: 0 }); disc(0, 0, 0, 0.68, '#a9d6ff'); for (const [x, y, r] of [[-0.45, 0.3, 0.1], [0.42, 0.36, 0.07], [0.5, 0.02, 0.1], [-0.55, -0.02, 0.06]]) disc(x, y, 0.005, r, '#6fb0f2'); q.torus(0, 0, -0.01, 0.72, 0.022, { c: '#2f7fe0', glow: true, axis: 'z', n: 44, k: 5 }); }); k.light(0.3, 3.2, 0.45, '#9fd0ff', 1.6, 3.2);
    for (const [x, r, h, c] of [[-0.44, 0.24, 0.42, '#1f57b8'], [0.47, 0.26, 0.55, '#2a6fd6'], [0.2, 0.2, 0.34, '#1b4a9e']]) k.lathe(x, 2.33, -0.24, [[r, 0], [0.001, h]], { n: 4, c, mat: MAT.smooth });
    k.at(0, 2.82, -0.06, (q) => voxels(q, HERO, 0.048, map));
    for (const e of [-1, 1]) for (const [x, z, h, who] of e < 0 ? [[0.9, 0.14, 0.48, SKELETON], [0.87, -0.34, 1.28, ZOMBIE]] : [[0.9, 0.14, 0.48, GOBLIN], [0.87, -0.34, 1.28, BULL]]) {
      for (let j = 0; j * 0.16 < h - 0.01; j++) k.block(e * x, 0.12 + j * 0.16, z, 0.43 + (j % 2) * 0.03, 0.155, 0.44, { c: ['#5a5068', '#685d76', '#4d455b'][(j + (e > 0 ? 1 : 0)) % 3], mat: MAT.stone, wobble: 0.04, chamfer: 0.14 });
      k.at(e * x, 0.12 + h + 0.235, z - 0.03, (q) => voxels(q, who, 0.043, map), { ry: -e * 0.24 }); k.light(e * x, 0.5 + h, z + 0.5, '#ffe2b8', 0.7, 1.6);
    }
    for (const e of [-1, 1]) { k.lathe(e * 0.66, 0.12, 0.4, [[0.05, 0], [0.045, 0.16], [0.001, 0.165]], { n: 10, c: '#8c7fb8', mat: MAT.smooth }); k.sphere(e * 0.66, 0.325, 0.4, 0.028, { c: '#ffb648', glow: true, rings: 5, n: 8, sy: 1.7 }); k.light(e * 0.66, 0.38, 0.5, '#ffab4a', 0.8, 1.5); }
  });
  return out;
}

export function lab() {
  const k = new Kit(404), parts = {};
  k.at(0, -0.02, 0, (q) => stoneDisc(q, 9.6, 0.1, '#8f8fbd')); k.collide(0, 0, 9.6, 0.09);
  for (const r of [3.1, 6.4]) k.torus(0, 0.115, 0, r, 0.03, { c: pal.cyan, glow: true, n: 64, k: 4 });
  // workshop: half-open, telescope dome on top
  k.at(-5.6, 0.1, -5.6, (q) => {
    const W = 4.8, D = 3.6; q.at(0, 0, -D / 2, (f) => { f.stoneWall(W, 2.9); f.collideBox(0, 0, W, 0.4, 3); }, { ry: Math.PI }); for (const e of [-1, 1]) q.at((e * W) / 2, 0, 0, (f) => { f.stoneWall(D, 2.9, { skip: (x, y) => Math.abs(x) < 0.6 && y > 1 && y < 2.2 }); f.window(0, 1.6, 1.1, 1.1, { c: pal.cyan, reach: 4.5 }); f.collideBox(0, 0, D, 0.4, 3); }, { ry: (e * Math.PI) / 2 });
    for (const x of [-W / 2, 0, W / 2]) { q.beam([x, 0, D / 2], [x, 3, D / 2], 0.28, 0.28, { c: pal.woodLight }); q.collide(x, D / 2, 0.24, 3); } q.beam([-W / 2 - 0.4, 3.05, D / 2], [W / 2 + 0.4, 3.05, D / 2], 0.28, 0.32, { c: pal.woodLight }); q.at(0, 4.35, 0, (g) => g.hip(W + 1.5, D + 1.7, 2.3, 1.25, { c: ['#3a7f95', '#2f6a86', pal.slate] }));
    // the dome and its telescope: tools/blender/50_places.py
    q.at(0, 0, -1.15, (d) => { d.beam([-2, 0.9, 0], [2, 0.9, 0], 0.9, 0.12, { c: pal.woodLight }); for (const x of [-1.8, 0, 1.8]) d.block(x, 0, 0, 0.16, 0.85, 0.7, { c: pal.wood }); d.collideBox(0, 0, 4.1, 0.9, 1); d.at(-1.1, 1.35, 0, (m) => { m.beam([0, 0, -0.08], [0, 0, 0.04], 1.1, 0.72, { c: pal.iron, mat: MAT.smooth, bow: 0, seg: 1 }); m.sign(0, 0, 0.05, 0.98, 0.6, { type: 'screen', id: 'ui' }); m.light(0, 0, 0.6, pal.cyan, 1.2, 4); }, { ry: 0.15 }); for (const [x, c, h] of [[0.4, pal.magenta, 0.42], [0.75, pal.cyan, 0.56], [1.1, '#b7ff5a', 0.36]]) { d.lathe(x, 0.96, 0, [[0.11, 0], [0.12, h * 0.5], [0.04, h * 0.72], [0.045, h]], { n: 10, c, glow: true }); d.light(x, 1.4, 0.2, c, 0.35, 2.4); } }); q.lantern(0, 2.45, 0.6, { s: 1.2, chain: 0.4 });
  }, { ry: 0.5 });
  // the machine: brass frame, static ring; gears are separate so they can turn
  k.at(0, 0.1, -6.8, (q) => {
    q.block(0, 0, -0.2, 5.2, 0.7, 2.0, { c: pal.iron, mat: MAT.smooth }); q.collideBox(0, -0.2, 5.2, 2.0, 0.75); for (const e of [-1, 1]) { q.beam([e * 2.2, 0.6, 0], [e * 1.95, 5.6, 0], 0.42, 0.5, { c: pal.woodRed, seg: 5 }); q.lathe(e * 2.2, 0.7, 0.75, [[0.3, 0], [0.3, 0.9], [0.18, 1.05], [0.18, 1.4]], { n: 10, c: pal.brass, mat: MAT.smooth }); for (let i = 0; i < 4; i++) q.torus(e * 2.2, 0.85 + i * 0.2, 0.75, 0.32, 0.045, { c: pal.cyan, glow: true, n: 14, k: 5 }); q.light(e * 2.2, 1.2, 1.5, pal.cyan, 1.4, 4.5); }
    q.beam([-2.6, 5.7, 0], [2.6, 5.7, 0], 0.5, 0.46, { c: pal.woodLight }); q.torus(0, 3.15, 0, 2.05, 0.16, { c: pal.brass, axis: 'z', n: 48, k: 9 }); q.torus(0, 3.15, 0, 2.05, 0.06, { c: pal.cyan, glow: true, axis: 'z', n: 48, k: 5 }); q.light(0, 3.1, 1.6, pal.cyan, 1.6, 6);
    for (const [x, y] of [[-3.3, 0.9], [3.3, 0.9]]) { q.log([x * 1.04, -0.15, -0.5], [x * 0.75, y + 2.6, -0.4], 0.24, { c: '#3f8f9a', mat: MAT.smooth, bow: 0.1 }); q.collide(x, -0.5, 0.26, 2); }
    q.anchor('gears', 0, 3.15, 0); q.at(0, 6.35, 0.1, (s) => { s.beam([-2.1, 0, 0], [2.1, 0, 0], 0.14, 0.62, { c: pal.woodDark, bow: 0 }); s.sign(0, 0, 0.09, 3.9, 0.5, { type: 'text', text: 'PROTOTYPE LAB', style: 'neon', color: '#6df2f5' }); });
  });
  for (const [x, z, d] of [[9.6, 1.0, -1.57], [-9.7, 1.2, 1.57], [0.4, 9.7, 3.14]]) k.lampPost(x, z, { dir: d, c: pal.cyan });
  crate(k, -3, 0.1, -8.2, 0.8, 0.2); crate(k, 8.4, 0.1, -6.2, 0.9, 0.7); barrel(k, 9.0, 6.0);

  const gear = (R, teeth, c, seed) => { const g = new Kit(seed); g.torus(0, 0, 0, R, R * 0.11, { c, axis: 'z', n: 40, k: 8 }); for (let i = 0; i < teeth; i++) { const a = (i / teeth) * 6.283; g.beam([Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(a) * R * 1.2, Math.sin(a) * R * 1.2, 0], R * 0.17, R * 0.2, { c, mat: MAT.smooth, taper: 0.75, bow: 0, seg: 1, up: [0, 0, 1] }); } for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; g.beam([0, 0, 0], [Math.cos(a) * R, Math.sin(a) * R, 0], R * 0.12, R * 0.1, { c, mat: MAT.smooth, bow: 0, seg: 1, up: [0, 0, 1] }); } g.sphere(0, 0, 0, R * 0.22, { c: pal.emberHot, glow: true }); return g; };
  parts.gearBig = { kit: gear(1.35, 14, pal.brass, 1), bake: { ground: false, cell: 0.1 } }; parts.gearSmall = { kit: gear(0.62, 9, '#c96a4a', 2), bake: { ground: false, cell: 0.07 } };
  return { kit: k, parts };
}

