// Finds what stands in a model more than once. Every `at` of the kit and every lantern, window, cushion, wall and roof leaves a mark: which triangles it made, and where.
// Marks whose triangles are the same piece seen in their own frame become one group; the exporter keeps that piece once and writes down where the copies stand (`copies` in the extras of its node).
// The light of a copy is the light of the piece times a colour, an openness and a lean: a few numbers, fitted to what was baked at every place.
import { Matrix4, Quaternion, Vector3 } from 'three';

import { Kit } from './kit.mjs';

const LEAST = 2, WORTH = 2500, MOST = 8, UNLIKE = 0.17; // copies, triangles saved (fewer are not worth a draw call), groups per part, and how far (0..1) the light of a copy may be off
const v = new Vector3(), n = new Vector3(), q = new Quaternion();
const range = (g, [a, b], k) => g.slice(a * k, b * k);

/** The triangles of a mark in its own frame. */
function own(g, r, inv) {
  const P = range(g.p, r, 3), N = range(g.n, r, 3), p = new Float32Array(P.length), nn = new Float32Array(P.length); q.setFromRotationMatrix(new Matrix4().extractRotation(inv));
  for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(inv).toArray(p, i); n.set(N[i], N[i + 1], N[i + 2]).applyQuaternion(q).normalize().toArray(nn, i); }
  return { p, n: nn };
}
const mean = (c) => { const s = [1e-6, 1e-6, 1e-6]; for (let i = 0; i < c.length; i++) s[i % 3] += c[i]; return s.map((e) => (e * 3) / c.length); };

/** [{ marks, tint, shine }]: pieces that are the same but for their colour. tint and shine are what that differs by, for what is lit and for what glows. */
export function findCopies(kit) {
  const by = new Map();
  for (const m of kit.marks ?? []) { const s = m.solid[1] - m.solid[0], g = m.glow[1] - m.glow[0]; if (s + g < 90) continue; const ids = range(kit.solid.m, m.solid, 1); let hash = 7; for (let i = 0; i < ids.length; i += 3) hash = (hash * 31 + Math.round(ids[i] * 16) + 1) | 0; const key = `${s}/${g}/${hash}`; if (!by.has(key)) by.set(key, []); by.get(key).push(m); }
  const groups = [];
  for (const list of by.values()) {
    if (list.length < LEAST) continue; const sets = [];
    for (const m of list) {
      const inv = m.at.clone().invert(), a = own(kit.solid, m.solid, inv), b = own(kit.glow, m.glow, inv), c = Float32Array.from(range(kit.solid.c, m.solid, 3), (e) => Math.sqrt(Math.max(0, e))), t = mean(range(kit.solid.c, m.solid, 3)), d = Float32Array.from(range(kit.glow.c, m.glow, 3), (e) => Math.sqrt(Math.max(0, e))), u = mean(range(kit.glow.c, m.glow, 3)); let put = false;
      for (const s of sets) {
        let sum = 0, top = 0; const tint = t.map((e, i) => e / s.t[i]), shine = u.map((e, i) => e / s.u[i]), off = (x, y, k) => { let o = 0; for (let i = 0; i < x.length; i++) o += Math.abs(x[i] - y[i] * k[i % 3]); return o / Math.max(1, x.length); }; for (const [x, y] of [[a.p, s.a.p], [b.p, s.b.p]]) for (let i = 0; i < x.length; i += 3) { const d = (x[i] - y[i]) ** 2 + (x[i + 1] - y[i + 1]) ** 2 + (x[i + 2] - y[i + 2]) ** 2; sum += d; top = Math.max(top, d); }
        const rms = Math.sqrt((sum * 3) / (a.p.length + b.p.length)); if (rms > Math.min(0.03, Math.max(0.004, s.size * 0.02)) || top > 0.02) continue;
        if (off(c, s.c, tint.map(Math.sqrt)) > 0.1 || off(d, s.d, shine.map(Math.sqrt)) > 0.06) continue;
        put = true; if (s.marks.some((o) => o.solid[0] === m.solid[0] && o.glow[0] === m.glow[0])) break; // the same triangles under two marks: a piece that is all its frame holds
        s.marks.push(m); s.tint.push(tint); s.shine.push(shine); break;
      }
      if (!put) { let size = 0; for (const x of [a.p, b.p]) for (const e of x) size = Math.max(size, Math.abs(e)); sets.push({ a, b, c, d, t, u, size, marks: [m], tint: [[1, 1, 1]], shine: [[1, 1, 1]] }); }
    }
    for (const s of sets) if (s.marks.length >= LEAST) groups.push(s);
  }
  // the largest savings first; a mark that lies in, or around, one already taken is no longer free
  const taken = [[], []], free = (m) => [m.solid, m.glow].every(([a, b], k) => !taken[k].some(([c, d]) => a < d && c < b)), worth = (g) => (g.marks.length - 1) * (g.a.p.length + g.b.p.length) / 9, out = [];
  const trim = (g) => { const keep = g.marks.map(free); return { ...g, marks: g.marks.filter((_, i) => keep[i]), tint: g.tint.filter((_, i) => keep[i]), shine: g.shine.filter((_, i) => keep[i]) }; };
  for (let left = groups; left.length && out.length < MOST;) {
    left = left.map(trim).filter((g) => g.marks.length >= LEAST && worth(g) >= WORTH).sort((a, b) => worth(b) - worth(a)); const g = left.shift(); if (!g) break;
    for (const m of g.marks) { if (m.solid[1] > m.solid[0]) taken[0].push(m.solid); if (m.glow[1] > m.glow[0]) taken[1].push(m.glow); } out.push(g);
  }
  return out;
}

