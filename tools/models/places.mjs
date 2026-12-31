// The six places. Local space: ground at y = 0, front faces +z.
import { Kit, MAT, V } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';

const stoneDisc = (k, r, h = 0.3, c = pal.stone) => {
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
const barrel = (k, x, z, s = 1) => { k.lathe(x, 0, z, [[0.27, 0], [0.34, 0.25], [0.36, 0.42], [0.34, 0.6], [0.27, 0.85], [0.22, 0.85], [0.2, 0.8], [0.001, 0.8]].map((p) => p.map((v) => v * s)), { n: 11, c: pal.wood, mat: MAT.wood }); for (const y of [0.18, 0.64]) k.torus(x, y * s, z, 0.335 * s, 0.025 * s, { c: pal.iron, n: 14, k: 4 }); k.collide(x, z, 0.38 * s, 0.85 * s); };
const crate = (k, x, y, z, s, ry = 0) => k.at(x, y, z, (q) => { q.block(0, 0.02, 0, s * 0.92, s * 0.94, s * 0.92, { c: pal.wood, mat: MAT.wood }); for (const a of [0, 1.5708, 3.1416, 4.7124]) q.at(0, 0, 0, (e) => { const h = s / 2; for (const t of [-1, 1]) { e.beam([t * h * 0.88, 0, h], [t * h * 0.88, s, h], 0.13 * s, 0.09 * s, { c: pal.woodLight, seg: 1, up: [0, 0, 1] }); } e.beam([-h, 0.09 * s, h], [h, 0.09 * s, h], 0.09 * s, 0.14 * s, { c: pal.woodLight, seg: 1 }).beam([-h, 0.91 * s, h], [h, 0.91 * s, h], 0.09 * s, 0.14 * s, { c: pal.woodLight, seg: 1 }).beam([-h * 0.8, 0.14 * s, h * 0.97], [h * 0.8, 0.86 * s, h * 0.97], 0.05 * s, 0.12 * s, { c: pal.woodLight, seg: 1 }); }, { ry: a }); q.collideBox(0, 0, s, s, s); }, { ry });
const bench = (k, x, z, ry) => k.at(x, 0, z, (q) => { for (const e of [-0.65, 0.65]) q.block(e, 0, 0, 0.2, 0.42, 0.4, { c: pal.stone, mat: MAT.stone }); q.beam([-1, 0.48, 0.1], [1, 0.48, 0.1], 0.24, 0.1, { c: pal.woodLight }).beam([-1, 0.48, -0.16], [1, 0.48, -0.16], 0.24, 0.1, { c: pal.wood }); q.collideBox(0, 0, 2, 0.55, 0.52); }, { ry });
const planter = (k, x, z, w = 1.5) => k.at(x, 0, z, (q) => { q.block(0, 0, 0, w, 0.4, 0.5, { c: pal.wood }); for (let i = 0; i < w * 12; i++) q.at(q.r.range(-w / 2 + 0.1, w / 2 - 0.1), 0.42 + q.r() * 0.22, q.r.range(-0.2, 0.2), (e) => e.leaf(0.22, [pal.leafVine, pal.moss, pal.grassTip, pal.magenta, pal.crimsonTip]), { ry: q.r() * 6.3, rx: q.r.range(-0.9, 0.3) }); q.collideBox(0, 0, w, 0.5, 0.45); });
const bunting = (k, a, b, sag, n = 9) => { const at = (t) => V(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t); const cols = [pal.cloth, pal.emberHot, '#2fb3a8', pal.magenta, pal.clothAlt]; for (let i = 0; i < n; i++) k.beam(at(i / n), at((i + 1) / n), 0.025, 0.025, { c: pal.woodDark, seg: 1, caps: false }); const d = V(b[0] - a[0], 0, b[2] - a[2]).normalize(); for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n), w = 0.17; const q = [p.clone().addScaledVector(d, -w), p.clone().add(V(0, -0.42, 0)), p.clone().addScaledVector(d, w)], c = k.color(cols[i % 5], 0.04); k.poly(q, c, { mat: MAT.smooth }); k.poly([...q].reverse(), c, { mat: MAT.smooth }); } };

