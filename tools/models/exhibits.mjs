// What stands on the pedestals of the Achievement Hall: one object for each entry of src/data/achievements.js, made after the real thing.
import { MAT, V } from '../lib/kit.mjs';
import { letters } from '../lib/letters.mjs';
import { loops, raise } from '../lib/outline.mjs';
import { pal } from '../../src/world/palette.js';

const S = { mat: MAT.smooth, bow: 0, seg: 1, wobble: 0 }, BRONZE = '#c9813f', LIME = '#c8f03a', BLACK = '#17141f', PURPLE = '#4a0a86'; // the logo is #6a0ca8; the lamp brightens it
const PAD = loops('M6.2 5.2C7.5 4.4 16.5 4.4 17.8 5.2 19.6 6 21.4 11 22.2 15.5 22.8 19 21 20.6 19.4 19.4 17.8 18.2 16.6 15.2 15.2 15H8.8C7.4 15.2 6.2 18.2 4.6 19.4 3 20.6 1.2 19 1.8 15.5 2.6 11 4.4 6 6.2 5.2Z', 5);
const STAR = loops('M12 1 15 9H23L16.500 14 19 22 12 17 5 22 7.500 14 1 9H9Z');
const FACE = 'M4 4.500C8 3 16 3 20 4.500 20.600 12 18.600 19.600 12 21.400 5.400 19.600 3.400 12 4 4.500Z', HOLES = 'M6.300 9.200C7.400 7.700 9.600 7.700 10.600 9.600 9.300 10.600 7.500 10.500 6.300 9.200ZM17.700 9.200C16.600 7.700 14.400 7.700 13.400 9.600 14.700 10.600 16.500 10.500 17.700 9.200ZM7.600 14C10 15.400 14 15.400 16.400 14 15.400 18 8.600 18 7.600 14Z';
const mirror = (l) => l.map((p) => p.map(([x, y]) => [24 - x, y]).reverse());
/** The club's logo in its own pixels (301 x 129), shape by shape: the controller, its bumpers and triggers, the white behind the letters, the letters. */
const logo = (d) => loops(d).map((l) => l.map(([x, y]) => [x / 10 - 3.2, y / 10 + 5.8])), SIZE = 1.104;
const BODY = 'M65 4.500H122C140 4.500 152 9 157 16 171 37 181 66 181.500 92 181.500 108 174 118 163 119.500 152 108 145 86 120 85.500H67C42 86 35 108 24 119.500 13 118 5.500 108 5.500 92 6 66 16 37 30 16 35 9 47 4.500 65 4.500Z', RIM = loops(BODY).map((l) => l.map(([x, y]) => [(93.5 + (x - 93.5) * 1.014) / 10 - 3.2, (62 + (y - 62) * 1.02) / 10 + 5.8]));
const BUMPERS = logo('M33 14C42 4 50 0 57 0 61 0 64 2 66 6V12H36ZM154 14C145 4 137 0 130 0 126 0 123 2 121 6V12H151Z'), TRIGGERS = logo('M36 18.500C44 13 52 8.500 62 8.500 66 8.500 67 12 66.500 15 66 18 64 19 61 19ZM149 18.500C141 13 134 8.500 124 8.500 120 8.500 118 11 118 14 118 17 119 19 122 19Z');
const WHITE = logo('M69 36.500H114V56L104 91.500H57.500ZM166 36.500H210V35.500H300V56.500H272.500L270 69.500H294V90.500H286V107H192V91.500H153.500Z'), WHITE_D = logo('M132 30 160.500 61 149 87.500 106 97.500Z');
const G = (x) => `M${73 + x} 41H${109.5 + x}V53H${82.5 + x}L${78 + x} 75H${91.5 + x}L${93 + x} 70.500H${84 + x}V58.500H${109 + x}L${101 + x} 87H${62.5 + x}Z`, BLACKS = logo(`${G(0)}M212 42H249V54H222L220.500 59H251.500L240 88H203V76H232L234 71H205.500ZM255.500 42H292V54H265.500L261 76H285.500V88H246Z`), LETTER_D = logo('M134 38.500 155.500 61.500 146 82.500 113 91ZM138.500 60.500 141 64.500 136.500 73 132 74Z');
const both = (k, fn) => { fn(k); k.at(0, 0, 0, fn, { ry: Math.PI }); };
/** The land, 15 degrees to a letter, from the north pole down and from the date line east. */
const LAND = ['........................', '.#######.##..###########', '...#####....##########..', '....###....#.#########..', '....##.....#####.####...', '......###..#####.#.#.#..', '......####...##....####.', '.......##....###....###.', '.......#.....#.......#.#', '.......#................'];

