import { Vector3 } from 'three';
import { Kit, MAT, V } from '../lib/kit.mjs';
import { pal } from '../../src/world/palette.js';

function pine(seed, { h = 6.4, r = 1.75, tiers = 9, fronds = 12, seg = 3, base = pal.pine, tip = pal.pineTip } = {}) {
  const k = new Kit(seed), rr = k.r;
  k.log([0, -0.4, 0], [rr.range(-0.1, 0.1), h * 0.93, 0], 0.38, { c: pal.woodDark, taper: 0.2, seg: seg > 2 ? 4 : 2, round: seg > 2 ? 7 : 5 });
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y = 1.0 + (h - 1.15) * f ** 0.93, R = r * (1 - f) ** 0.82 + 0.16, n = Math.max(5, Math.round(fronds * (1 - f * 0.5)));
    const off = rr() * 6.28, drop = 0.62 * R + 0.12;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * 6.283 + rr.range(-0.12, 0.12), L = R * rr.range(0.84, 1.14), w = (6.283 * R) / n * rr.range(0.8, 1.1), dy = rr.range(-0.08, 0.08);
      const out = V(Math.sin(a), 0, Math.cos(a)), side = V(out.z, 0, -out.x);
      const col = k.color(base, 0.1), tc = k.color(tip, 0.08);
      const at = (q, s) => {
        const ww = w * s;
        return out.clone().multiplyScalar(L * q).addScaledVector(side, ww).add(V(0, y + dy - drop * q ** 1.7 + 0.30 * q * (1 - q) - Math.abs(s) * 0.07 * w, 0));
      };
      const nj = seg > 2 ? 5 : 3, half = (q) => 0.66 * (Math.sin(Math.min(1, q * 1.25 + 0.2) * 3.1416 * 0.62) * (1 - q ** 3)) + 0.01; // each bough is a midrib with sprays that point outward and get shorter towards the tip
      for (let j = 0; j < nj; j++) {
        const q0 = j / nj, q1 = (j + 1) / nj, mixc = (q) => q ** 1.6 * 0.72 + f * 0.18, u = mixc((q0 + q1) / 2);
        const c = col.map((v, x) => v + (tc[x] - v) * u);
        for (const s of [-1, 1]) {
          const nn = (q, e) => out.clone().multiplyScalar(0.55 + 0.3 * q).add(V(0, 0.75, 0)).addScaledVector(side, e * 0.4).normalize();
          const P = [at(q0, 0), at(q0, s * half(q0) * 0.6), at(Math.min(1.02, q1 + 0.07), s * half(q1) * (1.05 + 0.15 * (j % 2))), at(q1, 0)], Nn = [nn(q0, 0), nn(q0, s), nn(q1, s), nn(q1, 0)];
          k.poly(s > 0 ? P : P.reverse(), c, { mat: MAT.leaf, normals: s > 0 ? Nn : Nn.reverse(), shade: s > 0 ? [0.42 + 0.75 * q0, 0.42 + 0.75 * q0, 0.42 + 0.75 * q1, 0.55 + 0.75 * q1] : [0.55 + 0.75 * q1, 0.42 + 0.75 * q1, 0.42 + 0.75 * q0, 0.42 + 0.75 * q0] });
        }
      }
    }
  }
  k.collide(0, 0, 0.42, 5);
  return k;
}