export function plaza() {
  const k = new Kit(101);
  k.at(0, -0.02, 0, (q) => stoneDisc(q, 5.6, 0.06, pal.pathLight));
  // dais and the terminal
  k.lathe(0, 0, 0, [[1.75, 0], [1.75, 0.26], [1.66, 0.32], [1.3, 0.32], [1.3, 0.56], [1.22, 0.62], [0.001, 0.62]], { n: 8, c: pal.stoneWarm });
  k.torus(0, 0.63, 0, 0.98, 0.035, { c: pal.cyan, glow: true, n: 32, k: 5 });
  k.at(0, 0.62, 0, (q) => {
    q.block(0, 0, -0.05, 0.62, 0.72, 0.5, { c: pal.woodDark }); q.beam([-0.85, 0.78, 0], [0.85, 0.78, 0], 0.72, 0.12, { c: pal.woodLight });
    q.at(0, 1.27, -0.08, (m) => { // chunky monitor
      m.beam([0, 0, -0.42], [0, 0, 0.26], 1.18, 0.92, { c: '#e9c9a4', mat: MAT.smooth, bow: 0, wobble: 0, chamfer: 0.12, seg: 1, up: [0, 1, 0], taper: 1 });
      m.beam([0, 0.02, 0.2], [0, 0.02, 0.32], 1.0, 0.74, { c: pal.iron, mat: MAT.smooth, bow: 0, wobble: 0, seg: 1 });
      m.sign(0, 0.02, 0.335, 0.86, 0.6, { type: 'screen', id: 'welcome' }); m.light(0, 0, 0.8, pal.cyan, 1, 4);
      m.beam([0.38, -0.4, 0.27], [0.44, -0.4, 0.27], 0.05, 0.04, { c: pal.ember, glow: true, seg: 1 });
      m.beam([0.3, 0.45, -0.1], [0.62, 1.15, -0.16], 0.025, 0.025, { c: pal.iron, mat: MAT.smooth, seg: 1 }).beam([-0.1, 0.45, -0.1], [-0.42, 1.0, -0.16], 0.025, 0.025, { c: pal.iron, mat: MAT.smooth, seg: 1 }); m.sphere(0.62, 1.17, -0.16, 0.05, { c: pal.ember, glow: true, rings: 5, n: 7 });
    }, { rx: -0.1 });
    q.beam([-0.36, 0.87, 0.24], [0.36, 0.87, 0.24], 0.26, 0.06, { c: '#e9c9a4', mat: MAT.smooth, bow: 0, seg: 1 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) q.block(-0.3 + j * 0.075, 0.895, 0.16 + i * 0.075, 0.056, 0.025, 0.056, { c: (i * 9 + j) % 7 ? pal.iron : pal.ember, mat: MAT.smooth, seg: 1 });
    q.lathe(0.62, 0.84, 0.12, [[0.07, 0], [0.08, 0.16], [0.065, 0.16], [0.06, 0.1], [0.001, 0.1]], { n: 9, c: pal.cloth, mat: MAT.smooth });
  });
  k.collide(0, 0, 1.75, 0.3); k.collide(0, 0, 1.3, 0.62); k.collideBox(0, -0.05, 1.7, 0.75, 1.9, 0.62); k.anchor('welcome', 0, 1.6, 0.4, { r: 3.1 });
  // welcome arch at the south entrance side, off-axis so it never blocks the entry shot
  k.at(-4.9, 0, 4.7, (q) => {
    for (const e of [-1.15, 1.15]) { q.beam([e, -0.4, 0], [e * 0.95, 2.75, 0], 0.27, 0.27, { c: pal.wood }); q.collide(e, 0, 0.22, 3); }
    q.beam([-1.6, 2.45, 0], [1.6, 2.45, 0], 0.2, 0.24, { c: pal.woodLight, bow: 0.015, bowDir: 1 });
    q.beam([-1.05, 1.65, 0.02], [1.05, 1.65, 0.02], 0.14, 0.92, { c: pal.woodDark, bow: 0.005 }); q.sign(0, 1.65, 0.115, 1.9, 0.74, { type: 'text', text: 'WELCOME', sub: 'to my little world', style: 'paint' });
    q.at(0, 3.05, 0, (g) => g.gable(3.4, 0.75, 0.5, { row: 0.3, tile: 0.3, boardSize: 0.11 })); q.lantern(-1.42, 1.95, 0.05, { chain: 0.25 }); q.ivy(1.0, 2.6, 0.6, 1.4, 34);
  }, { ry: 0.55 });
  // direction post
  k.at(4.6, 0, 3.6, (q) => {
    q.beam([0, -0.4, 0], [0, 3.1, 0], 0.22, 0.22, { c: pal.wood }); q.collide(0, 0, 0.22, 3); q.lathe(0, 3.08, 0, [[0.2, 0], [0.13, 0.14], [0.001, 0.32]], { n: 6, c: pal.cloth, mat: MAT.wood });
    [['STUDIO', 0.88, 2.75], ['ARCADE', -0.9, 2.42], ['TOWER', 0.02, 2.05], ['LAB', -1.94, 1.68], ['HALL', 1.88, 1.35]].forEach(([t, a, y], i) => {
      // each arm points at its place: yaw a is the building's facing, so the arm runs along -front
      const dir = Math.atan2(-Math.sin(a), -Math.cos(a));
      q.at(0, y, 0, (s) => { s.beam([0.1, 0, 0], [1.25, 0, 0], 0.09, 0.27, { c: [pal.woodLight, '#cf6b46', '#2d9c94', '#8a5cc0', '#d2467a'][i], bow: 0, seg: 1 }); s.beam([1.2, 0, 0], [1.45, 0, 0], 0.08, 0.27, { c: [pal.woodLight, '#cf6b46', '#2d9c94', '#8a5cc0', '#d2467a'][i], taper: 0.15, bow: 0, seg: 1 }); for (const f of [1, -1]) s.at(0.7, 0, 0.052 * f, (e) => e.sign(0, 0, 0, 0.98, 0.21, { type: 'text', text: t, style: 'small' }), { ry: f > 0 ? 0 : Math.PI }); }, { ry: dir - Math.PI / 2 });
    });
  });
  for (const [x, z, d] of [[-6.6, -3.2, 1.2], [6.5, -3.6, -1.1], [7.0, 5.2, -2.3], [-7.4, 6.6, 2.4]]) k.lampPost(x, z, { dir: d });
  bench(k, -5.4, 0.3, 1.5); bench(k, 5.7, -0.6, -1.4); bench(k, 1.9, -6.0, -0.3);
  bunting(k, [-6.6, 2.6, -3.2], [-1.4, 2.9, -7.4], 0.35, 11); bunting(k, [6.5, 2.6, -3.6], [2.2, 2.9, -7.9], 0.35, 10);
  for (const [x, z] of [[-1.4, -7.4], [2.2, -7.9]]) { k.beam([x, -0.4, z], [x, 3.2, z], 0.2, 0.2, { c: pal.wood }); k.collide(x, z, 0.2, 3.2); k.lantern(x, 2.7, z + 0.24, { s: 1 }); }
  // broken ruins, like the ones the grass is reclaiming in the reference
  k.at(8.0, 0, 2.0, (q) => { q.stoneWall(3.0, 1.0, { course: 0.4, d: 0.5, skip: (x, y) => y > 0.45 && x > 0.2 }); q.collideBox(0, 0, 3, 0.6, 0.6); q.ivy(-0.8, 1.05, 1.2, 0.9, 40); q.block(1.9, -0.1, 0.8, 0.7, 0.45, 0.5, { c: pal.stone, mat: MAT.stone, wobble: 0.06 }); }, { ry: -1.2 });
  crate(k, -6.9, 0, 3.6, 0.75, 0.4); crate(k, -7.3, 0, 2.7, 0.6, 1.1); barrel(k, 7.2, -1.8, 0.95); planter(k, -3.2, -6.2, 1.7);
  return k;
}

export function studio() {
  const k = new Kit(202), W = 7.2, D = 6;
  k.block(0, -0.8, 0, W + 1.5, 1.05, D + 1.6, { c: pal.stone, mat: MAT.stone }); k.at(0, -0.8, (D + 1.6) / 2, (q) => q.stoneWall(W + 1.6, 1.05, { back: false }));
  for (const e of [-1, 1]) k.at((e * (W + 1.5)) / 2, -0.8, 0, (q) => q.stoneWall(D + 1.6, 1.05, { back: false }), { ry: (e * Math.PI) / 2 });
  k.collideBox(0, 0, W + 1.7, D + 1.8, 0.25);
  for (let i = 0; i < 2; i++) k.block(-1.9, -0.1, D / 2 + 1.1 + i * 0.45, 2.2, 0.26 - i * 0.13, 0.6, { c: pal.stoneWarm, mat: MAT.stone });
  k.at(0, 0.25, 0, (q) => {
    const H = 2.75, door = (x, y) => Math.abs(x + 1.9) < 0.72 && y < 2.25, win = (x, y) => Math.abs(x - 1.55) < 1.0 && y > 0.85 && y < 2.15;
    q.at(0, 0, D / 2, (f) => { f.stoneWall(W, H, { skip: (x, y) => door(x, y) || win(x, y) }); f.window(1.55, 1.5, 1.75, 1.15, { cols: 3, power: 1.5, reach: 6 }); });
    q.at(0, 0, D / 2 - 0.05, (f) => { // door
      f.plankWall(0.01, 0.01); f.at(-1.9, 0, 0.12, (d) => { d.plankWall(1.25, 2.15, { c: ['#2a8d8a', '#247a80'], pw: 0.24 }); for (const y of [0.4, 1.7]) d.beam([-0.55, y, 0.08], [0.45, y, 0.08], 0.04, 0.12, { c: pal.iron, mat: MAT.smooth, seg: 1 }); d.sphere(0.42, 1.05, 0.13, 0.06, { c: pal.brass }); d.beam([-0.76, 0, 0.06], [-0.76, 2.3, 0.06], 0.22, 0.3, { c: pal.woodLight }).beam([0.76, 0, 0.06], [0.76, 2.3, 0.06], 0.22, 0.3, { c: pal.woodLight }).beam([-1.0, 2.34, 0.08], [1.0, 2.34, 0.08], 0.34, 0.26, { c: pal.woodLight }); d.window(0, 1.6, 0.42, 0.42, { cols: 2, rows: 2, power: 0.5, reach: 3 }); });
      f.lantern(-3.05, 1.95, 0.62, { s: 1.15 }); f.beam([-3.05, 2.35, 0.05], [-3.05, 2.35, 0.7], 0.08, 0.1, { c: pal.woodDark });
    });
    for (const e of [-1, 1]) q.at((e * W) / 2, 0, 0, (f) => { f.stoneWall(D, H, { skip: (x, y) => Math.abs(x) < 0.7 && y > 0.8 && y < 2 }); f.window(0, 1.42, 1.25, 1.1, { reach: 5.5 }); }, { ry: (e * Math.PI) / 2 });
    q.at(0, 0, -D / 2, (f) => f.stoneWall(W, H), { ry: Math.PI });
    for (const x of [-1, 1]) for (const z of [-1, 1]) q.beam([(x * W) / 2, -0.1, (z * D) / 2], [(x * W) / 2, H + 0.1, (z * D) / 2], 0.42, 0.42, { c: pal.wood, wobble: 0.08 });
    q.collideBox(0, 0, W + 0.3, D + 0.3, 6);
    // jettied upper floor: plaster and timber, front gable
    const W2 = W + 0.7, D2 = D + 0.9;
    for (const z of [-1, 1]) q.log([-W2 / 2 - 0.35, H + 0.12, (z * D2) / 2], [W2 / 2 + 0.35, H + 0.12, (z * D2) / 2], 0.34, { c: pal.woodLight, bow: 0.006 });
    for (let i = 0; i < 9; i++) q.beam([-W2 / 2 + 0.3 + (i * (W2 - 0.6)) / 8, H - 0.08, -D2 / 2 - 0.2], [-W2 / 2 + 0.3 + (i * (W2 - 0.6)) / 8, H - 0.08, D2 / 2 + 0.32], 0.17, 0.2, { c: pal.woodDark, seg: 2 });
    const U = H + 0.28, h2 = 1.35, peak = 3.95, half = W2 / 2;
    const gableW = (y) => (y < h2 ? half : half * (1 - (y - h2) / peak) + 0.1);
    for (const s of [1, -1]) q.at(0, U, (s * D2) / 2, (f) => {
      for (let y = 0; y < h2 + peak - 0.35; y += 0.33) { const w = gableW(y + 0.3); f.beam([-w, y + 0.165, -0.06], [w, y + 0.165, -0.06], 0.12, 0.32, { c: ['#c79a86', '#bd8d85', '#d2a68c'], mat: MAT.stone, bow: 0, jitter: 0.05, seg: Math.ceil(w) }); }
      const T = { c: pal.wood, wobble: 0.07 };
      f.beam([-half, h2, 0.06], [half, h2, 0.06], 0.22, 0.27, { ...T, c: pal.woodLight });
      for (const x of [-half + 0.1, -1.35, 1.35, half - 0.1]) f.beam([x, 0, 0.05], [x, h2, 0.05], 0.2, 0.24, T);
      for (const e of [-1, 1]) { f.beam([e * half * 0.96, 0.05, 0.05], [e * 1.5, h2 - 0.1, 0.05], 0.14, 0.2, T); f.beam([e * 1.25, h2, 0.05], [e * 1.25, h2 + peak * 0.62, 0.05], 0.18, 0.22, T); f.beam([e * 2.6, h2 + 0.1, 0.05], [e * 1.3, h2 + 1.5, 0.05], 0.14, 0.19, T); }
      f.beam([-1.75, h2 + 1.95, 0.07], [1.75, h2 + 1.95, 0.07], 0.2, 0.24, { ...T, c: pal.woodLight });
      if (s > 0) { f.window(0, 0.68, 1.7, 0.95, { cols: 4, rows: 2, power: 1.2, reach: 6 }); f.window(0, h2 + 1.02, 1.15, 1.1, { cols: 2, rows: 3, power: 1.4, reach: 6 }); f.window(0, h2 + 2.45, 0.45, 0.45, { cols: 2, rows: 2, power: 0.5 }); f.ivy(-2.7, 1.55, 2.0, 2.4, 170); f.ivy(2.9, 1.3, 1.3, 1.9, 90); f.ivy(-3.4, -0.2, 0.8, 2.2, 70); }
    }, { ry: s > 0 ? 0 : Math.PI });
    for (const e of [-1, 1]) q.at((e * W2) / 2, U, 0, (f) => f.plankWall(D2, h2 + 0.1, { c: ['#c79a86', '#bd8d85'], pw: 0.5 }), { ry: (e * Math.PI) / 2 });
    q.at(0, U + h2 + peak + 0.05, 0, (g) => { g.gable(D2 + 1.7, half + 0.95, peak + 1.0, { flare: 0.42, sag: 0.3, boardSize: 0.24, tile: 0.46, row: 0.46 }); }, { ry: Math.PI / 2 });
    // dormer
    q.at(2.55, U + h2 + 1.05, 0.6, (g) => { g.at(0.75, 0, 0, (f) => { f.plankWall(1.5, 1.0, { c: '#c79a86' }); f.window(0, 0.5, 0.8, 0.7, { reach: 4 }); }, { ry: Math.PI / 2 }); for (const s of [-0.75, 0.75]) g.block(0, 0, s, 1.5, 1.0, 0.12, { c: '#bd8d85', mat: MAT.stone }); g.at(-0.2, 1.65, 0, (f) => f.gable(2.5, 1.05, 0.75, { row: 0.32, tile: 0.34, boardSize: 0.12 })); });
    // chimney
    q.at(-2.3, 0, -1.6, (c) => { for (const a of [0, 1, 2, 3]) c.at(0, U + 1.6, 0, (f) => f.at(0, 0, 0.42, (g) => g.stoneWall(0.95, 4.4, { d: 0.26, course: 0.34 })), { ry: (a * Math.PI) / 2 }); c.block(0, U + 5.95, 0, 1.3, 0.2, 1.3, { c: pal.stoneWarm, mat: MAT.stone }); for (const x of [-0.2, 0.22]) c.lathe(x, U + 6.1, 0, [[0.16, 0], [0.13, 0.42], [0.17, 0.46]], { n: 8, c: '#c76a4e' }); });
    q.anchor('smoke', -2.3, U + 6.6, -1.6);
    // porch: the open-air desk on the east side
    q.at(W / 2 + 2.35, -0.25, 0.7, (p) => {
      p.block(0, -0.5, 0, 4.1, 0.68, 4.6, { c: pal.woodDark }); for (let i = 0; i < 12; i++) p.beam([-2.05, 0.2, -2.1 + i * 0.385], [2.05, 0.2, -2.1 + i * 0.385], 0.36, 0.09, { c: [pal.wood, pal.woodLight], bow: 0 }); p.collideBox(0, 0, 4.1, 4.6, 0.24);
      for (const z of [-2.05, 2.05]) { p.beam([1.85, 0, z], [1.85, 2.85, z], 0.24, 0.24, { c: pal.woodLight }); p.collide(1.85, z, 0.2, 3); p.beam([1.85, 2.1, z], [1.05, 2.85, z], 0.12, 0.14, { c: pal.wood }); }
      p.beam([1.85, 2.88, -2.5], [1.85, 2.88, 2.5], 0.22, 0.24, { c: pal.woodLight }); p.at(-2.05, 4.05, 0, (r) => r.roofSlope(5.2, 4.4, 1.3, { sag: 0.06, flare: 0.1 }), { ry: Math.PI / 2 });
      p.at(0, 0.24, -1.35, (d) => { // desk
        d.beam([-1.5, 0.82, 0], [1.4, 0.82, 0], 0.95, 0.11, { c: pal.woodLight, bow: 0.003 }); for (const x of [-1.3, 1.2]) d.block(x, 0, 0, 0.5, 0.78, 0.8, { c: pal.wood }); d.collideBox(0, 0, 3, 1, 1);
        for (const [x, w, a, id] of [[-0.42, 1.12, 0.12, 'code'], [0.72, 0.8, -0.3, 'engine']]) d.at(x, 1.32, -0.14, (m) => { m.beam([0, 0, -0.07], [0, 0, 0.04], w + 0.08, 0.74, { c: pal.iron, mat: MAT.smooth, bow: 0, wobble: 0, seg: 1, chamfer: 0.06 }); m.sign(0, 0.01, 0.055, w - 0.02, 0.62, { type: 'screen', id }); m.block(0, -0.45, -0.05, 0.12, 0.14, 0.1, { c: pal.iron, mat: MAT.smooth }); m.light(0, 0, 0.5, pal.cyan, 0.9, 3.2); }, { ry: a });
        d.beam([-0.8, 0.89, 0.28], [-0.05, 0.89, 0.28], 0.24, 0.04, { c: pal.iron, mat: MAT.smooth, seg: 1 }); d.lathe(1.1, 0.88, 0.25, [[0.07, 0], [0.075, 0.15], [0.06, 0.15], [0.001, 0.1]], { n: 9, c: pal.cloth, mat: MAT.smooth });
        d.lathe(-1.3, 0.88, 0.1, [[0.12, 0], [0.15, 0.2], [0.12, 0.2], [0.001, 0.17]], { n: 8, c: '#c76a4e' }); for (let i = 0; i < 16; i++) d.at(-1.3 + d.r.range(-0.1, 0.1), 1.15 + d.r() * 0.22, 0.1 + d.r.range(-0.1, 0.1), (l) => l.leaf(0.2, [pal.leafVine, pal.grassTip]), { ry: d.r() * 6.3 });
      });
      p.at(-0.4, 0.24, -0.2, (c) => { c.lathe(0, 0, 0, [[0.28, 0], [0.05, 0.08], [0.05, 0.42]], { n: 8, c: pal.iron, mat: MAT.smooth }); c.beam([0, 0.46, -0.27], [0, 0.46, 0.27], 0.56, 0.12, { c: pal.cloth, mat: MAT.smooth, seg: 1, bow: 0 }); c.beam([0, 0.55, 0.28], [0, 1.15, 0.36], 0.5, 0.1, { c: pal.cloth, mat: MAT.smooth, up: [0, 0, 1], bow: 0 }); }, { ry: 0.5 });
      p.at(-1.78, 0.24, 0.5, (s) => { for (let i = 0; i < 4; i++) s.beam([0, 0.15 + i * 0.52, -0.7], [0, 0.15 + i * 0.52, 0.7], 0.34, 0.06, { c: pal.wood }); for (const z of [-0.72, 0.72]) s.beam([0, 0, z], [0, 1.9, z], 0.36, 0.08, { c: pal.woodLight }); for (let i = 0; i < 3; i++) { let z = -0.62; while (z < 0.5) { const w = s.r.range(0.05, 0.11), h = s.r.range(0.26, 0.4); if (s.r() > 0.14) s.block(0, 0.18 + i * 0.52, z + w / 2, 0.24, h, w * 0.94, { c: [pal.cloth, '#2d9c94', pal.emberHot, pal.clothAlt, pal.cream, pal.iron], mat: MAT.smooth, seg: 1 }); z += w; } } s.collideBox(0, 0, 0.4, 1.5, 2); });
      p.lantern(0.2, 2.35, 0.3, { s: 1.2, chain: 0.7, power: 1.5 }); p.anchor('about', -0.1, 1.5, -0.7, { r: 3.4 }); barrel(p, 1.5, 1.4, 0.8); crate(p, -1.4, 0.24, 1.8, 0.6, 0.2);
    });
    q.at(-0.05, 0, D / 2 + 0.62, (f) => { f.beam([-0.9 + 1.6, 0.72, 0], [1 + 1.6, 0.72, 0], 0.36, 0.26, { c: pal.woodLight }); for (let i = 0; i < 26; i++) f.at(f.r.range(0.75, 2.5), 0.92 + f.r() * 0.2, f.r.range(-0.12, 0.16), (e) => e.leaf(0.24, [pal.leafVine, pal.magenta, pal.crimsonTip, pal.grassTip]), { ry: f.r() * 6.3 }); });
    q.at(0.15, 2.95, D2 / 2 + 0.38, (f) => { f.beam([-1.55, 0, 0], [1.55, 0, 0], 0.1, 0.44, { c: pal.woodDark, bow: 0.003 }); f.sign(0, 0, 0.07, 2.8, 0.36, { type: 'text', text: 'DEVELOPER STUDIO', style: 'paint' }); });
  });
  for (let i = 0; i < 11; i++) { const row = i < 5 ? 0 : i < 9 ? 1 : 2, x = -5.9 + (i - [0, 5, 9][row]) * 0.36 + row * 0.18; k.log([x, 0.17 + row * 0.31, -1.6], [x, 0.17 + row * 0.31, 0.1], 0.34, { c: pal.wood, endColor: pal.woodLight, seg: 1, bow: 0 }); }
  k.collideBox(-5.2, -0.75, 1.9, 1.8, 1); k.lampPost(-4.2, 6.2, { dir: 0.4 }); k.lampPost(6.3, 6.0, { dir: -0.4 }); planter(k, 5.6, 4.7, 1.6);
  return k;
}

export function arcade() {
  const k = new Kit(303), W = 13.4, D = 6.6;
  k.block(0, -0.8, 0, W + 0.6, 1.0, D + 0.6, { c: pal.stone, mat: MAT.stone, seg: 1 }); k.at(0, -0.8, D / 2 + 0.3, (q) => q.stoneWall(W + 0.7, 1.0, { back: false }));
  k.collideBox(0, 0, W + 0.7, D + 0.7, 0.22);
  const nx = 18, nz = 9; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.block(-W / 2 + (i + 0.5) * (W / nx), 0.14, -D / 2 + (j + 0.5) * (D / nz), W / nx - 0.03, 0.08, D / nz - 0.03, { c: (i + j) % 2 ? '#3c3f7a' : '#c77a6a', mat: MAT.stone, seg: 1, jitter: 0.06 });
  k.at(0, 0.22, 0, (q) => {
    q.at(0, 0, -D / 2, (f) => { f.plankWall(W, 3.9, { c: ['#4a3468', '#553a70', '#43305f'], pw: 0.42 }); f.collideBox(0, 0, W, 0.4, 4); });
    for (const e of [-1, 1]) q.at((e * W) / 2, 0, -D / 4 - 0.4, (f) => { f.plankWall(D / 2 - 0.4, 3.9, { c: ['#4a3468', '#553a70'], pw: 0.42 }); f.collideBox(0, 0, D / 2 - 0.4, 0.4, 4); }, { ry: Math.PI / 2 });
    for (const x of [-W / 2, -W / 4 + 0.1, W / 4 - 0.1, W / 2]) { q.beam([x, 0, D / 2 - 0.15], [x, 3.95, D / 2 - 0.15], 0.32, 0.32, { c: pal.woodRed, wobble: 0.06 }); q.block(x, 0, D / 2 - 0.15, 0.55, 0.35, 0.55, { c: pal.stoneWarm, mat: MAT.stone }); q.collide(x, D / 2 - 0.15, 0.27, 4); for (const s of [-1, 1]) if (Math.abs(x + s * 0.9) < W / 2) q.beam([x, 3.05, D / 2 - 0.15], [x + s * 0.85, 3.85, D / 2 - 0.15], 0.14, 0.18, { c: pal.woodRed }); }
    q.beam([-W / 2 - 0.6, 4.0, D / 2 - 0.15], [W / 2 + 0.6, 4.0, D / 2 - 0.15], 0.34, 0.36, { c: pal.woodLight, bow: 0.004 }).beam([-W / 2 - 0.6, 4.0, -D / 2], [W / 2 + 0.6, 4.0, -D / 2], 0.3, 0.34, { c: pal.wood, bow: 0.004 });
    for (let i = 0; i < 7; i++) q.beam([-W / 2 + (i * W) / 6, 4.12, -D / 2 - 0.3], [-W / 2 + (i * W) / 6, 4.12, D / 2 + 0.5], 0.2, 0.26, { c: pal.wood });
    q.at(0, 6.9, 0, (g) => g.hip(W + 2.6, D + 2.8, 8.2, 2.7, { c: [pal.slateDark, pal.slate, '#6a4c96', pal.slateDark], tile: 0.5, row: 0.48 }));
    // sign, neon and lanterns
    q.at(0, 4.85, D / 2 + 0.75, (s) => { s.beam([-3.1, 0, 0], [3.1, 0, 0], 0.22, 1.12, { c: pal.woodDark, bow: 0.002 }); s.sign(0, 0, 0.125, 5.7, 0.86, { type: 'text', text: 'PROJECT ARCADE', style: 'neon' }); const n = (a, b, c) => s.beam(a, b, 0.05, 0.05, { c, glow: true, round: 6, bow: 0, seg: 1, wobble: 0 }); n([-3.0, 0.5, 0.14], [3.0, 0.5, 0.14], pal.magenta); n([-3.0, -0.5, 0.14], [3.0, -0.5, 0.14], pal.cyan); s.light(-1.6, 0, 1, pal.magenta, 1.2, 6); s.light(1.6, 0, 1, pal.cyan, 1.0, 6); for (const x of [-2.4, 2.4]) s.beam([x, -0.5, -0.05], [x, -0.75, -0.6], 0.1, 0.1, { c: pal.woodDark }); });
    for (let i = 0; i < 5; i++) q.lantern(-5 + i * 2.5, 3.05 - (i % 2) * 0.22, 1.3, { s: 1.35, chain: 0.7 + (i % 2) * 0.22, c: [pal.ember, pal.magenta, pal.emberHot, pal.cyan, pal.ember][i], reach: 5.5 });
    q.beam([-W / 2 + 0.3, 3.6, -D / 2 + 0.2], [W / 2 - 0.3, 3.6, -D / 2 + 0.2], 0.05, 0.05, { c: pal.magenta, glow: true, round: 6, bow: 0, wobble: 0 }); for (const x of [-4.6, -1.5, 1.6, 4.7]) q.light(x, 3.4, -D / 2 + 0.7, pal.magenta, 0.8, 4);
    ['broadcast-404', 'orb-of-valor', 'aura-maxxers', 'modi-surf'].forEach((id, i) => { const x = -4.85 + i * 3.23, a = -x * 0.045; q.anchor(`machine:${id}`, x, 0, -1.75, {}); q.at(x, 0, -1.75, (m) => { m.anchor(id, 0, 1.4, 0.7, { r: 2.5 }); m.collideBox(0, 0, 1.5, 1.1, 2.6); }, { ry: a }); q.anchors[`machine:${id}`].yaw = a; });
    q.ivy(-W / 2 + 0.6, 4.1, 2, 1.6, 70); 
  });
  for (let i = 0; i < 1; i++) k.block(0, -0.12, D / 2 + 0.62, 5.2, 0.24, 0.7, { c: pal.stoneWarm, mat: MAT.stone, seg: 1 });
  k.lampPost(-7.6, 5.0, { dir: 0.3, c: pal.magenta }); k.lampPost(7.7, 5.0, { dir: -0.3, c: pal.cyan }); crate(k, -7.7, 0, 1.6, 0.8, 0.3); barrel(k, 7.8, 2.2); bench(k, 5.2, 6.2, 3.0);
  bunting(k, [-7.6, 2.6, 5], [-3.5, 4.0, 3.2], 0.3, 8); bunting(k, [7.7, 2.6, 5], [3.5, 4.0, 3.2], 0.3, 8);
  return k;
}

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
    q.anchor('gears', 0, 3.15, 0); q.at(0, 6.35, 0.1, (s) => { s.beam([-2.1, 0, 0], [2.1, 0, 0], 0.14, 0.62, { c: pal.woodDark, bow: 0 }); s.sign(0, 0, 0.09, 3.9, 0.5, { type: 'text', text: 'PROTOTYPE LAB', style: 'neon', color: '#6df2f5' }); });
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

export function hall() {
  const k = new Kit(505), W = 12, D = 7.6;
  for (let i = 0; i < 3; i++) { k.block(0, -0.7, 0, W + 2.4 - i * 0.7, 0.85 + i * 0.15, D + 2.2 - i * 0.7, { c: [pal.stone, pal.stoneWarm, pal.stone][i], mat: MAT.stone, seg: 1, chamfer: 0.01 }); k.collideBox(0, 0, W + 2.4 - i * 0.7, D + 2.2 - i * 0.7, 0.15 + i * 0.15); }
  k.at(0, 0.45, 0, (q) => {
    for (let i = 0; i < 14; i++) q.beam([-W / 2 - 0.2, 0.02, -D / 2 + 0.2 + i * 0.555], [W / 2 + 0.2, 0.02, -D / 2 + 0.2 + i * 0.555], 0.53, 0.09, { c: [pal.wood, '#9a5a44', pal.woodLight], bow: 0, seg: 10 });
    q.at(0, 0, -D / 2, (f) => { f.plankWall(W, 3.7, { c: ['#7d4a63', '#8a5468', '#70415f'], pw: 0.5 }); f.collideBox(0, 0, W, 0.4, 4); for (const x of [-4.1, 4.1]) f.window(x, 2.05, 1.3, 1.9, { cols: 3, rows: 4, power: 1.2 }); });
    for (const x of [-W / 2, -W / 6, W / 6, W / 2]) for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) { q.log([x, 0, z], [x, 3.9, z], 0.42, { c: pal.woodRed, bow: 0, round: 11, taper: 0.9 }); q.lathe(x, 0, z, [[0.36, 0], [0.38, 0.12], [0.28, 0.32]], { n: 11, c: pal.stoneWarm }); q.torus(x, 3.45, z, 0.23, 0.045, { c: pal.brass, n: 14, k: 5 }); q.collide(x, z, 0.3, 4); q.beam([x - 0.75, 3.92, z], [x + 0.75, 3.92, z], 0.22, 0.24, { c: pal.woodLight, seg: 1 }); }
    for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) q.beam([-W / 2 - 0.7, 4.15, z], [W / 2 + 0.7, 4.15, z], 0.3, 0.34, { c: pal.woodRed, bow: 0.003 }); for (const x of [-W / 2, -W / 6, W / 6, W / 2]) q.beam([x, 4.2, -D / 2 - 0.5], [x, 4.2, D / 2 + 0.5], 0.26, 0.3, { c: pal.woodRed });
    q.at(0, 6.05, 0, (g) => g.hip(W + 3.4, D + 3.2, 7.4, 1.75, { lift: 0.8, c: [pal.slate, '#4d5fa0', pal.slateDark, pal.slate] }));
    for (const [w, z, a] of [[6.6, 1.55, 0], [6.6, -1.55, Math.PI]]) q.at(0, 5.75, z, (f) => { f.plankWall(w, 1.35, { c: '#9c5b52' }); for (const x of [-2.2, 0, 2.2]) f.window(x, 0.85, 1.35, 0.6, { cols: 3, rows: 1, reach: 6, power: 1 }); }, { ry: a }); for (const e of [-1, 1]) q.at(e * 3.3, 5.75, 0, (f) => f.plankWall(3.1, 1.35, { c: '#9c5b52' }), { ry: (e * Math.PI) / 2 });
    q.at(0, 8.7, 0, (g) => g.hip(9.2, 5.6, 4.2, 1.75, { lift: 0.7, c: [pal.slate, '#4d5fa0', pal.slateDark] })); q.lathe(0, 8.75, 0, [[0.2, 0], [0.12, 0.2], [0.26, 0.42], [0.1, 0.62], [0.03, 1.2]], { n: 9, c: pal.brass, mat: MAT.smooth });
    q.at(0, 4.0, D / 2 + 0.35, (s) => { s.beam([-2.6, 0, 0], [2.6, 0, 0], 0.16, 0.66, { c: '#3a2148', bow: 0 }); s.sign(0, 0, 0.1, 4.9, 0.54, { type: 'text', text: 'ACHIEVEMENT HALL', style: 'gold' }); });
    for (const x of [-W / 3, 0, W / 3]) q.lantern(x, 2.95, 0.6, { s: 1.5, chain: 0.95, power: 1.5, reach: 6.5 });
    // exhibits
    const S = { mat: MAT.smooth, bow: 0, seg: 1, wobble: 0.01 };
    const ped = (x, z, id, fn, r = 0) => q.at(x, 0.06, z, (p) => { p.lathe(0, 0, 0, [[0.52, 0], [0.52, 0.1], [0.42, 0.16], [0.38, 0.85], [0.48, 0.93], [0.48, 1.0], [0.001, 1.0]], { n: 8, c: pal.stoneWarm }); p.torus(0, 1.0, 0, 0.42, 0.018, { c: pal.emberHot, glow: true, n: 22, k: 4 }); p.collide(0, 0, 0.5, 1.6); p.at(0, 1.02, 0, fn); p.anchor(id, 0, 1.4, 0.4, { r: 1.9 }); p.light(0, 1.6, 0.7, pal.emberHot, 1.0, 3); }, { ry: r });
    ped(-4.3, -1.6, 'gameforge', (p) => { p.block(0, 0, 0, 0.34, 0.12, 0.3, { ...S, c: pal.iron }); p.block(0, 0.12, 0, 0.2, 0.16, 0.2, { ...S, c: pal.iron }); p.beam([-0.36, 0.36, 0], [0.3, 0.36, 0], 0.28, 0.17, { ...S, c: '#5a5f95' }); p.beam([0.28, 0.38, 0], [0.55, 0.42, 0], 0.18, 0.12, { ...S, c: '#5a5f95', taper: 0.2 }); p.at(0.02, 0.46, 0, (h) => { h.beam([0, 0, 0], [0.12, 0.6, 0], 0.05, 0.05, { c: pal.woodLight }); h.beam([-0.08, 0.6, 0], [0.32, 0.54, 0], 0.17, 0.17, { ...S, c: pal.brass }); }); for (let i = 0; i < 6; i++) p.beam([0.05, 0.47, 0], [0.05 + Math.cos(i) * 0.26, 0.52 + Math.abs(Math.sin(i * 2)) * 0.24, Math.sin(i) * 0.26], 0.02, 0.02, { c: pal.ember, glow: true, taper: 0.2, seg: 1 }); }, 0.2);
    ped(-2.15, -2.3, 'gamedev-guild', (p) => { p.block(0, 0, 0, 0.4, 0.08, 0.3, { ...S, c: pal.woodDark }); p.beam([0, 0.08, 0], [0, 0.98, 0], 0.72, 0.09, { ...S, c: '#2d9c94', up: [0, 0, 1], taper: 1.1 }); p.beam([-0.27, 0.6, 0.07], [0.27, 0.6, 0.07], 0.08, 0.2, { ...S, c: pal.cream, chamfer: 0.3 }); for (const e of [-1, 1]) p.sphere(e * 0.22, 0.53, 0.07, 0.11, { c: pal.cream }); p.beam([-0.24, 0.62, 0.12], [-0.1, 0.62, 0.12], 0.02, 0.045, { ...S, c: pal.iron }).beam([-0.17, 0.55, 0.12], [-0.17, 0.69, 0.12], 0.045, 0.02, { ...S, c: pal.iron }); p.sphere(0.13, 0.62, 0.12, 0.03, { c: pal.ember, glow: true }); p.sphere(0.22, 0.66, 0.12, 0.03, { c: pal.cyan, glow: true }); p.beam([-0.42, 1.0, 0], [0.42, 1.0, 0], 0.12, 0.09, { ...S, c: pal.brass }); }, 0.1);
    ped(0, -2.6, 'gdai', (p) => { p.lathe(0, 0, 0, [[0.2, 0], [0.06, 0.1], [0.05, 0.3]], { n: 9, c: pal.brass, mat: MAT.smooth }); const c = V(0, 0.68, 0); p.torus(0, 0.68, 0, 0.4, 0.022, { c: pal.brass, axis: 'z' }); p.torus(0, 0.68, 0, 0.4, 0.022, { c: pal.brass, axis: 'x' }); p.torus(0, 0.68, 0, 0.4, 0.022, { c: pal.brass }); const pts = Array.from({ length: 8 }, (_, i) => V(Math.sin(i * 2.4) * 0.22, 0.68 + Math.cos(i * 1.7) * 0.2, Math.cos(i * 2.4) * 0.22)); pts.forEach((a, i) => { p.sphere(a.x, a.y, a.z, 0.042, { c: i % 2 ? pal.cyan : pal.magenta, glow: true, rings: 5, n: 7 }); p.beam(a, pts[(i + 3) % 8], 0.012, 0.012, { c: pal.cyan, glow: true, seg: 1, caps: false }); }); p.sphere(c.x, c.y, c.z, 0.08, { c: pal.cream, glow: true }); });
    ped(2.15, -2.3, 'game-jams', (p) => { for (const y of [0, 0.86]) p.lathe(0, y, 0, [[0.3, 0], [0.3, 0.07], [0.001, 0.08]], { n: 10, c: pal.woodRed, mat: MAT.wood }); for (let i = 0; i < 3; i++) p.beam([Math.sin(i * 2.09) * 0.25, 0.05, Math.cos(i * 2.09) * 0.25], [Math.sin(i * 2.09) * 0.25, 0.88, Math.cos(i * 2.09) * 0.25], 0.04, 0.04, { ...S, c: pal.brass }); p.lathe(0, 0.09, 0, [[0.2, 0], [0.19, 0.12], [0.03, 0.34]], { n: 12, c: pal.emberHot, glow: true }); p.lathe(0, 0.47, 0, [[0.03, 0], [0.12, 0.13]], { n: 12, c: pal.emberHot, glow: true }); p.lathe(0, 0.6, 0, [[0.13, 0], [0.2, 0.12], [0.2, 0.25]], { n: 12, c: '#a9d9e8', mat: MAT.smooth }); }, -0.1);
    ped(4.3, -1.6, 'collaborations', (p) => { p.block(0, 0, 0, 0.5, 0.1, 0.3, { ...S, c: pal.woodDark }); p.torus(-0.15, 0.48, 0, 0.27, 0.055, { c: pal.cyan, axis: 'z', mat: MAT.smooth }); p.torus(0.15, 0.48, 0, 0.27, 0.055, { c: pal.magenta, axis: 'z', mat: MAT.smooth }); p.torus(0, 0.76, 0, 0.27, 0.055, { c: pal.emberHot, axis: 'z', mat: MAT.smooth }); }, -0.2);
    for (const [x, c, t] of [[-1.3, '#c9413f', 'PLAY'], [1.3, '#2c8f94', 'MAKE']]) q.at(x, 2.3, -D / 2 + 0.12, (f) => { f.beam([-0.62, 0.8, 0], [0.62, 0.8, 0], 0.07, 0.07, { c: pal.brass, mat: MAT.smooth }); f.beam([0, 0.78, 0], [0, -0.7, 0.02], 1.05, 0.03, { c, mat: MAT.smooth, up: [0, 0, 1], bow: 0.01 }); f.sign(0, 0.05, 0.05, 0.85, 0.85, { type: 'text', text: t, style: 'banner' }); });
  });
  for (const x of [-7.6, 7.6]) k.at(x, 0, 5.6, (q) => { q.block(0, 0, 0, 0.8, 0.5, 0.8, { c: pal.stone, mat: MAT.stone }); q.block(0, 0.5, 0, 0.42, 0.9, 0.42, { c: pal.stone, mat: MAT.stone }); q.block(0, 1.4, 0, 0.85, 0.14, 0.85, { c: pal.stoneWarm, mat: MAT.stone }); q.block(0, 1.54, 0, 0.46, 0.42, 0.46, { c: pal.emberHot, glow: true, jitter: 0 }); for (const a of [-1, 1]) for (const b of [-1, 1]) q.block(a * 0.27, 1.54, b * 0.27, 0.11, 0.44, 0.11, { c: pal.stone, mat: MAT.stone }); q.lathe(0, 1.96, 0, [[0.72, 0], [0.42, 0.22], [0.12, 0.42], [0.14, 0.5], [0.001, 0.68]], { n: 4, c: pal.stoneWarm }); q.light(0, 1.75, 0, pal.emberHot, 1.6, 6.5); q.collide(0, 0, 0.45, 2.2); });
  return k;
}

