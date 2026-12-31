// The player: sculpted as a signed-distance field, meshed with surface nets, smooth-skinned to 14 joints.
import { Document, Logger } from '@gltf-transform/core';
import { weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';
import { io, packUV } from '../lib/export.mjs';
import { Kit, MAT } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';
import { clamp, lerp } from '../../src/world/math.js';
import { Color } from 'three';

// ---- skeleton (bind pose: relaxed A) -------------------------------------------------------------------
export const BONES = {
  hips: [null, [0, 0.74, 0]], chest: ['hips', [0, 0.94, 0]], head: ['chest', [0, 1.21, 0]],
  armL: ['chest', [0.165, 1.11, 0]], foreL: ['armL', [0.32, 0.93, 0]], handL: ['foreL', [0.455, 0.775, 0.01]],
  armR: ['chest', [-0.165, 1.11, 0]], foreR: ['armR', [-0.32, 0.93, 0]], handR: ['foreR', [-0.455, 0.775, 0.01]],
  legL: ['hips', [0.095, 0.7, 0]], shinL: ['legL', [0.115, 0.4, 0.005]], footL: ['shinL', [0.12, 0.11, -0.01]],
  legR: ['hips', [-0.095, 0.7, 0]], shinR: ['legR', [-0.115, 0.4, 0.005]], footR: ['shinR', [-0.12, 0.11, -0.01]],
};
const TIP = { hips: [0, 0.86, 0], chest: [0, 1.14, 0], head: [0, 1.6, 0], handL: [0.53, 0.69, 0.02], handR: [-0.53, 0.69, 0.02], footL: [0.125, 0.05, 0.13], footR: [-0.125, 0.05, 0.13], armL: BONES.foreL[1], armR: BONES.foreR[1], foreL: BONES.handL[1], foreR: BONES.handR[1], legL: BONES.shinL[1], legR: BONES.shinR[1], shinL: BONES.footL[1], shinR: BONES.footR[1] };
const names = Object.keys(BONES);

// ---- distance functions --------------------------------------------------------------------------------
const len = Math.hypot;
const cone = (a, b, r1, r2) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * d[0] + py * d[1] + pz * d[2]) / L); return len(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - lerp(r1, r2, t); }; };
const ell = (c, r) => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = len(a, b, d), k1 = len(a / r[0], b / r[1], d / r[2]); return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; };
const box = (c, h, r, rx = 0) => { const cs = Math.cos(rx), sn = Math.sin(rx); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const yy = y * cs + z * sn, zz = -y * sn + z * cs, a = Math.abs(x) - h[0] + r, b = Math.abs(yy) - h[1] + r, d = Math.abs(zz) - h[2] + r; return len(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; }; };
const ringSDF = (c, R, r, tilt = 0, sy = 1) => { const cs = Math.cos(tilt), sn = Math.sin(tilt); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const yy = y * cs + z * sn, zz = (-y * sn + z * cs) / sy; return len(len(x, zz) - R, yy) - r; }; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const both = (f) => [f(1), f(-1)];