function broadleaf(seed, { h = 4.6, spread = 1.75, cards = 165, clusters = 7, base = pal.crimson, tip = pal.crimsonTip, size = 0.41, lean = 0.5 } = {}) {
  const k = new Kit(seed), r = k.r, top = V(lean * r.sign(), h * 0.62, r.range(-0.3, 0.3));
  const mid = V(top.x * 0.2, h * 0.32, top.z * 0.9);
  k.log([0, -0.4, 0], mid, 0.55, { c: pal.woodDark, taper: 0.7, round: 7, seg: 2 }).log(mid, top, 0.4, { c: pal.woodDark, taper: 0.6, round: 7, seg: 2 });
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); k.beam([Math.sin(a) * 0.72, -0.22, Math.cos(a) * 0.72], [Math.sin(a) * 0.1, 0.62, Math.cos(a) * 0.1], 0.2, 0.26, { c: pal.woodDark, seg: 3, round: 6, bow: 0.13, bowDir: -1, taper: 0.8 }); }
  const cen = V(top.x, h * 0.86, top.z), C = [];
  for (let i = 0; i < clusters; i++) {
    const a = (i / (clusters - 1)) * 6.283 + r() * 0.5, last = i === clusters - 1;
    const p = last ? cen.clone().add(V(0, spread * 0.55, 0)) : cen.clone().add(V(Math.sin(a) * spread * r.range(0.75, 1.05), r.range(-0.35, 0.4) * spread * 0.7, Math.cos(a) * spread * r.range(0.75, 1.05)));
    C.push([p, spread * r.range(0.62, 0.82)]);
    k.log(top.clone().add(V(0, -0.35, 0)), p, 0.2, { c: pal.woodDark, taper: 0.4, round: 5, seg: 2 });
  }
  const lo = cen.y - spread, hi = cen.y + spread * 1.3;
  const inner = k.color(base, 0).map((v) => v * 0.42);
  for (const [p, R] of C) {
    k.lathe(p.x, p.y, p.z, [[0.01, -R * 0.72], [R * 0.6, -R * 0.4], [R * 0.76, 0], [R * 0.55, R * 0.5], [0.01, R * 0.74]], { n: 7, mat: MAT.leaf, c: base, jitter: 0 });
    for (let q = k.solid.c.length - 7 * 4 * 6 * 3; q < k.solid.c.length; q += 3) for (let a = 0; a < 3; a++) k.solid.c[q + a] = inner[a];
    for (let i = 0; i < cards; i++) {
      const y = 1 - ((i + 0.5) / cards) * 2, rad = Math.sqrt(1 - y * y), t = i * 2.39996 + r() * 0.3;
      const d = V(Math.cos(t) * rad, y, Math.sin(t) * rad), P = p.clone().addScaledVector(d, R * r.range(0.74, 1.08));
      if (C.some(([q, Q]) => q !== p && P.distanceTo(q) < Q * 0.66)) continue;
      const n = d.clone().lerp(P.clone().sub(cen).normalize(), 0.45).add(V(0, 0.18, 0)).normalize();
      const g = Math.min(1, Math.max(0, (P.y - lo) / (hi - lo))) * 0.7 + Math.max(0, d.y) * 0.4 + r.range(-0.12, 0.12);
      const a = k.color(base, 0.1), b = k.color(tip, 0.08), c = a.map((v, x) => v * 0.8 + (b[x] - v * 0.8) * Math.min(1, Math.max(0, g)));
      const s = size * r.range(0.7, 1.25);
      const f = d.clone().add(V(r.range(-0.7, 0.7), r.range(-0.7, 0.7), r.range(-0.7, 0.7))).normalize(), u = f.clone().cross(V(r(), r(), r())).normalize(), v = f.clone().cross(u);
      const pt = (x, y2, lift = 0) => P.clone().addScaledVector(u, x * s).addScaledVector(v, y2 * s).addScaledVector(f, lift * s);
      if (size > 0.6) { k.poly([pt(0, -0.62), pt(0.46, -0.1), pt(0.3, 0.42), pt(-0.12, 0.62), pt(-0.46, 0.06)], c, { mat: MAT.leaf, normals: [n, n, n, n, n], shade: [0.8, 1, 1.12, 1.15, 0.95] }); continue; } // the distant version
      for (const e of [-1, 1]) { const nn = n.clone().addScaledVector(u, e * 0.38).normalize(), q = [pt(0, -0.72), pt(e * 0.4, -0.2, -0.12), pt(e * 0.33, 0.3, -0.12), pt(0, 0.85, -0.04)], sh = [0.72, 0.98, 1.12, 1.22].map((x) => x * (e > 0 ? 1.07 : 0.9)); k.poly(e > 0 ? q : q.reverse(), c, { mat: MAT.leaf, normals: [nn, nn, nn, nn], shade: e > 0 ? sh : sh.reverse() }); }
    }
  }
  k.collide(0, 0, 0.5, 4);
  return k;
}