export function tower() {
  const k = new Kit(606);
  k.at(0, -0.02, 0, (q) => stoneDisc(q, 7.6, 0.08, pal.stoneWarm));
  k.at(0, 0, -3.4, (q) => {
    const N = 8, ring = (r, y, h, fn, off = 0) => { for (let i = 0; i < N; i++) { const a = ((i + off) / N) * 6.283, w = 2 * r * Math.tan(Math.PI / N); q.at(Math.sin(a) * r, y, Math.cos(a) * r, (f) => fn(f, w, i), { ry: a }); } };
    q.lathe(0, -0.5, 0, [[3.9, 0], [3.7, 0.9], [3.4, 1.1]], { n: 8, c: pal.stone }); q.collide(0, 0, 3.55, 24);
    for (let s = 0; s < 4; s++) { const r = 3.15 - s * 0.2; ring(r, 0.5 + s * 2.3, 2.3, (f, w, i) => { const hasW = s && (i + s) % 2 === 0; f.stoneWall(w + 0.12, 2.32, { course: 0.46, d: 0.36, skip: (x, y) => (s === 0 && i === 0 && Math.abs(x) < 0.75 && y < 2) || (hasW && Math.abs(x) < 0.4 && y > 0.6 && y < 1.8) }); if (hasW) f.window(0, 1.2, 0.62, 1.05, { cols: 2, rows: 3, reach: 5.5, power: 1.1 }); if (s === 0 && i === 0) f.at(0, 0, 0.02, (d) => { d.plankWall(1.4, 1.95, { c: ['#b2493c', '#a13f39'], pw: 0.25 }); d.beam([-0.82, 0, 0.12], [-0.82, 2.1, 0.12], 0.24, 0.3, { c: pal.woodLight }).beam([0.82, 0, 0.12], [0.82, 2.1, 0.12], 0.24, 0.3, { c: pal.woodLight }).beam([-1.1, 2.15, 0.14], [1.1, 2.15, 0.14], 0.36, 0.28, { c: pal.woodLight }); d.sphere(0.5, 1, 0.12, 0.06, { c: pal.brass }); d.lantern(-1.25, 1.85, 0.35); }); }); ring(r - 0.02, 0.5 + s * 2.3 + 2.2, 0.2, (f, w) => f.beam([-w / 2 - 0.12, 0, 0.12], [w / 2 + 0.12, 0, 0.12], 0.3, 0.24, { c: pal.woodLight, seg: 1 })); }
    // gallery
    ring(2.7, 9.7, 1, (f, w) => { for (const x of [-w / 2, 0]) f.beam([x, -0.9, -0.1], [x, 0, 1.25], 0.16, 0.2, { c: pal.wood }); f.beam([-w / 2 - 0.5, 0.08, 0.7], [w / 2 + 0.5, 0.08, 0.7], 1.5, 0.14, { c: pal.woodLight, seg: 1 }); f.beam([-w / 2 - 0.55, 1.0, 1.3], [w / 2 + 0.55, 1.0, 1.3], 0.1, 0.12, { c: pal.woodLight, seg: 1 }); for (let i = 0; i < 5; i++) f.beam([-w / 2 - 0.45 + (i * (w + 0.9)) / 4, 0.1, 1.3], [-w / 2 - 0.45 + (i * (w + 0.9)) / 4, 1.0, 1.3], 0.08, 0.08, { c: pal.wood, seg: 1 }); });
    ring(2.25, 9.8, 3, (f, w, i) => { f.plankWall(w + 0.05, 3.1, { c: ['#a95a4a', '#b8674e', '#9d5049'], pw: 0.32 }); f.beam([w / 2, 0, 0.05], [w / 2, 3.1, 0.05], 0.24, 0.24, { c: pal.woodLight }); if (i % 2 === 0) f.window(0, 1.6, 0.95, 1.5, { cols: 2, rows: 3, power: 1.4, reach: 6 }); else f.ivy(0, 2.9, 1.2, 1.4, 24); });
    const cone = (y, r, rise, o) => { for (let i = 0; i < N; i++) q.at(0, y, 0, (f) => f.roofSlope(0.12, r, rise, { flare: 0.55, sag: 0, lift: 0.3, taper: (2 * r * Math.tan(Math.PI / N)) / 0.12 - 1, tile: 0.4, row: 0.44, ...o }), { ry: (i / N) * 6.283 }); for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * 6.283, R = r / Math.cos(Math.PI / N), f = (t) => [Math.sin(a) * R * t, y - rise * (t * 0.45 + 0.55 * (1 - (1 - t) ** 2)) + 0.3 * t + 0.08, Math.cos(a) * R * t]; for (let j = 0; j < 4; j++) q.log(f(j / 4 + 0.02), f((j + 1.05) / 4), 0.15, { c: pal.woodLight, seg: 1, bow: 0, round: 6 }); } };
    const red = { c: ['#b8434a', '#a03a52', '#c9564a', '#8f3458'] };
    cone(15.0, 3.7, 2.3, red); // skirt roof
    ring(1.25, 14.2, 2, (f, w, i) => { f.beam([w / 2, 0, 0], [w / 2, 2.2, 0], 0.16, 0.16, { c: pal.woodLight }); f.poly([V(-w / 2, 0.6, -0.04), V(w / 2, 0.6, -0.04), V(w / 2, 2.1, -0.04), V(-w / 2, 2.1, -0.04)], f.color(pal.emberHot, 0), { glow: true }); f.beam([-w / 2, 1.35, 0], [w / 2, 1.35, 0], 0.06, 0.06, { c: pal.woodDark, seg: 1 }); if (i % 2) f.light(0, 1.2, 1.6, pal.emberHot, 2.4, 8); });
    cone(19.6, 2.5, 3.2, red); q.lathe(0, 19.4, 0, [[0.18, 0], [0.12, 0.35], [0.22, 0.55], [0.1, 0.75], [0.04, 2.2]], { n: 8, c: pal.brass, mat: MAT.smooth }); q.anchor('beacon', 0, 15.6, 0); q.anchor('flag', 0, 21.4, 0);
    q.at(0, 3.25, 3.35, (s) => { s.beam([-1.9, 0, 0], [1.9, 0, 0], 0.14, 0.6, { c: pal.woodDark, bow: 0 }); s.sign(0, 0, 0.09, 3.5, 0.48, { type: 'text', text: 'CONTACT TOWER', style: 'paint' }); });
  });
  // six signal objects on an arc
  const S = { mat: MAT.smooth, bow: 0, seg: 1, wobble: 0.01 };
  const objs = {
    linkedin: (p) => { p.block(0, 0, 0, 0.7, 0.85, 0.1, { ...S, c: '#2f7fb8', chamfer: 0.4 }); p.sphere(0, 0.56, 0.07, 0.12, { c: pal.cream }); p.lathe(0, 0.18, 0.06, [[0.2, 0], [0.19, 0.12], [0.06, 0.22]], { n: 10, c: pal.cream, mat: MAT.smooth }); p.beam([0, 0.85, 0], [0, 1.02, 0], 0.2, 0.06, { ...S, c: pal.brass, up: [0, 0, 1] }); },
    github: (p) => { const n = [[-0.22, 0.16], [-0.22, 0.86], [0.26, 0.62]]; p.beam([-0.22, 0.16, 0], [-0.22, 0.86, 0], 0.07, 0.07, { ...S, c: pal.cream }); p.beam([-0.22, 0.34, 0], [0.26, 0.62, 0], 0.07, 0.07, { ...S, c: pal.cream }); n.forEach(([x, y], i) => p.sphere(x, y, 0, 0.12, { c: [pal.emberHot, '#b58bff', '#5fe0c4'][i], glow: true })); },
    youtube: (p) => { p.beam([0, 0.5, -0.12], [0, 0.5, 0.1], 1.0, 0.74, { ...S, c: '#c93a3a', chamfer: 0.22 }); const z = 0.13; p.poly([V(-0.15, 0.28, z), V(0.24, 0.5, z), V(-0.15, 0.72, z)], p.color(pal.cream, 0), { glow: true }); for (const e of [-1, 1]) p.beam([0, 0.86, 0], [e * 0.28, 1.2, -0.05], 0.025, 0.025, { ...S, c: pal.iron }); },
    itch: (p) => { p.beam([-0.36, 0.5, 0], [0.36, 0.5, 0], 0.2, 0.34, { ...S, c: '#e0508f', chamfer: 0.3 }); for (const e of [-1, 1]) p.beam([e * 0.33, 0.52, 0], [e * 0.45, 0.16, 0.05], 0.24, 0.24, { ...S, c: '#e0508f', taper: 0.7, chamfer: 0.3 }); p.beam([-0.32, 0.56, 0.12], [-0.14, 0.56, 0.12], 0.04, 0.06, { ...S, c: pal.iron }).beam([-0.23, 0.47, 0.12], [-0.23, 0.65, 0.12], 0.06, 0.04, { ...S, c: pal.iron }); [[0.16, 0.52, pal.cyan], [0.28, 0.6, pal.emberHot]].forEach(([x, y, c]) => p.sphere(x, y, 0.12, 0.045, { c, glow: true })); },
    email: (p) => { p.block(0, 0, 0, 0.12, 0.35, 0.12, { c: pal.woodDark }); p.beam([0, 0.58, -0.34], [0, 0.58, 0.34], 0.5, 0.46, { ...S, c: '#2d9c94', chamfer: 0.32 }); p.beam([0, 0.58, 0.34], [0, 0.58, 0.37], 0.4, 0.36, { ...S, c: pal.iron }); p.beam([-0.16, 0.58, 0.36], [0.16, 0.6, 0.62], 0.02, 0.24, { ...S, c: pal.cream }); p.beam([0.28, 0.6, -0.1], [0.28, 0.98, -0.1], 0.04, 0.05, { ...S, c: pal.cloth }); p.beam([0.28, 0.92, -0.1], [0.28, 0.92, 0.12], 0.04, 0.14, { ...S, c: pal.cloth }); },
    resume: (p) => { p.beam([0, 0.12, 0], [0, 0.92, 0], 0.62, 0.03, { ...S, c: pal.cream, up: [0, 0, 1] }); for (const y of [0.1, 0.95]) p.log([-0.4, y, 0.02], [0.4, y, 0.02], 0.13, { c: '#ecc79a', mat: MAT.smooth, bow: 0 }); for (const y of [0.1, 0.95]) for (const e of [-1, 1]) p.sphere(e * 0.44, y, 0.02, 0.07, { c: pal.cloth }); for (let i = 0; i < 5; i++) p.beam([-0.2, 0.75 - i * 0.11, 0.022], [0.2 - (i % 3) * 0.07, 0.75 - i * 0.11, 0.022], 0.01, 0.03, { ...S, c: '#6a4c96' }); p.sphere(0.18, 0.26, 0.03, 0.055, { c: pal.cloth }); },
  };
  const ids = ['linkedin', 'github', 'youtube', 'itch', 'email', 'resume'];
  ids.forEach((id, i) => { const a = (i < 3 ? -1 : 1) * [2.05, 1.5, 0.95][i < 3 ? i : 5 - i], R = 5.7; k.at(Math.sin(a) * R, 0.06, Math.cos(a) * R, (p) => { p.lathe(0, 0, 0, [[0.55, 0], [0.5, 0.12], [0.36, 0.2], [0.34, 0.72], [0.46, 0.8], [0.46, 0.88], [0.001, 0.88]], { n: 8, c: pal.stone }); p.torus(0, 0.88, 0, 0.4, 0.02, { c: pal.cyan, glow: true, n: 20, k: 4 }); p.collide(0, 0, 0.5, 1.8); p.at(0, 0.92, 0, objs[id]); p.anchor(id, 0, 1.4, 0.3, { r: 2 }); p.light(0, 1.5, 0.7, pal.cyan, 0.8, 3); p.beam([-0.42, 0.45, 0.4], [0.42, 0.45, 0.4], 0.05, 0.22, { ...S, c: pal.woodDark }); p.sign(0, 0.45, 0.432, 0.78, 0.17, { type: 'text', text: { linkedin: 'LINKEDIN', github: 'GITHUB', youtube: 'YOUTUBE', itch: 'ITCH.IO', email: 'EMAIL', resume: 'RESUME' }[id], style: 'small' }); }, { ry: a + Math.PI }); });
  k.lampPost(-3.2, 7.4, { dir: 2.6 }); k.lampPost(3.2, 7.4, { dir: -2.6 }); bunting(k, [-3.2, 2.6, 7.4], [-2.2, 5.4, -0.4], 0.5, 12); bunting(k, [3.2, 2.6, 7.4], [2.2, 5.4, -0.4], 0.5, 12);
  return k;
}