export const exhibits = {
  // the club's logo, and a gavel for its chair
  'gamedev-guild': (p) => {
    p.block(0, 0, 0, 0.66, 0.09, 0.44, { ...S, c: pal.woodDark }); p.beam([0, 0.09, -0.03], [0, 0.62, -0.03], 0.07, 0.07, { ...S, c: pal.brass, round: 10 });
    p.at(0, 0.68, -0.03, (g) => {
      const cut = (list, o) => raise(g, list, { size: SIZE, bevel: 0.004, ...o }), slab = (list, front, back, o) => { cut(list, { z: 0, depth: front, ...o }); g.at(0, 0, 0, (b) => raise(b, mirror(list), { size: SIZE, bevel: 0.004, z: 0, depth: back, ...o }), { ry: Math.PI }); };
      slab(logo(BODY), 0.1, 0.1, { c: PURPLE, bevel: 0.022 }); slab(RIM, 0.07, 0.07, { c: BLACK }); slab(BUMPERS, 0.085, 0.085, { c: BLACK, bevel: 0.012 }); cut(TRIGGERS, { z: 0.09, depth: 0.018, c: BLACK });
      slab(WHITE, 0.13, 0.01, { c: '#ffffff' }); slab(WHITE_D, 0.15, 0.01, { c: '#ffffff' }); cut(BLACKS, { z: 0.125, depth: 0.035, c: BLACK }); cut(logo(G(96)), { z: 0.125, depth: 0.035, c: PURPLE }); cut(LETTER_D, { z: 0.145, depth: 0.035, c: BLACK });
      g.at(0.398, -0.188, 0.13, (l) => letters(l, 'GGSIPU EDC', { size: 0.066, depth: 0.008, track: 0.01, c: BLACK, side: BLACK, glow: false }));
    });
    p.beam([-0.27, 0.16, 0.1], [-0.07, 0.16, 0.17], 0.13, 0.13, { ...S, c: pal.woodRed, mat: MAT.wood, round: 12 }); for (const t of [0.2, 0.8]) p.beam([-0.27 + 0.2 * t - 0.012, 0.16, 0.1 + 0.07 * t - 0.004], [-0.27 + 0.2 * t + 0.012, 0.16, 0.1 + 0.07 * t + 0.004], 0.142, 0.142, { ...S, c: pal.brass, round: 12 }); p.beam([-0.17, 0.15, 0.135], [0.25, 0.115, 0.17], 0.036, 0.036, { ...S, c: pal.woodLight, mat: MAT.wood, round: 8 });
  },
  // the black wall with its paper confetti, and a controller on the anvil
  gameforge: (p) => {
    p.block(0, 0, -0.03, 0.96, 0.07, 0.52, { ...S, c: pal.woodDark }); for (const e of [-1, 1]) p.beam([e * 0.44, 0.07, -0.22], [e * 0.44, 1.2, -0.22], 0.05, 0.05, { ...S, c: pal.woodLight });
    p.beam([-0.56, 0.9, -0.18], [0.56, 0.9, -0.18], 0.04, 0.66, { ...S, c: BLACK, chamfer: 0.06 }); p.at(0, 0.97, -0.16, (l) => letters(l, 'GAME', { size: 0.2, depth: 0.02, c: '#e9ded6', side: '#8a807c' })); p.at(0, 0.74, -0.16, (l) => letters(l, 'FORGE', { size: 0.2, depth: 0.02, c: LIME, side: '#6d8a1c' }));
    [[-0.5, 1.15], [-0.42, 0.98], [-0.49, 0.8], [-0.4, 0.66], [-0.3, 1.18], [-0.12, 1.16], [0.08, 1.19], [0.27, 1.15], [0.45, 1.18], [0.5, 1.02], [0.41, 0.93], [0.5, 0.8], [0.43, 0.66], [0.25, 0.63], [-0.2, 0.63], [0.02, 0.62]].forEach(([x, y], i) => p.at(x, y, -0.157, (q) => q.beam([-0.024, 0, 0], [0.024, 0, 0], 0.006, 0.034, { ...S, c: ['#ff7a2e', '#9fd23a', '#ff4f78', '#ffd23f'][i % 4] }), { rz: i * 1.3 })); for (const [x, y] of [[-0.38, 1.12], [0.36, 1.08], [0.47, 0.9], [-0.46, 0.89]]) p.at(x, y, -0.16, (q) => raise(q, STAR, { size: 0.1, depth: 0.014, c: '#8a35d0', bevel: 0.003 }));
    p.block(0, 0.07, 0.1, 0.32, 0.1, 0.25, { ...S, c: pal.iron }); p.block(0, 0.17, 0.1, 0.18, 0.1, 0.16, { ...S, c: pal.iron }); p.beam([-0.27, 0.33, 0.1], [0.2, 0.33, 0.1], 0.2, 0.13, { ...S, c: '#5a5f95' }); p.beam([0.19, 0.345, 0.1], [0.42, 0.375, 0.1], 0.14, 0.1, { ...S, c: '#5a5f95', taper: 0.2 });
    p.at(-0.03, 0.52, 0.1, (g) => both(g, (f) => raise(f, PAD, { size: 0.44, depth: 0.04, c: LIME, bevel: 0.01 })), { rx: -0.35 }); p.at(-0.03, 0.55, 0.11, (g) => { for (const [x, y] of [[-0.1, 0], [0.1, 0.02], [0.13, -0.01], [0.07, -0.01], [0.1, -0.04]]) g.beam([x, y, 0.03], [x, y, 0.05], x < 0 ? 0.07 : 0.026, x < 0 ? 0.07 : 0.026, { ...S, c: BLACK, round: 8 }); }, { rx: -0.35 });
    p.beam([0.27, 0.115, 0.17], [0.43, 0.115, 0.1], 0.09, 0.09, { ...S, c: pal.brass }); p.beam([0.35, 0.13, 0.135], [0.27, 0.53, 0.19], 0.036, 0.036, { ...S, c: pal.woodLight, mat: MAT.wood, round: 8 });
    for (let i = 0; i < 7; i++) { const a = i * 0.9, d = [Math.cos(a), 0.35 + Math.abs(Math.sin(i * 2)) * 0.5, Math.sin(a) * 0.6]; p.beam([d[0] * 0.2, 0.4 + d[1] * 0.06, 0.12 + d[2] * 0.2], [d[0] * 0.33, 0.4 + d[1] * 0.2, 0.12 + d[2] * 0.33], 0.016, 0.016, { c: pal.ember, glow: true, taper: 0.2, seg: 1 }); }
  },
  // the certificate itself on an easel, and the association's mark
  gdai: (p) => {
    for (const e of [-1, 1]) p.beam([e * 0.36, 0, 0.16], [e * 0.05, 1.27, -0.12], 0.05, 0.05, { c: pal.woodLight, seg: 1, bow: 0 }); p.beam([0, 0, -0.38], [0, 1.2, -0.13], 0.05, 0.05, { c: pal.woodLight, seg: 1, bow: 0 }); p.beam([-0.42, 0.21, 0.19], [0.42, 0.21, 0.19], 0.1, 0.045, { c: pal.woodLight, seg: 1, bow: 0 });
    p.at(0, 0.73, 0.09, (f) => { f.beam([0, -0.5, 0], [0, 0.5, 0], 0.77, 0.05, { ...S, c: pal.brass, up: [0, 0, 1], chamfer: 0.3 }); f.sign(0, 0, 0.03, 0.68, 0.903, { type: 'portrait', src: '/images/achievements/gdai-certificate.webp' }); }, { rx: -0.2 });
    p.at(-0.03, 0.105, 0.33, (m) => { m.beam([-0.13, 0, -0.03], [-0.13, 0, 0.03], 0.21, 0.21, { ...S, c: '#e23b3b', round: 24 }); m.beam([-0.12, 0, 0], [0.24, 0, 0], 0.06, 0.2, { ...S, c: '#e23b3b', chamfer: 0.06 }); m.at(0.035, -0.045, 0.03, (l) => letters(l, 'GDAI', { size: 0.13, depth: 0.014, c: '#ffffff', side: '#a11f26' })); });
  },
  // the name badge of the jam, hung up by its lanyard over a studded brick
  'game-jams': (p) => p.at(0, 0, 0, (b) => {
    b.block(0, 0, 0, 1.0, 0.15, 0.46, { ...S, c: '#2456e0', chamfer: 0.04 }); for (let i = 0; i < 6; i++) for (const z of [-0.14, 0.14]) b.lathe((i - 2.5) * 0.158, 0.15, z, [[0.05, 0], [0.05, 0.035], [0.044, 0.042], [0.001, 0.042]], { n: 12, c: '#2456e0', mat: MAT.smooth, jitter: 0 });
    b.beam([0, 0.15, -0.06], [0, 1.47, -0.06], 0.04, 0.04, { ...S, c: pal.brass, round: 8 }); b.beam([0, 1.46, -0.07], [0, 1.47, 0.05], 0.04, 0.04, { ...S, c: pal.brass, round: 8 });
    for (const e of [-1, 1]) [[0, 1.24], [0.1, 1.3], [0.13, 1.38], [0.07, 1.46], [0, 1.495]].forEach(([x, y], i, l) => i && b.beam([e * l[i - 1][0], l[i - 1][1], 0.02], [e * x, y, 0.02], 0.045, 0.014, { ...S, mat: MAT.cloth, jitter: 0, c: '#2f5cff', up: [0, 0, 1] })); b.torus(0, 1.22, 0.02, 0.03, 0.01, { axis: 'z', n: 12, k: 5 });
    b.beam([0, 0.17, 0.02], [0, 1.19, 0.02], 0.78, 0.05, { ...S, c: '#1b3da8', up: [0, 0, 1], chamfer: 0.4 });
    b.at(0, 1.0, 0.045, (l) => letters(l, 'ROBLOX', { size: 0.125, depth: 0.02, c: '#ffffff', side: '#8fa2dc' })); b.at(-0.03, 0.79, 0.045, (l) => letters(l, 'GAME', { size: 0.21, depth: 0.08, c: '#ff8436', side: '#a5301f' }), { rz: -0.06 }); b.at(0.1, 0.6, 0.045, (l) => letters(l, 'JAM', { size: 0.21, depth: 0.08, c: '#dbe650', side: '#73821f' }), { rz: -0.06 });
    b.beam([-0.31, 0.47, 0.05], [0.27, 0.47, 0.05], 0.03, 0.12, { ...S, c: '#ffd75e', chamfer: 0.5 }); b.at(-0.02, 0.441, 0.065, (l) => letters(l, 'SIMANT', { size: 0.085, depth: 0.01, c: BLACK, side: BLACK, glow: false })); b.beam([-0.21, 0.35, 0.05], [0.31, 0.35, 0.05], 0.03, 0.1, { ...S, c: '#4f8034', chamfer: 0.5 }); b.at(0.05, 0.327, 0.065, (l) => letters(l, 'TEAM4TEEN', { size: 0.066, depth: 0.01, c: '#ffffff', side: '#33561f' }));
  }, { s: 0.95 }),
  // bronze for a third place, a globe for the jam, a mask for its theme
  'global-game-jam': (p) => {
    p.block(0, 0, 0, 0.84, 0.17, 0.4, { ...S, c: '#1d2a7a' }); p.at(0, 0.064, 0.2, (l) => letters(l, 'GLOBAL GAME JAM ’26', { size: 0.064, depth: 0.012, c: '#ffd94a', side: '#a8801e' }));
    p.lathe(0, 0.17, 0, [[0.21, 0], [0.18, 0.05], [0.06, 0.1], [0.045, 0.19], [0.1, 0.24], [0.17, 0.3]], { n: 20, c: BRONZE, mat: MAT.smooth });
    p.at(0, 0.79, 0, (g) => {
      g.sphere(0, 0, 0, 0.35, { c: '#2b74e0', rings: 12, n: 24 }); g.torus(0, 0, 0, 0.4, 0.02, { c: BRONZE, axis: 'z', n: 36 }); for (const e of [-1, 1]) { g.torus(e * 0.5, 0, 0, 0.12, 0.026, { c: BRONZE, axis: 'z', n: 22 }); g.sphere(0, e * 0.41, 0, 0.04, { c: BRONZE, n: 12 }); }
      const at = (col, row) => { const a = ((col * 15 - 180 - 65) * Math.PI) / 180, b = ((90 - row * 15) * Math.PI) / 180, r = 0.36; return V(Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r); };
      LAND.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') g.poly([at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)], g.color('#4fc06a', 0.08), { mat: MAT.smooth }); }));
      g.at(0, 0, 0, (m) => { raise(m, loops(FACE), { size: 0.42, depth: 0.02, z: 0.352, c: BLACK }); raise(m, loops(FACE + HOLES), { size: 0.42, depth: 0.04, z: 0.37, c: '#fff1d6' }); }, { ry: -0.6, rx: -0.12, rz: 0.1 });
    });
  },
};