function bush(seed, base, tip) {
  const k = new Kit(seed), r = k.r;
  for (let i = 0; i < 95; i++) {
    const a = r() * 6.283, e = Math.acos(r()), d = V(Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e)), s = 0.3 * r.range(0.7, 1.3);
    const P = d.clone().multiply(V(0.8, 0.62, 0.8)).multiplyScalar(r.range(0.8, 1.05)), n = d.clone().add(V(0, 0.3, 0)).normalize();
    const u = V(-d.z, 0.2, d.x).normalize(), v = d.clone().multiplyScalar(0.6).add(V(0, 0.8, 0)).normalize(), c0 = k.color(base, 0.1), c1 = k.color(tip, 0.1), g = d.y * 0.8 + r() * 0.2;
    const col = c0.map((q, x) => q + (c1[x] - q) * g), up = (x, y, z) => P.clone().addScaledVector(u, x * s).addScaledVector(v, y * s).addScaledVector(d, z * s);
    for (const e of [-1, 1]) { const nn = n.clone().addScaledVector(u, e * 0.35).normalize(), q = [up(0, -0.6, 0), up(e * 0.27, -0.12, -0.1), up(e * 0.22, 0.32, -0.12), up(0, 0.9, 0.02)], sh = [0.5, 0.88, 1.08, 1.2].map((x) => x * (e > 0 ? 1.06 : 0.92)); k.poly(e > 0 ? q : q.reverse(), col, { mat: MAT.leaf, normals: [nn, nn, nn, nn], shade: e > 0 ? sh : sh.reverse() }); }
  }
  k.lathe(0, -0.1, 0, [[0.62, 0], [0.66, 0.25], [0.4, 0.55], [0.01, 0.66]], { n: 7, c: base, mat: MAT.leaf });
  return k;
}

function flowers(seed, cols) {
  const k = new Kit(seed), r = k.r;
  for (let i = 0; i < 11; i++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * 0.5, x = Math.sin(a) * q, z = Math.cos(a) * q, h = r.range(0.3, 0.62), tx = x + r.range(-0.08, 0.08), tz = z + r.range(-0.08, 0.08), up = V(0, 1, 0);
    const g = k.color(pal.grassTip, 0.1), s = V(0.014, 0, 0.01);
    k.poly([V(x, 0, z).sub(s), V(x, 0, z).add(s), V(tx, h, tz).add(s), V(tx, h, tz).sub(s)], g, { mat: MAT.leaf, normals: [up, up, up, up], shade: [0.4, 0.4, 1, 1] });
    for (const e of [-1, 1]) { const b = a + e * 1.5, o = V(Math.sin(b), 0, Math.cos(b)), sd = V(o.z, 0, -o.x), m = V(x + (tx - x) * 0.3, h * (0.3 + 0.12 * e), z + (tz - z) * 0.3), L = h * 0.36; k.poly([m, m.clone().addScaledVector(o, L * 0.5).addScaledVector(sd, 0.028).add(V(0, L * 0.42, 0)), m.clone().addScaledVector(o, L).add(V(0, L * 0.4, 0)), m.clone().addScaledVector(o, L * 0.5).addScaledVector(sd, -0.028).add(V(0, L * 0.42, 0))], g, { mat: MAT.leaf, normals: [up, up, up, up], shade: [0.6, 0.95, 1.15, 0.95] }); }
    const c = k.color(r.pick(cols), 0.08), R = r.range(0.075, 0.125), n = 5, tilt = r.range(-0.12, 0.12);
    for (let p = 0; p < n; p++) {
      const b = (p / n) * 6.283 + a, f = (ang, rad, y) => V(tx + Math.sin(ang) * rad, h + y + Math.sin(ang) * tilt * rad * 4, tz + Math.cos(ang) * rad);
      k.poly([f(b, 0.012, 0), f(b - 0.52, R * 0.8, 0.035), f(b, R * 1.15, 0.03), f(b + 0.52, R * 0.8, 0.035)], c, { mat: MAT.leaf, normals: [up, up, up, up], shade: [0.7, 1.15, 1.25, 1.15] });
    }
    k.poly([0, 1, 2, 3].map((e) => V(tx + Math.sin(e * 1.57) * 0.032, h + 0.03, tz + Math.cos(e * 1.57) * 0.032)), k.color(pal.emberHot, 0), { mat: MAT.leaf, normals: [up, up, up, up] });
  }
  return k;
}

