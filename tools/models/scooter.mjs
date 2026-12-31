// The kick scooter, in four parts so the wheels can roll and the bars can turn. Nose toward +z.
import { Kit, MAT } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';

const S = { mat: MAT.smooth, bow: 0, seg: 1, wobble: 0, jitter: 0 };
const wheel = (k) => { k.torus(0, 0, 0, 0.083, 0.024, { c: '#23264a', axis: 'x', n: 24, k: 8, mat: MAT.smooth }); k.torus(0, 0, 0, 0.056, 0.007, { c: pal.cyan, axis: 'x', n: 20, k: 4, glow: true }); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; k.beam([0, Math.cos(a) * 0.066, Math.sin(a) * 0.066], [0, -Math.cos(a) * 0.066, -Math.sin(a) * 0.066], 0.022, 0.018, { ...S, c: '#fff0dc' }); } k.beam([-0.03, 0, 0], [0.03, 0, 0], 0.034, 0.034, { ...S, c: pal.brass, round: 10 }); };
export function scooterParts() {
  const deck = new Kit(91), front = new Kit(92), wheelF = new Kit(93), wheelR = new Kit(94), red = '#ff6a3d', dark = '#2b2d5e';
  deck.beam([0, 0.112, -0.36], [0, 0.112, 0.27], 0.155, 0.034, { ...S, c: red, chamfer: 0.3, up: [0, 1, 0] }); deck.beam([0, 0.133, -0.3], [0, 0.133, 0.22], 0.125, 0.008, { ...S, c: dark }); for (let i = 0; i < 5; i++) deck.beam([-0.045, 0.139, -0.2 + i * 0.085], [0.045, 0.139, -0.2 + i * 0.085], 0.014, 0.004, { ...S, c: '#fff0dc' });
  deck.beam([0, 0.115, 0.25], [0, 0.235, 0.352], 0.062, 0.05, { ...S, c: red, chamfer: 0.25, seg: 2 }); deck.beam([0, 0.2, 0.36], [0, 0.29, 0.348], 0.062, 0.062, { ...S, c: pal.brass, round: 12 }); // neck and head tube
  for (const e of [-0.047, 0.047]) deck.beam([e, 0.112, -0.33], [e, 0.107, -0.46], 0.016, 0.034, { ...S, c: red }); deck.beam([0, 0.17, -0.33], [0, 0.232, -0.44], 0.075, 0.012, { ...S, c: dark }).beam([0, 0.232, -0.44], [0, 0.2, -0.53], 0.075, 0.012, { ...S, c: dark }); deck.beam([-0.025, 0.196, -0.545], [0.025, 0.196, -0.545], 0.02, 0.024, { ...S, c: '#ff3f4f', glow: true });
  // front assembly: origin on the steering axis at the head tube, axis is local y
  const f = front; f.beam([0, 0.0, 0], [0, 0.76, 0], 0.036, 0.036, { ...S, c: '#fff0dc', round: 12 }); f.beam([0, 0.1, 0], [0, 0.42, 0], 0.046, 0.046, { ...S, c: dark, round: 12 }); f.torus(0, 0.42, 0, 0.026, 0.008, { c: pal.brass, n: 14, k: 5 });
  f.beam([-0.042, 0.0, 0.02], [-0.042, -0.095, 0.075], 0.014, 0.034, { ...S, c: red }).beam([0.042, 0.0, 0.02], [0.042, -0.095, 0.075], 0.014, 0.034, { ...S, c: red }); f.beam([-0.05, 0.005, 0.01], [0.05, 0.005, 0.01], 0.05, 0.03, { ...S, c: red }); f.beam([0, 0.03, 0.06], [0, -0.0, 0.16], 0.06, 0.01, { ...S, c: dark });
  f.beam([-0.25, 0.77, 0], [0.25, 0.77, 0], 0.028, 0.028, { ...S, c: '#fff0dc', round: 10 }); for (const e of [-1, 1]) { f.beam([e * 0.165, 0.77, 0], [e * 0.275, 0.77, 0], 0.044, 0.044, { ...S, c: dark, round: 10 }); f.torus(e * 0.277, 0.77, 0, 0.021, 0.007, { c: red, axis: 'x', n: 12, k: 5 }); for (let i = 0; i < 3; i++) f.beam([e * 0.275, 0.77, 0], [e * (0.34 + i * 0.012), 0.72 - i * 0.03, -0.035 - i * 0.015], 0.008, 0.008, { ...S, c: [pal.cyan, pal.magenta, '#ffd25e'][i] }); }
  f.beam([0.07, 0.8, 0.015], [0.115, 0.8, 0.015], 0.035, 0.03, { ...S, c: pal.brass, round: 10 }); f.beam([0, 0.6, 0.02], [0, 0.6, 0.075], 0.07, 0.07, { ...S, c: dark, round: 14 }); f.beam([0, 0.6, 0.074], [0, 0.6, 0.082], 0.056, 0.056, { ...S, c: '#fff1c4', round: 14, glow: true });
  wheel(wheelF); wheel(wheelR); const bake = { ground: false, cell: 0.05 };
  return { deck: { kit: deck, bake }, front: { kit: front, bake }, wheelF: { kit: wheelF, bake }, wheelR: { kit: wheelR, bake } };
}