const hairLocks = [
  // [root, tip, r0, r1]
  [[0, 1.6, 0.06], [-0.13, 1.6, 0.235], 0.085, 0.022], [[0.05, 1.6, 0.07], [0.02, 1.565, 0.25], 0.08, 0.018], [[0.1, 1.59, 0.05], [0.16, 1.53, 0.215], 0.075, 0.018],
  [[-0.1, 1.6, 0.03], [-0.225, 1.53, 0.14], 0.08, 0.016], [[0, 1.64, 0], [-0.1, 1.78, 0.12], 0.09, 0.012], [[0.03, 1.64, -0.03], [0.09, 1.79, 0.03], 0.085, 0.01],
  [[0, 1.6, -0.08], [0.02, 1.74, -0.17], 0.1, 0.01], [[0.1, 1.55, -0.08], [0.21, 1.62, -0.16], 0.09, 0.012], [[-0.1, 1.55, -0.08], [-0.21, 1.63, -0.15], 0.09, 0.012],
  [[0.06, 1.45, -0.13], [0.12, 1.35, -0.2], 0.085, 0.014], [[-0.06, 1.45, -0.13], [-0.13, 1.36, -0.2], 0.085, 0.014], [[0, 1.47, -0.14], [0, 1.32, -0.21], 0.09, 0.014],
  [[0.16, 1.52, 0], [0.205, 1.4, 0.06], 0.05, 0.014], [[-0.16, 1.52, 0], [-0.205, 1.4, 0.06], 0.05, 0.014],
];
const HEAD = ['head'], ARMS = ['chest', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'], LEGS = ['hips', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
// name, colour, smoothness inside the group, allowed bones, primitives
const groups = [
  { c: '#d3936c', k: 0.03, b: HEAD, mat: MAT.smooth, f: [ell([0, 1.44, 0.005], [0.178, 0.185, 0.175]), ell([0, 1.355, 0.06], [0.115, 0.085, 0.105]), ell([0, 1.405, 0.182], [0.021, 0.02, 0.024]), ...both((s) => ell([s * 0.178, 1.425, 0.0], [0.028, 0.045, 0.03]))] },
  { c: '#c5845f', k: 0.03, b: ['chest', 'head'], mat: MAT.smooth, f: [cone([0, 1.14, -0.01], [0, 1.3, 0.0], 0.062, 0.062)] },
  { c: '#d3936c', k: 0.022, b: ['handL', 'handR', 'foreL', 'foreR'], mat: MAT.smooth, f: both((s) => (x, y, z) => { let d = ell([s * 0.482, 0.742, 0.012], [0.044, 0.05, 0.038])(x, y, z); d = smin(d, cone([s * 0.5, 0.722, 0.022], [s * 0.532, 0.672, 0.026], 0.021, 0.017)(x, y, z), 0.02); d = smin(d, cone([s * 0.496, 0.716, -0.012], [s * 0.522, 0.668, -0.012], 0.021, 0.017)(x, y, z), 0.02); return smin(d, cone([s * 0.462, 0.75, 0.04], [s * 0.468, 0.705, 0.068], 0.019, 0.016)(x, y, z), 0.02); }) },
  { c: '#241b3f', k: 0.045, b: HEAD, mat: MAT.wood, f: [(x, y, z) => Math.max(ell([0, 1.475, -0.02], [0.2, 0.19, 0.19])(x, y, z), -(y - 1.475 + (z - 0.02) * -0.9 + 0.0) , z - 0.13), ...hairLocks.map((l) => cone(...l))] },
  // hoodie
  { c: '#f58a34', k: 0.055, b: ['hips', ...ARMS], mat: MAT.smooth, f: [ell([0, 1.03, 0], [0.175, 0.17, 0.128]), ell([0, 0.86, 0.004], [0.168, 0.15, 0.13]), ...both((s) => cone([s * 0.14, 1.115, 0], [s * 0.32, 0.93, 0], 0.076, 0.07)), ...both((s) => cone([s * 0.32, 0.93, 0], [s * 0.43, 0.803, 0.006], 0.07, 0.062))] },
  { c: '#ff9f46', k: 0.05, b: ['chest'], mat: MAT.smooth, f: [ringSDF([0, 1.185, -0.025], 0.105, 0.046, -0.32, 1.05), ell([0, 1.12, -0.13], [0.115, 0.1, 0.06])] },
  { c: '#ffe6c4', k: 0.02, b: ['hips', ...ARMS], mat: MAT.smooth, f: [ringSDF([0, 0.745, 0.004], 0.137, 0.024, 0, 0.8), ...both((s) => cone([s * 0.425, 0.809, 0.006], [s * 0.449, 0.781, 0.01], 0.053, 0.05))] },
  { c: '#ffe6c4', k: 0.01, b: ['chest'], mat: MAT.smooth, f: both((s) => cone([s * 0.042, 1.13, 0.128], [s * 0.05, 1.01, 0.142], 0.0095, 0.012)) },
  { c: '#d96f22', k: 0.02, b: ['chest', 'hips'], mat: MAT.smooth, f: [(x, y, z) => Math.max(ell([0, 0.86, 0.012], [0.176, 0.158, 0.138])(x, y, z), box([0, 0.86, 0.12], [0.1, 0.055, 0.08], 0.02)(x, y, z))] },
  // trousers
  { c: '#2d2f63', k: 0.05, b: LEGS, mat: MAT.smooth, f: [ell([0, 0.71, 0], [0.142, 0.1, 0.115]), ...both((s) => cone([s * 0.082, 0.68, 0], [s * 0.115, 0.4, 0.008], 0.086, 0.072)), ...both((s) => cone([s * 0.115, 0.4, 0.008], [s * 0.12, 0.175, -0.008], 0.072, 0.066))] },
  { c: '#45488c', k: 0.02, b: LEGS, mat: MAT.smooth, f: [...both((s) => ringSDF([s * 0.12, 0.165, -0.008], 0.05, 0.023)), ...both((s) => box([s * 0.17, 0.47, 0.0], [0.03, 0.06, 0.05], 0.018))] },
  // shoes
  { c: '#2fc4bd', k: 0.04, b: ['footL', 'footR', 'shinL', 'shinR'], mat: MAT.smooth, f: [...both((s) => ell([s * 0.122, 0.085, 0.075], [0.066, 0.056, 0.1])), ...both((s) => cone([s * 0.12, 0.085, -0.015], [s * 0.12, 0.135, -0.012], 0.06, 0.055))] },
  { c: '#fff3df', k: 0.012, b: ['footL', 'footR'], mat: MAT.smooth, f: [...both((s) => (x, y, z) => Math.max(ell([s * 0.122, 0.03, 0.045], [0.074, 0.06, 0.135])(x, y, z), y - 0.052, -(y - 0.006))), ...both((s) => ell([s * 0.122, 0.08, 0.152], [0.046, 0.034, 0.03]))] },
  // headphones
  { c: '#f2ece6', k: 0.012, b: HEAD, mat: MAT.smooth, f: [(x, y, z) => Math.max(len(len(x, y - 1.475) - 0.212, z * 0.55 + 0.004) - 0.0165, 1.47 - y), ...both((s) => (x, y, z) => Math.max(len(y - 1.44, z + 0.004) - 0.07, Math.abs(x - s * 0.205) - 0.027) - 0.006)] },
  { c: pal.cyan, k: 0.01, b: HEAD, mat: MAT.smooth, e: 1, f: both((s) => (x, y, z) => Math.max(Math.abs(len(y - 1.44, z + 0.004) - 0.045) - 0.009, Math.abs(x - s * 0.236) - 0.006)) },
  // cartridge backpack
  { c: '#7d3fa6', k: 0.02, b: ['chest'], mat: MAT.smooth, f: [box([0, 0.965, -0.198], [0.135, 0.165, 0.068], 0.03), box([0, 0.9, -0.268], [0.098, 0.075, 0.03], 0.02)] },
  { c: '#5a2a80', k: 0.015, b: ['chest'], mat: MAT.smooth, f: [box([0, 1.075, -0.24], [0.115, 0.042, 0.04], 0.015), ...both((s) => ringSDF([s * 0.098, 1.0, -0.055], 0.13, 0.017, Math.PI / 2, 1.05)).map((f, i) => (x, y, z) => { const s = i ? -1 : 1; const dx = x - s * 0.105, r = len(y - 1.0, (z + 0.006) * 1.3) - 0.158; return Math.max(len(Math.max(0, Math.abs(dx) - 0.014), r) - 0.011, z - 0.2); })] },
  { c: pal.cyan, k: 0.01, b: ['chest'], mat: MAT.smooth, e: 1, f: [box([0, 1.076, -0.284], [0.07, 0.013, 0.008], 0.005)] },
];
for (const g of groups) { g.rgb = new Color(g.c).toArray(); g.idx = g.b.map((n) => names.indexOf(n)); }

function sample(x, y, z) {
  let best = 1e9, gi = 0;
  for (let i = 0; i < groups.length; i++) { const g = groups[i]; let d = 1e9; for (const f of g.f) d = d > 1e8 ? f(x, y, z) : smin(d, f(x, y, z), g.k); if (d < best) { best = d; gi = i; } }
  sample.g = gi; return best;
}

function surfaceNets(cell) {
  const lo = [-0.62, -0.02, -0.36], n = [Math.ceil(1.24 / cell), Math.ceil(1.86 / cell), Math.ceil(0.7 / cell)];
  const S = (n[0] + 1) * (n[1] + 1), F = new Float32Array(S * (n[2] + 1)), at = (i, j, k) => i + (n[0] + 1) * (j + (n[1] + 1) * k);
  const Q = 6, far = Q * cell * 1.5; // skip blocks that cannot contain the surface
  for (let k0 = 0; k0 <= n[2]; k0 += Q) for (let j0 = 0; j0 <= n[1]; j0 += Q) for (let i0 = 0; i0 <= n[0]; i0 += Q) {
    const h = (Q - 1) / 2, d = sample(lo[0] + (i0 + h) * cell, lo[1] + (j0 + h) * cell, lo[2] + (k0 + h) * cell), skip = Math.abs(d) > far;
    for (let k = k0; k < Math.min(k0 + Q, n[2] + 1); k++) for (let j = j0; j < Math.min(j0 + Q, n[1] + 1); j++) for (let i = i0; i < Math.min(i0 + Q, n[0] + 1); i++) F[at(i, j, k)] = skip ? d : sample(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const id = new Int32Array(F.length).fill(-1), P = [], T = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const v = []; let neg = 0; for (let c = 0; c < 8; c++) { const f = F[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(f); if (f < 0) neg++; }
    if (!neg || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); sx += lerp(a & 1, b & 1, t); sy += lerp((a >> 1) & 1, (b >> 1) & 1, t); sz += lerp(a >> 2, b >> 2, t); m++; }
    id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell);
  }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const f = F[at(i, j, k)] < 0;
    for (const [d, a, b] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) {
      if (f === F[at(i + d[0], j + d[1], k + d[2])] < 0) continue;
      const q = [id[at(i - a[0] - b[0], j - a[1] - b[1], k - a[2] - b[2])], id[at(i - b[0], j - b[1], k - b[2])], id[at(i, j, k)], id[at(i - a[0], j - a[1], k - a[2])]];
      if (!f) q.reverse(); T.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  return { P, T };
}

function weightsFor(x, y, z, allowed) {
  const w = allowed.map((b) => { const nme = names[b]; if ((nme.endsWith('L') && x < -0.004) || (nme.endsWith('R') && x > 0.004)) return [b, 0]; const a = BONES[nme][1], t = TIP[nme]; return [b, 1 / (Math.max(0.012, cone(a, t, 0, 0)(x, y, z)) ** 5)]; });
  w.sort((a, b) => b[1] - a[1]); const top = w.slice(0, 3), s = top.reduce((q, e) => q + e[1], 0); return top.map(([b, v]) => [b, v / s]);
}

/** raw: leave it uncompressed so Blender gets the exact bind pose. */
export async function buildCharacter(file, { raw = false } = {}) {
  const { P, T } = surfaceNets(0.0135), n = P.length / 3, e = 0.004;
  const N = new Float32Array(n * 3), C = new Uint8Array(n * 4), L = new Uint8Array(n * 4), J = [], W = [], UV = new Float32Array(n * 2);
  const b8 = (v) => Math.round(clamp(v) * 255);
  const grad = (x, y, z) => { const g = [sample(x + e, y, z) - sample(x - e, y, z), sample(x, y + e, z) - sample(x, y - e, z), sample(x, y, z + e) - sample(x, y, z - e)], l = len(...g) || 1; return g.map((v) => v / l); };
  for (let i = 0; i < n; i++) {
    let p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    for (let s = 0; s < 2; s++) { const d = clamp(sample(...p), -0.006, 0.006), g = grad(...p); p = p.map((v, a) => v - g[a] * d); }
    const g = grad(...p); sample(...p); const G = groups[sample.g];
    p.forEach((v, a) => { P[i * 3 + a] = v; N[i * 3 + a] = g[a]; });
    let ao = 0; for (const [h, k] of [[0.02, 1.6], [0.05, 1.1], [0.11, 0.6]]) ao += k * Math.max(0, h - sample(p[0] + g[0] * h, p[1] + g[1] * h, p[2] + g[2] * h)) / h;
    const shade = 1 - clamp(ao * 0.33, 0, 0.75);
    G.rgb.forEach((v, a) => { C[i * 4 + a] = b8(Math.sqrt(v)); L[i * 4 + a] = G.e ? b8(Math.sqrt(0.9 * (v + 0.1))) : 0; });
    C[i * 4 + 3] = b8(shade); L[i * 4 + 3] = b8(G.mat); UV[i * 2] = p[0] * 2 + p[2]; UV[i * 2 + 1] = p[1] * 2;
    const w = weightsFor(...p, G.idx); while (w.length < 4) w.push([0, 0]); J.push(...w.map((q) => q[0])); W.push(...w.map((q) => q[1]));
  }
  // small rigid details on the head: eyes, brows, smile
  const k = new Kit(3), dark = '#1c1533', S = { mat: MAT.smooth, bow: 0, wobble: 0, jitter: 0 };
  for (const s of [-1, 1]) {
    k.at(s * 0.068, 1.432, 0.1655, (q) => { q.lathe(0, 0, 0, [[0.0001, 0.014], [0.018, 0.0125], [0.027, 0.006], [0.029, -0.004]].map(([r, h]) => [r, h]).reverse(), { n: 14, c: dark, mat: MAT.smooth, jitter: 0 }); }, { rx: Math.PI / 2 - 0.03, ry: s * 0.36 });
    k.sphere(s * 0.068 + 0.009, 1.446, 0.18, 0.0078, { c: '#ffffff', rings: 5, n: 8, jitter: 0 });
    k.beam([s * 0.036, 1.487, 0.176], [s * 0.106, 1.495, 0.153], 0.013, 0.016, { ...S, c: dark, bow: 0.1, bowDir: 1, seg: 4, chamfer: 0.4 });
  }
  const mouth = Array.from({ length: 7 }, (_, i) => { const t = (i / 6) * 2 - 1; return [t * 0.034 + 0.006, 1.349 + t * t * 0.011 + t * 0.004, 0.1655 - t * t * 0.008]; });
  for (let i = 0; i < 6; i++) k.beam(mouth[i], mouth[i + 1], 0.0085, 0.0085, { ...S, c: '#7a2f35', round: 6, seg: 1 });
  const extra = k.solid.p.length / 3, head = names.indexOf('head');

  const tot = n + extra, cat = (A, B) => { const o = new A.constructor(A.length + B.length); o.set(A); o.set(B, A.length); return o; };
  const C2 = new Uint8Array(extra * 4), L2 = new Uint8Array(extra * 4), J2 = [], W2 = [];
  for (let i = 0; i < extra; i++) { for (let a = 0; a < 3; a++) C2[i * 4 + a] = b8(Math.sqrt(k.solid.c[i * 3 + a])); C2[i * 4 + 3] = 255; L2[i * 4 + 3] = 255; J2.push(head, 0, 0, 0); W2.push(1, 0, 0, 0); }
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buf = doc.createBuffer(), scene = doc.createScene(), acc = (type, arr, norm = false) => doc.createAccessor().setBuffer(buf).setType(type).setArray(arr).setNormalized(norm);
  const w8 = (w) => { const o = new Uint8Array(w.length); for (let i = 0; i < w.length; i += 4) { let s = 0; for (let a = 1; a < 4; a++) s += o[i + a] = Math.round(w[i + a] * 255); o[i] = 255 - s; } return o; };
  const prim = doc.createPrimitive().setMaterial(doc.createMaterial('solid')).setIndices(acc('SCALAR', new Uint32Array([...T, ...Array.from({ length: extra }, (_, i) => n + i)])))
    .setAttribute('POSITION', acc('VEC3', cat(new Float32Array(P), new Float32Array(k.solid.p)))).setAttribute('NORMAL', acc('VEC3', cat(N, new Float32Array(k.solid.n))))
    .setAttribute('TEXCOORD_0', acc('VEC2', packUV(cat(UV, new Float32Array(extra * 2))), true)).setAttribute('COLOR_0', acc('VEC4', cat(C, C2), true)).setAttribute('_LIGHT', acc('VEC4', cat(L, L2), true))
    .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array([...J, ...J2]))).setAttribute('WEIGHTS_0', acc('VEC4', w8([...W, ...W2]), true));
  const nodes = {}, ibm = new Float32Array(names.length * 16), skin = doc.createSkin('rig');
  names.forEach((nme, i) => {
    const [par, p] = BONES[nme], pp = par ? BONES[par][1] : [0, 0, 0];
    nodes[nme] = doc.createNode(nme).setTranslation(p.map((v, a) => v - pp[a])); if (par) nodes[par].addChild(nodes[nme]); skin.addJoint(nodes[nme]);
    ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1], i * 16);
  });
  skin.setInverseBindMatrices(acc('MAT4', ibm)).setSkeleton(nodes.hips);
  scene.addChild(nodes.hips).addChild(doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(prim)).setSkin(skin));

  // The cursor: his tool, his light, his logo. Tip points up; origin at the grip.
  const cur = new Kit(9), shape = [[0, 1.12], [0.36, 0.42], [0.15, 0.43], [0.3, 0.12], [0.17, 0.06], [0.03, 0.37], [-0.15, 0.23]].map(([x, y]) => [x * 0.95, y * 0.95 + 0.05]);
  const mid = [0.09, 0.62], put = (sc, z) => shape.map(([x, y]) => ({ x: mid[0] + (x - mid[0]) * sc, y: mid[1] + (y - mid[1]) * sc, z }));
  const { Vector3 } = await import('three'), vv = (a) => a.map((p) => new Vector3(p.x, p.y, p.z)), tri = [[0, 6, 5], [0, 5, 2], [0, 2, 1], [2, 5, 4], [2, 4, 3]];
  const slabs = (sc, z, c, glow) => { const f = vv(put(sc, z)), b = vv(put(sc, -z)), col = cur.color(c, 0); for (const t of tri) { cur.poly(t.map((i) => f[i]), col, { glow, mat: MAT.smooth }); cur.poly([...t].reverse().map((i) => b[i]), col, { glow, mat: MAT.smooth }); } for (let i = 0; i < 7; i++) { const j = (i + 1) % 7; cur.poly([f[j], f[i], b[i], b[j]], col, { glow, mat: MAT.smooth }); } };
  slabs(1, 0.032, '#3b1d4d', false); slabs(0.86, 0.046, pal.emberHot, true);
  cur.beam([0.1, 0.32, 0], [0.235, -0.24, 0], 0.045, 0.045, { round: 8, c: '#3b1d4d', mat: MAT.smooth, bow: 0 });
  const cm = doc.createMesh('cursor');
  for (const kind of ['solid', 'glow']) { const g = cur[kind], m = g.p.length / 3, c = new Uint8Array(m * 4), l = new Uint8Array(m * 4); for (let i = 0; i < m; i++) { for (let a = 0; a < 3; a++) c[i * 4 + a] = b8(Math.sqrt(g.c[i * 3 + a])); c[i * 4 + 3] = 255; l[i * 4 + 3] = 255; } cm.addPrimitive(doc.createPrimitive().setMaterial(doc.createMaterial(kind)).setAttribute('POSITION', acc('VEC3', new Float32Array(g.p))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.n))).setAttribute('TEXCOORD_0', acc('VEC2', packUV(new Float32Array(g.u)), true)).setAttribute('COLOR_0', acc('VEC4', c, true)).setAttribute('_LIGHT', acc('VEC4', l, true))); }
  scene.addChild(doc.createNode('cursor').setMesh(cm));
  await doc.transform(weld());
  if (!raw) await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
  await io.write(file, doc);
  console.log(`character.glb    ${String(T.length / 3 + extra / 3).padStart(7)} tris  ${String(Math.round(statSync(file).size / 1024)).padStart(5)} KB`);
}