/** An outcrop: one broken mass, the pieces that came off it, a darker foot where it meets the soil, and tufts in the cracks. */
const rock = (seed, o, chips = 3) => { const k = new Kit(seed), r = k.r, sx = o.sx ?? 1, sz = o.sz ?? 1; k.rock(0, 0.25, 0, 1.12, { crisp: true, moss: 0.3, ...o });
  for (let i = 0; i < chips; i++) { const a = (i / chips) * 6.283 + r.range(-0.5, 0.5), s = r.range(0.2, 0.42); k.rock(Math.sin(a) * (0.72 * sx + s * 0.35), s * 0.18, Math.cos(a) * (0.72 * sz + s * 0.35), s, { sx: r.range(0.8, 1.3), sy: r.range(0.6, 1.25), sz: r.range(0.8, 1.2), detail: 1, crisp: true, moss: r.range(0.1, 0.4), c: r.pick([pal.rock, '#7b6590', '#a07f97']) }); }
  for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = r.range(0.86, 1.05), x = Math.sin(a) * d * sx, z = Math.cos(a) * d * sz, h = r.range(0.22, 0.46), lean = r.range(0.05, 0.16), w = 0.03, c = k.color(i % 3 ? pal.grass : pal.grassTip, 0.06), up = V(0, 1, 0); k.poly([V(x - Math.cos(a) * w, -0.05, z + Math.sin(a) * w), V(x + Math.cos(a) * w, -0.05, z - Math.sin(a) * w), V(x + Math.sin(a) * lean, h, z + Math.cos(a) * lean)], c, { mat: MAT.leaf, normals: [up, up, up] }); }
  const p = k.solid.p, c = k.solid.c, m = k.solid.m; if (typeof p[0] === 'number') for (let i = 0; i < p.length / 3; i++) if (m[i] !== MAT.leaf) { const f = 0.5 + 0.5 * Math.min(1, Math.max(0, (p[i * 3 + 1] + 0.12) / 0.55)); c[i * 3] *= f; c[i * 3 + 1] *= f; c[i * 3 + 2] *= 0.25 + f * 0.75; }
  return k; };
function slab(seed) { const k = new Kit(seed), n = 7, r = k.r, R = Array.from({ length: n }, () => r.range(0.4, 0.56));
  const p = (i, s, y) => V(Math.sin((i / n) * 6.283) * R[i % n] * s, y, Math.cos((i / n) * 6.283) * R[i % n] * s), c = k.color(pal.pathLight, 0.1);
  k.poly(Array.from({ length: n }, (_, i) => p(i, 0.9, 0.075)), c, { mat: MAT.stone });
  for (let i = 0; i < n; i++) { k.poly([p(i, 1, 0.035), p(i + 1, 1, 0.035), p(i + 1, 0.9, 0.075), p(i, 0.9, 0.075)], c.map((v) => v * 1.1), { mat: MAT.stone }); k.poly([p(i, 1.02, -0.12), p(i + 1, 1.02, -0.12), p(i + 1, 1, 0.035), p(i, 1, 0.035)], c.map((v) => v * 0.6), { mat: MAT.stone }); }
  return k; }
