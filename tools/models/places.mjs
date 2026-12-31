// The project cabinets and the open-air systems yard. Local space: ground at y = 0, front faces +z.
import { Kit, MAT, V } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';

import { stoneDisc, barrel, crate } from './props.mjs';

export function machines() {
  const out = {}, S = (x) => ({ mat: MAT.smooth, bow: 0, wobble: 0.01, seg: 1, ...x });
  const mk = (id, seed, fn) => { const k = new Kit(seed); fn(k); out[id] = { kit: k }; };
  const panel = (k, y, z, w, cols) => k.at(0, y, z, (q) => { q.beam([-w / 2, 0, 0], [w / 2, 0, 0], 0.5, 0.1, S({ c: pal.iron })); q.lathe(-w * 0.27, 0.05, 0, [[0.06, 0], [0.018, 0.03], [0.018, 0.15]], { n: 8, c: '#222544', mat: MAT.smooth }); q.sphere(-w * 0.27, 0.23, 0, 0.065, { c: cols[0], rings: 6, n: 10 }); cols.forEach((c, i) => q.lathe(w * (0.02 + i * 0.13), 0.05, i % 2 ? 0.06 : -0.05, [[0.05, 0], [0.05, 0.03], [0.001, 0.045]], { n: 9, c, glow: true, jitter: 0 })); }, { rx: 0.28 });

  mk('broadcast-404', 1, (k) => { // haunted radio console with a mast
    k.block(0, 0, -0.1, 1.42, 0.95, 0.95, { c: '#4a2b30', mat: MAT.wood }); k.block(0, 0.95, -0.22, 1.36, 1.2, 0.72, { c: '#5a3335', mat: MAT.wood });
    k.lathe(0, 2.15, -0.22, [[0.68, 0], [0.62, 0.12], [0.3, 0.24], [0.1, 0.26]], { n: 4, c: '#3b2230', mat: MAT.wood });
    k.beam([0, 1.62, 0.1], [0, 1.62, 0.2], 1.12, 0.86, S({ c: '#20213f', chamfer: 0.16 })); k.sign(0, 1.62, 0.215, 0.94, 0.7, { type: 'screen', id: 'broadcast-404' }); k.light(0, 1.6, 0.9, '#ff6a4a', 1.4, 4);
    panel(k, 0.99, 0.32, 1.25, ['#ff4a35', '#ffb04d', '#ff4a35']); k.at(0, 0.5, 0.385, (g) => { for (let i = 0; i < 9; i++) g.beam([-0.5, -0.28 + i * 0.07, 0], [0.5, -0.28 + i * 0.07, 0], 0.03, 0.035, S({ c: pal.brass })); });
    for (const x of [-0.2, 0.2]) for (const z of [-0.4, 0]) k.beam([x, 2.25, z], [x * 0.25, 3.75, -0.2 + (z + 0.2) * 0.25], 0.045, 0.045, S({ c: pal.iron })); for (let i = 0; i < 5; i++) { const t = i / 5, w = 0.2 * (1 - t * 0.72), y = 2.35 + t * 1.35; k.beam([-w, y, -0.2 + w], [w, y + 0.2, -0.2 + w], 0.025, 0.025, S({ c: pal.iron })).beam([-w, y + 0.2, -0.2 - w], [w, y, -0.2 - w], 0.025, 0.025, S({ c: pal.iron })); }
    k.sphere(0, 3.85, -0.2, 0.1, { c: '#ff3a28', glow: true }); k.light(0, 3.9, 0.1, '#ff4a35', 1.2, 4); k.torus(0, 3.4, -0.2, 0.36, 0.018, { c: pal.brass, axis: 'z' });
    k.at(0, 2.28, 0.2, (s) => { s.beam([-0.42, 0, 0], [0.42, 0, 0], 0.12, 0.24, S({ c: '#2a1c33' })); s.sign(0, 0, 0.065, 0.76, 0.18, { type: 'text', text: 'ON AIR', style: 'neon', color: '#ff5a3c' }); });
  });
  mk('orb-of-valor', 2, (k) => { // shrine
    k.block(0, 0, -0.05, 1.5, 0.35, 1.05, { c: pal.stone, mat: MAT.stone, wobble: 0.04 }); k.block(0, 0.35, -0.12, 1.2, 0.62, 0.85, { c: pal.stoneWarm, mat: MAT.stone, wobble: 0.03 });
    k.block(0, 0.95, -0.24, 1.3, 1.1, 0.62, { c: '#3f6f8c', mat: MAT.stone }); for (const e of [-1, 1]) { k.beam([e * 0.68, 0.3, -0.05], [e * 0.6, 2.2, -0.05], 0.24, 0.3, { c: pal.stone, mat: MAT.stone, wobble: 0.08, seg: 4 }); k.beam([e * 0.58, 2.15, -0.05], [e * 0.2, 2.75, -0.05], 0.24, 0.28, { c: pal.stoneWarm, mat: MAT.stone, wobble: 0.08 }); }
    k.beam([0, 1.58, 0.05], [0, 1.58, 0.14], 1.02, 0.8, S({ c: pal.brass, chamfer: 0.14 })); k.sign(0, 1.58, 0.152, 0.88, 0.66, { type: 'screen', id: 'orb-of-valor' }); k.light(0, 1.6, 0.9, pal.emberHot, 1.3, 4);
    panel(k, 1.0, 0.32, 1.1, ['#ffc14d', '#45e6ee', '#ffc14d']); k.sphere(0, 2.72, 0, 0.24, { c: '#ffc95a', glow: true, n: 16, rings: 10 }); k.torus(0, 2.72, 0, 0.4, 0.022, { c: pal.brass, axis: 'z' }); k.torus(0, 2.72, 0, 0.36, 0.018, { c: pal.brass, axis: 'x' }); k.light(0, 2.75, 0.35, '#ffc14d', 1.8, 4.5);
    k.at(0.86, 0.3, 0.2, (s) => { s.beam([0, 0.1, 0], [0, 1.25, 0], 0.13, 0.035, S({ c: '#cfd7f2', up: [0, 0, 1] })); s.beam([-0.2, 1.27, 0], [0.2, 1.27, 0], 0.08, 0.07, S({ c: pal.brass })); s.beam([0, 1.28, 0], [0, 1.55, 0], 0.06, 0.06, { c: pal.woodDark }); s.sphere(0, 1.6, 0, 0.055, { c: pal.cloth }); }, { rz: -0.13 }); k.ivy(-0.6, 2.2, 0.5, 1.4, 30, { size: 0.14 });
  });
  mk('aura-maxxers', 3, (k) => { // three-headed cabinet
    k.lathe(0, 0, -0.1, [[0.78, 0], [0.72, 0.12], [0.5, 0.5], [0.56, 0.95]], { n: 6, c: '#5b2f8f', mat: MAT.smooth }); k.lathe(0, 0.06, -0.1, [[0.8, 0], [0.8, 0.04]], { n: 6, c: pal.magenta, glow: true });
    panel(k, 0.99, 0.28, 1.2, ['#ff58c8', '#45e6ee', '#b7ff5a']);
    [[-0.62, 1.55, 0.42], [0.62, 1.55, -0.42], [0, 2.3, 0]].forEach(([x, y, a], i) => k.at(x, y, i === 2 ? -0.12 : 0, (m) => { m.beam([0, 0, -0.42], [0, 0, 0.1], 0.94, 0.74, S({ c: ['#e0508f', '#3a8fc9', '#8a4fd0'][i], chamfer: 0.14 })); m.beam([0, 0, 0.08], [0, 0, 0.14], 0.8, 0.6, S({ c: '#1d1a3c' })); m.sign(0, 0, 0.148, 0.7, 0.5, { type: 'screen', id: 'aura-maxxers', v: i }); m.light(0, 0, 0.6, [pal.magenta, pal.cyan, '#b58bff'][i], 0.9, 3.2); for (const e of [-1, 1]) m.beam([e * 0.3, 0.36, -0.15], [e * 0.4, 0.62, -0.15], 0.07, 0.07, S({ c: pal.brass, taper: 0.3 })); }, { ry: a }));
    k.block(0, 0.95, -0.3, 0.5, 1.2, 0.4, { c: '#46246f', mat: MAT.smooth }); k.torus(0, 1.9, -0.42, 1.22, 0.035, { c: pal.magenta, glow: true, axis: 'z', n: 40 }); k.torus(0, 1.9, -0.48, 1.38, 0.018, { c: pal.cyan, glow: true, axis: 'z', n: 40 });
  });
  mk('modi-surf', 4, (k) => { // surfboard riding a breaking wave
    for (let i = 0; i < 5; i++) k.torus(0.1, 0.5 + i * 0.02, -0.38 + i * 0.17, 0.62 - i * 0.045, 0.13, { c: i % 2 ? '#2fb8c9' : '#1f8fb8', axis: 'z', arc: 0.62, start: 0.12 + i * 0.012, n: 18, k: 7 }); k.block(0, 0, -0.1, 1.45, 0.42, 1.0, { c: '#1f7fa8', mat: MAT.smooth, wobble: 0.05 });
    k.block(0, 0.4, -0.15, 1.1, 0.58, 0.7, { c: '#e9c48f', mat: MAT.wood }); const b = [[0.05, 0], [0.34, 0.35], [0.47, 0.95], [0.48, 1.5], [0.38, 2.15], [0.2, 2.65], [0.02, 2.9]];
    for (let i = 0; i < 6; i++) { const [w0, y0] = b[i], [w1, y1] = b[i + 1], q = (w, y, z) => V(w, y + 0.75, z - 0.36 - (y - 1.4) ** 2 * 0.05); for (const [z, c, f] of [[0.09, i % 2 ? '#ffd76a' : '#ff7a5a', 1], [-0.04, '#ffe6c4', 0]]) { const p = [q(-w0 * 1.6, y0, z), q(w0 * 1.6, y0, z), q(w1 * 1.6, y1, z), q(-w1 * 1.6, y1, z)]; k.poly(f ? p : p.reverse(), k.color(c, 0), { mat: MAT.smooth }); } for (const s of [-1, 1]) { const p = [q(s * w0 * 1.6, y0, 0.09), q(s * w0 * 1.6, y0, -0.04), q(s * w1 * 1.6, y1, -0.04), q(s * w1 * 1.6, y1, 0.09)]; k.poly(s > 0 ? p : p.reverse(), k.color('#ffe6c4', 0), { mat: MAT.smooth }); } }
    k.beam([0, 1.68, -0.3], [0, 1.68, 0.08], 1.12, 0.86, S({ c: '#15808f', chamfer: 0.18 })); k.sign(0, 1.68, 0.095, 0.94, 0.7, { type: 'screen', id: 'modi-surf' }); k.light(0, 1.7, 0.8, pal.cyan, 1.4, 4); panel(k, 1.05, 0.28, 1.15, ['#3fe0e6', '#ffd76a', '#ff7a5a']);
    k.sphere(0, 3.05, -0.18, 0.2, { c: '#ffd05a', glow: true, sy: 1 }); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.beam([Math.cos(a) * 0.27, 3.05 + Math.sin(a) * 0.27, -0.18], [Math.cos(a) * 0.4, 3.05 + Math.sin(a) * 0.4, -0.18], 0.05, 0.05, S({ c: '#ffb04d', glow: true, taper: 0.3 })); } k.light(0, 3.05, 0.2, '#ffd05a', 1, 3);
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
    q.lathe(0, 4.2, 0, [[1.1, 0], [1.1, 0.4], [1.2, 0.45], [1.15, 0.9], [0.8, 1.45], [0.35, 1.72], [0.01, 1.78]], { n: 16, c: pal.brass, mat: MAT.smooth }); q.log([0, 5.0, 0.3], [0.5, 6.5, 2.0], 0.5, { c: pal.iron, mat: MAT.smooth, bow: 0 }); q.log([0.44, 6.32, 1.8], [0.52, 6.56, 2.06], 0.62, { c: pal.brass, mat: MAT.smooth, bow: 0 });
    q.at(0, 0, -1.15, (d) => { d.beam([-2, 0.9, 0], [2, 0.9, 0], 0.9, 0.12, { c: pal.woodLight }); for (const x of [-1.8, 0, 1.8]) d.block(x, 0, 0, 0.16, 0.85, 0.7, { c: pal.wood }); d.collideBox(0, 0, 4.1, 0.9, 1); d.at(-1.1, 1.35, 0, (m) => { m.beam([0, 0, -0.08], [0, 0, 0.04], 1.1, 0.72, { c: pal.iron, mat: MAT.smooth, bow: 0, seg: 1 }); m.sign(0, 0, 0.05, 0.98, 0.6, { type: 'screen', id: 'ui' }); m.light(0, 0, 0.6, pal.cyan, 1.2, 4); }, { ry: 0.15 }); for (const [x, c, h] of [[0.4, pal.magenta, 0.42], [0.75, pal.cyan, 0.56], [1.1, '#b7ff5a', 0.36]]) { d.lathe(x, 0.96, 0, [[0.11, 0], [0.12, h * 0.5], [0.04, h * 0.72], [0.045, h]], { n: 10, c, glow: true }); d.light(x, 1.4, 0.2, c, 0.35, 2.4); } }); q.lantern(0, 2.45, 0.6, { s: 1.2, chain: 0.4 });
  }, { ry: 0.5 });
  // the machine: brass frame, static ring; gears are separate so they can turn
  k.at(0, 0.1, -6.8, (q) => {
    q.block(0, 0, -0.2, 5.2, 0.7, 2.0, { c: pal.iron, mat: MAT.smooth }); q.collideBox(0, -0.2, 5.2, 2.0, 0.75); for (const e of [-1, 1]) { q.beam([e * 2.2, 0.6, 0], [e * 1.95, 5.6, 0], 0.42, 0.5, { c: pal.woodRed, seg: 5 }); q.lathe(e * 2.2, 0.7, 0.75, [[0.3, 0], [0.3, 0.9], [0.18, 1.05], [0.18, 1.4]], { n: 10, c: pal.brass, mat: MAT.smooth }); for (let i = 0; i < 4; i++) q.torus(e * 2.2, 0.85 + i * 0.2, 0.75, 0.32, 0.045, { c: pal.cyan, glow: true, n: 14, k: 5 }); q.light(e * 2.2, 1.2, 1.5, pal.cyan, 1.4, 4.5); }
    q.beam([-2.6, 5.7, 0], [2.6, 5.7, 0], 0.5, 0.46, { c: pal.woodLight }); q.torus(0, 3.15, 0, 2.05, 0.16, { c: pal.brass, axis: 'z', n: 48, k: 9 }); q.torus(0, 3.15, 0, 2.05, 0.06, { c: pal.cyan, glow: true, axis: 'z', n: 48, k: 5 }); q.light(0, 3.1, 1.6, pal.cyan, 1.6, 6);
    for (const [x, y] of [[-3.3, 0.9], [3.3, 0.9]]) q.log([x, y, -0.5], [x * 0.75, y + 2.6, -0.4], 0.24, { c: '#3f8f9a', mat: MAT.smooth, bow: 0.1 });
    q.anchor('gears', 0, 3.15, 0); q.at(0, 6.35, 0.1, (s) => { s.beam([-2.1, 0, 0], [2.1, 0, 0], 0.14, 0.62, { c: pal.woodDark, bow: 0 }); s.sign(0, 0, 0.09, 3.9, 0.5, { type: 'text', text: 'GAMEPLAY SYSTEMS', style: 'neon', color: '#6df2f5' }); });
  });
  k.at(0, 0.1, -2.6, (q) => { q.block(0, 0, 0, 0.9, 0.95, 0.6, { c: pal.iron, mat: MAT.smooth }); q.beam([-0.45, 0.98, 0], [0.45, 0.98, 0], 0.62, 0.08, { c: pal.brass, mat: MAT.smooth, seg: 1, bow: 0 }); q.collideBox(0, 0, 0.95, 0.65, 1); q.anchor('lever', 0, 1.02, 0); q.anchor('switch', 0, 1.2, 0.3, { r: 2.4 }); });
  // moving platform run
  for (const [z, st] of [[4.6, 1], [-2.4, 0]]) k.at(-7.4, 0.1, z, (q) => { q.block(0, 0, 0, 2, 1.1, 2, { c: pal.stoneWarm, mat: MAT.stone, wobble: 0.03 }); q.beam([-1.02, 1.05, 0], [1.02, 1.05, 0], 2.04, 0.14, { c: pal.woodLight }); q.collideBox(0, 0, 2.04, 2.04, 1.12); q.torus(0, 1.13, 0, 0.6, 0.03, { c: pal.emberHot, glow: true, n: 24, k: 4 }); if (st) { q.block(0, 0, 1.45, 1.5, 0.74, 0.9, { c: pal.stone, mat: MAT.stone }); q.collideBox(0, 1.45, 1.5, 0.9, 0.74); q.block(0, 0, 2.2, 1.5, 0.37, 0.7, { c: pal.stone, mat: MAT.stone }); q.collideBox(0, 2.2, 1.5, 0.7, 0.37); } });
  k.anchor('platform', -7.4, 1.06, 1.1, { travel: 2.35 }); k.anchor('platform-info', -5.4, 1.2, 6.2, { r: 2.4 });
  // ball pit
  k.at(4.6, 0.1, 4.4, (q) => { const s = 2.5; for (const a of [0, 1, 2, 3]) q.at(0, 0, 0, (w) => { if (a === 0) { for (const e of [-1, 1]) { w.beam([e * s, 0.22, s], [e * 0.8, 0.22, s], 0.26, 0.44, { c: pal.woodLight }); w.collideBox(e * (s + 0.8) / 2, s, s - 0.8, 0.28, 0.44); } } else { w.beam([-s, 0.22, s], [s, 0.22, s], 0.26, 0.44, { c: pal.woodLight }); w.collideBox(0, s, 2 * s, 0.28, 0.44); } w.block(s, 0, s, 0.36, 0.72, 0.36, { c: pal.woodRed }); w.sphere(s, 0.82, s, 0.13, { c: pal.emberHot, glow: true }); w.light(s, 1.1, s, pal.emberHot, 0.8, 3.4); }, { ry: (a * Math.PI) / 2 }); q.anchor('balls', 0, 0, 0, { half: s - 0.14 }); q.anchor('balls-info', 0, 0.9, 2.9, { r: 2.2 }); });
  // sentry yard
  k.at(6.0, 0.1, -3.4, (q) => { for (const [x, z, a, w] of [[-1.7, 0.6, 0.5, 1.5], [1.1, -1.2, -0.4, 1.7]]) q.at(x, 0, z, (f) => { f.stoneWall(w, 1.15, { course: 0.36, d: 0.4 }); f.collideBox(0, 0, w, 0.45, 1.15); }, { ry: a }); q.anchor('sentry', 0, 0, 0, { radius: 2.7 }); q.anchor('sentry-info', -2.6, 1.0, 2.3, { r: 2.2 }); });
  for (const [x, z, id] of [[-5.4, 6.2, 'platform'], [-2.6 + 6, 2.3 - 3.4, 'sentry'], [4.6 + 1.6, 4.4 + 3.2, 'balls']]) k.at(x, 0.1, z, (q) => { q.beam([0, 0, 0], [0, 0.85, -0.05], 0.12, 0.12, { c: pal.woodDark }); q.at(0, 1.0, 0, (s) => { s.beam([-0.45, 0, 0], [0.45, 0, 0], 0.07, 0.5, { c: pal.iron, mat: MAT.smooth, seg: 1, bow: 0 }); s.sign(0, 0, 0.045, 0.82, 0.42, { type: 'screen', id: `info-${id}` }); }, { rx: -0.5 }); q.collide(0, 0, 0.3, 1.1); }, { ry: 0.0 });
  for (const [x, z, d] of [[9.6, 1.0, -1.57], [-9.7, 1.2, 1.57], [0.4, 9.7, 3.14]]) k.lampPost(x, z, { dir: d, c: pal.cyan });
  crate(k, -3, 0.1, -8.2, 0.8, 0.2); crate(k, 8.4, 0.1, -6.2, 0.9, 0.7); barrel(k, 9.0, 6.0);

  const gear = (R, teeth, c, seed) => { const g = new Kit(seed); g.torus(0, 0, 0, R, R * 0.11, { c, axis: 'z', n: 40, k: 8 }); for (let i = 0; i < teeth; i++) { const a = (i / teeth) * 6.283; g.beam([Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(a) * R * 1.2, Math.sin(a) * R * 1.2, 0], R * 0.17, R * 0.2, { c, mat: MAT.smooth, taper: 0.75, bow: 0, seg: 1, up: [0, 0, 1] }); } for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; g.beam([0, 0, 0], [Math.cos(a) * R, Math.sin(a) * R, 0], R * 0.12, R * 0.1, { c, mat: MAT.smooth, bow: 0, seg: 1, up: [0, 0, 1] }); } g.sphere(0, 0, 0, R * 0.22, { c: pal.emberHot, glow: true }); return g; };
  parts.gearBig = { kit: gear(1.35, 14, pal.brass, 1), bake: { ground: false, cell: 0.1 } }; parts.gearSmall = { kit: gear(0.62, 9, '#c96a4a', 2), bake: { ground: false, cell: 0.07 } };
  const pf = new Kit(5); pf.beam([-0.95, 0, 0], [0.95, 0, 0], 1.9, 0.16, { c: pal.woodLight, bow: 0 }); for (const x of [-0.8, 0.8]) pf.beam([x, -0.1, -0.95], [x, -0.1, 0.95], 0.16, 0.14, { c: pal.iron, mat: MAT.smooth, bow: 0 }); pf.torus(0, -0.2, 0, 0.55, 0.07, { c: pal.cyan, glow: true }); pf.torus(0, 0.085, 0, 0.7, 0.02, { c: pal.cyan, glow: true, n: 30, k: 4 }); parts.platform = { kit: pf, bake: { ground: false } };
  const lv = new Kit(6); lv.beam([0, 0, 0], [0, 0.55, 0], 0.07, 0.07, { c: '#cfd7f2', mat: MAT.smooth, bow: 0, seg: 1 }); lv.sphere(0, 0.6, 0, 0.11, { c: pal.ember, glow: true }); parts.lever = { kit: lv, bake: false };
  const st = new Kit(7); st.lathe(0, 0.35, 0, [[0.01, -0.12], [0.2, 0], [0.34, 0.16], [0.36, 0.34], [0.28, 0.52], [0.1, 0.62], [0.01, 0.63]], { n: 14, c: '#e0675a', mat: MAT.smooth }); st.torus(0, 0.66, 0, 0.36, 0.035, { c: pal.brass }); st.sphere(0, 0.74, 0.27, 0.12, { c: pal.emberHot, glow: true }); st.beam([0, 0.95, 0], [0, 1.2, -0.05], 0.03, 0.03, { c: pal.iron, mat: MAT.smooth, seg: 1 }); st.sphere(0, 1.22, -0.05, 0.05, { c: pal.ember, glow: true }); for (const e of [-1, 1]) st.beam([e * 0.33, 0.7, 0], [e * 0.6, 0.55, 0.05], 0.12, 0.05, { c: pal.brass, mat: MAT.smooth, taper: 0.4, seg: 1 }); parts.sentry = { kit: st, bake: { ground: false, cell: 0.08 } };
  return { kit: k, parts };
}