/** Runs a building script twice. The first time every piece has a dice of its own, which shows what there is several of; the second time only those pieces do, and all others look as they always did. */
export function withCopies(make) {
  const kits = (made) => [made.kit ?? made, ...Object.values(made.parts ?? {}).map((p) => p.kit)], plan = new Map(), count = Kit.made;
  Kit.plan = 'all'; for (const k of kits(make())) { const keys = new Set(findCopies(k).flatMap((g) => g.marks.map((m) => m.key))); if (keys.size) plan.set(k.no - count, keys); }
  const again = Kit.made; Kit.plan = new Map([...plan].map(([n, keys]) => [n + again, keys])); try { return make(); } finally { Kit.plan = null; }
}

/** Solves a small symmetric system. */
function solve(A, b) { const N = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < N; i++) { const p = M[i][i] || 1e-9; for (let j = i; j <= N; j++) M[i][j] /= p; for (let k = 0; k < N; k++) if (k !== i) { const f = M[k][i]; for (let j = i; j <= N; j++) M[k][j] -= f * M[i][j]; } } return M.map((r) => r[N]); }

/** The baked light of all copies of a group as one pattern and a few numbers each. Returns { ao, light, each: [{ rgb, open, lean }], error }. */
export function shareLight(group, kit, baked) {
  const N = group.marks[0].solid[1] - group.marks[0].solid[0], K = group.marks.length, lum = (a, i) => a[i * 3] * 0.35 + a[i * 3 + 1] * 0.5 + a[i * 3 + 2] * 0.15, ao = new Float32Array(N), base = new Float32Array(N), each = []; let err = 0, errL = 0, all = 0; const off = [];
  const level = group.marks.map((m) => { let s = 0; for (let j = 0; j < N; j++) s += lum(baked.light, m.solid[0] + j); return s / N; });
  for (let j = 0; j < N; j++) { let s = 0, k = 0; group.marks.forEach((m, i) => { const at = m.solid[0] + j; ao[j] += baked.ao[at] / K; if (level[i] > 0.002) { s += lum(baked.light, at) / level[i]; k++; } }); base[j] = k ? s / k : 1; }
  group.marks.forEach((m, i) => {
    const o = m.solid[0]; let num = 0, den = 1e-6; for (let j = 0; j < N; j++) { num += baked.ao[o + j] * ao[j]; den += ao[j] * ao[j]; } const open = num / den;
    const A = Array.from({ length: 4 }, () => [0, 0, 0, 0]), b = [0, 0, 0, 0], rgb = [0, 0, 0]; let w = 1e-6;
    for (let j = 0; j < N; j++) { const at = o + j, f = [1, kit.solid.n[at * 3], kit.solid.n[at * 3 + 1], kit.solid.n[at * 3 + 2]].map((e) => e * base[j]), y = lum(baked.light, at); for (let r = 0; r < 4; r++) { b[r] += f[r] * y; for (let c = 0; c < 4; c++) A[r][c] += f[r] * f[c]; } for (let c = 0; c < 3; c++) rgb[c] += baked.light[at * 3 + c]; w += y; }
    for (let r = 0; r < 4; r++) A[r][r] += 1e-4 * N; const [a, x, y, z] = solve(A, b), flat = Math.max(a, level[i] * 0.3, 1e-5), l = Math.hypot(x, y, z) / flat, s = l > 1.6 ? 1.6 / l : 1, lean = [x, y, z].map((e) => (e / flat) * s);
    each.push({ rgb: rgb.map((e) => (e / w) * flat), open, lean }); let ea = 0, el = 0;
    for (let j = 0; j < N; j++) { const at = o + j, y_ = base[j] * flat * Math.max(0, 1 + lean[0] * kit.solid.n[at * 3] + lean[1] * kit.solid.n[at * 3 + 1] + lean[2] * kit.solid.n[at * 3 + 2]); const da = (Math.min(1, ao[j] * open) - baked.ao[at]) ** 2, dl = (Math.sqrt(y_) - Math.sqrt(lum(baked.light, at))) ** 2; err += da; errL += dl; ea += da; el += dl; all++; }
    off.push(Math.sqrt(Math.max(ea, el) / N));
  });
  return { ao, light: base, each, off, error: [Math.sqrt(err / Math.max(1, all)), Math.sqrt(errL / Math.max(1, all))] };
}

/** Leaves out the copies that stand in a light of their own kind, worst first: they stay part of the building, with the light that was baked for them. */
export function litAlike(groups, kit, baked) {
  const out = []; for (let g of groups) for (;;) {
    if (g.marks.length < LEAST) break; if (g.marks[0].solid[1] === g.marks[0].solid[0]) { out.push(g); break; }
    const { off } = shareLight(g, kit, baked), worst = off.indexOf(Math.max(...off)); if (off[worst] <= UNLIKE) { out.push(g); break; }
    const keep = (_, i) => i !== worst; g = { ...g, marks: g.marks.filter(keep), tint: g.tint.filter(keep), shine: g.shine.filter(keep) };
  }
  return out;
}