function mushrooms() { const k = new Kit(77); // the glow belongs to the gills and the spots; the cap itself keeps its form
  for (const [x, z, s, tilt] of [[0, 0, 1.1, 0.03], [0.26, 0.13, 0.66, 0.07], [-0.22, 0.17, 0.5, -0.06], [0.08, -0.26, 0.58, 0.05], [-0.15, -0.14, 0.32, -0.03]]) {
    const cx = x + tilt, y = 0.3 * s; k.lathe(x, 0, z, [[0.062 * s, -0.05], [0.04 * s, 0.08 * s], [0.032 * s, 0.2 * s], [0.045 * s, 0.33 * s]], { n: 8, c: pal.cream, mat: MAT.smooth }); k.lathe(x + tilt * 0.4, 0.2 * s, z, [[0.036 * s, 0.03 * s], [0.075 * s, 0], [0.04 * s, 0.035 * s]], { n: 8, c: '#e9cfd8', mat: MAT.smooth });
    k.lathe(cx, y, z, [[0.045 * s, 0.028 * s], [0.12 * s, 0.018 * s], [0.196 * s, -0.004 * s]], { n: 14, c: '#46f0e2', glow: true, jitter: 0.02 });
    k.lathe(cx, y, z, [[0.196 * s, -0.006 * s], [0.214 * s, 0.014 * s], [0.2 * s, 0.062 * s], [0.155 * s, 0.118 * s], [0.085 * s, 0.158 * s], [0.004, 0.172 * s]], { n: 14, mat: MAT.smooth, colors: ['#7ff2e6', '#1fa9b4', '#177e9c', '#1b6a94', '#2b6ba4'], c: '#177e9c', jitter: 0.02 });
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + x * 9, e = [0.42, 0.62, 0.8, 0.5, 0.72, 0.92][i], rr = Math.cos(e * 1.25) * 0.2 * s, yy = y + (0.03 + Math.sin(e * 1.25) * 0.145) * s; k.sphere(cx + Math.sin(a) * rr, yy, z + Math.cos(a) * rr, (0.013 + 0.007 * (i % 3)) * s, { c: '#c8fff4', glow: true, n: 6 }); } }
  return k; }

const np = (kit) => ({ kit, bake: false });
export const flora = () => ({
  pineA: np(pine(11)), pineB: np(pine(12, { h: 7.8, r: 1.65, tiers: 11, base: '#16627a', tip: '#4fc6bd' })), pineC: np(pine(13, { h: 4.2, r: 1.45, tiers: 6, fronds: 11 })),
  pineLo: np(pine(11, { tiers: 6, fronds: 7, seg: 1 })),
  crimson: np(broadleaf(21)), magenta: np(broadleaf(22, { h: 5.4, spread: 1.95, base: pal.plum, tip: pal.plumTip })), ember: np(broadleaf(23, { h: 3.9, spread: 1.5, base: '#b0412f', tip: '#ffa04e' })),
  crimsonLo: np(broadleaf(21, { cards: 34, size: 0.82 })), magentaLo: np(broadleaf(22, { h: 5.4, spread: 1.95, base: pal.plum, tip: pal.plumTip, cards: 34, size: 0.86 })), emberLo: np(broadleaf(23, { h: 3.9, spread: 1.5, base: '#b0412f', tip: '#ffa04e', cards: 30, size: 0.78 })),
  bushTeal: np(bush(31, pal.pine, pal.pineTip)), bushRed: np(bush(32, '#8c2350', pal.crimsonTip)),
  flowersA: np(flowers(41, [pal.cream, '#ffffff', '#ffd9ec'])), flowersB: np(flowers(42, [pal.magenta, '#ff86b0', '#b46bff'])), flowersC: np(flowers(43, [pal.emberHot, pal.ember, '#ffd76a'])),
  rockA: np(rock(51, { sx: 1.25, sy: 0.75 })), rockB: np(rock(52, { sx: 0.8, sy: 1.3, moss: 0.45 })), rockC: np(rock(53, { sx: 1.1, sy: 0.55, sz: 0.8 })),
  slabA: np(slab(61)), slabB: np(slab(62)), mushrooms: np(mushrooms()),
});
