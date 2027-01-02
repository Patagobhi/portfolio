// A small modelling kit. Everything a building is made of starts as a bent, chamfered, slightly wrong-sized plank.
import { Matrix4, Vector3, Color, Euler, Quaternion } from 'three';
import { noise3, fbm3, lerp, clamp } from '../../src/world/math.js';
import { pal } from '../../src/world/palette.js';

/** Material numbers, in sixteenths. Which painted surface each one wears: LAYER in src/scenes/materials.js. */
export const MAT = { stone: 0, rock: 1 / 16, marble: 2 / 16, gravel: 3 / 16, wood: 0.25, slate: 0.5, cloth: 10 / 16, leaf: 0.75, metal: 14 / 16, smooth: 1 };
/** These colours are metal wherever they are used on something smooth or unspecified. */
const METALS = new Set([pal.brass, pal.iron, '#c9813f', '#e8a23c', '#2c2b45']);
const V = (x, y, z) => new Vector3(x, y, z);
const _c = new Color(), _hsl = {}, S1 = { mat: MAT.smooth, bow: 0, seg: 1, wobble: 0.01 };

/** The generator of src/world/math.js, the same numbers for the same seed, but it can be wound back: at() tells where it is, at(there) returns to it. */
function rng(seed = 1) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.at = (v) => (v === undefined ? s : (s = v)); next.range = (a, b) => a + (b - a) * next(); next.sign = () => (next() < 0.5 ? -1 : 1); next.pick = (arr) => arr[Math.floor(next() * arr.length)]; return next;
}
const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
/** What makes one piece different from another, apart from its colour. */
const sign = (v) => JSON.stringify(v, (_, e) => (typeof e === 'function' || (typeof e === 'string' && e[0] === '#') || (Array.isArray(e) && typeof e[0] === 'string' && e[0][0] === '#') ? undefined : e));

export class Kit {
  /** Which pieces are made from a dice of their own, so that two of the same kind come out alike: null (none), 'all', or a set of keys for each kit in the order they were started. See copies.mjs. */
  static plan = null; static made = 0;
  constructor(seed = 1) {
    this.no = Kit.made++; this.marks = []; this.path = [{ key: '', n: 0 }];
    this.r = rng(seed);
    this.solid = { p: [], n: [], u: [], c: [], m: [] };
    this.glow = { p: [], n: [], u: [], c: [], m: [] };
    this.lights = [];
    this.colliders = [];
    this.anchors = {};
    this.signs = [];
    this.stack = [new Matrix4()];
  }
  get m() { return this.stack[this.stack.length - 1]; }

  /** Run fn inside a local transform. */
  at(x, y, z, fn, { ry = 0, rx = 0, rz = 0, s = 1 } = {}) {
    const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ'));
    this.stack.push(this.m.clone().multiply(new Matrix4().compose(V(x, y, z), q, V(s, s, s))));
    this.piece(`at ${fn}`, this.m.clone(), () => fn(this));
    this.stack.pop();
    return this;
  }
  /**
   * Runs the script of one piece and notes which triangles it made and in which frame. Where the plan says so, the piece is made with a dice of its own.
   * Everything around it stays as it was: the dice of the kit moves on exactly as far, and a piece whose lamps, colliders or signs would move with the new dice keeps its old shape.
   */
  piece(id, frame, fn) {
    const top = this.path[this.path.length - 1], key = `${top.key}.${top.n++}`, plan = Kit.plan, redo = plan && !this.own && !this.quiet && (plan === 'all' || !!plan.get(this.no)?.has(key)), G = [this.solid, this.glow], size = () => G.map((g) => g.m.length), cut = (n) => G.forEach((g, i) => { for (const k of ['p', 'n', 'c']) g[k].length = n[i] * 3; g.u.length = n[i] * 2; g.m.length = n[i]; });
    const run = () => { this.path.push({ key, n: 0 }); try { return fn(); } finally { this.path.pop(); } }, from = size(); let out;
    if (!redo) out = run();
    else {
      const side = ['lights', 'colliders', 'signs', 'anchors'], r = this.r, was = r.at(), marks = this.marks.length, own = Object.fromEntries(side.map((k) => [k, this[k]])), fresh = () => { for (const k of side) this[k] = k === 'anchors' ? {} : []; }, tell = () => JSON.stringify(side.map((k) => this[k]), (_, v) => (typeof v === 'number' ? Math.round(v * 500) : v));
      fresh(); this.quiet = true; run(); this.quiet = false; const first = Object.fromEntries(side.map((k) => [k, this[k]])), said = tell(), then = r.at(); cut(from); this.marks.length = marks;
      fresh(); this.r = rng(hash(id)); out = run(); const same = tell() === said; this.r = r;
      if (!same) { cut(from); this.marks.length = marks; fresh(); r.at(was); out = run(); for (const k of side) first[k] = this[k]; } else r.at(then);
      for (const k of side) { this[k] = own[k]; if (k === 'anchors') Object.assign(own[k], first[k]); else own[k].push(...first[k]); }
    }
    const to = size(); if (!this.quiet && !this.own) this.marks.push({ key, at: frame, solid: [from[0], to[0]], glow: [from[1], to[1]] }); return out;
  }

  color(c, jitter = 0.05) {
    if (Array.isArray(c)) c = this.r.pick(c);
    _c.set(c);
    if (jitter) {
      _c.getHSL(_hsl);
      _c.setHSL(_hsl.h + (this.r() - 0.5) * jitter * 0.5, clamp(_hsl.s * (1 + (this.r() - 0.5) * jitter * 2)), clamp(_hsl.l * (1 + (this.r() - 0.5) * jitter * 4)));
    }
    const out = [_c.r, _c.g, _c.b]; if (!this.own && METALS.has(c)) out.metal = true; return out;
  }

  /** Flat polygon (fan) with an optional explicit normal per vertex. */
  poly(pts, col, { mat = MAT.wood, uv = null, normals = null, glow = false, shade = null } = {}) {
    const B = glow ? this.glow : this.solid; if (col.metal && !glow && (mat === MAT.smooth || mat === MAT.wood)) mat = MAT.metal;
    const w = pts.map((p) => p.clone().applyMatrix4(this.m));
    let N = null;
    if (!normals) {
      N = V(0, 0, 0);
      for (let i = 0; i < w.length; i++) { // Newell: robust for slightly bent quads
        const a = w[i], b = w[(i + 1) % w.length];
        N.x += (a.y - b.y) * (a.z + b.z); N.y += (a.z - b.z) * (a.x + b.x); N.z += (a.x - b.x) * (a.y + b.y);
      }
      if (N.lengthSq() < 1e-14) return;
      N.normalize();
    }
    const nn = normals?.map((n) => n.clone().transformDirection(this.m));
    if (!uv) {
      const e1 = pts[1].clone().sub(pts[0]), nl = V(0, 0, 0); for (let i = 2; i < pts.length; i++) nl.add(e1.clone().cross(pts[i].clone().sub(pts[0])));
      const ax = Math.abs(nl.x), ay = Math.abs(nl.y), az = Math.abs(nl.z), o = mat === MAT.stone || (mat === MAT.marble && !this.own) ? [this.r() * 4, this.r() * 4] : [0, 0]; // every stone its own piece of the picture
      uv = pts.map((p) => (ay >= ax && ay >= az ? [p.x + o[0], p.z + o[1]] : ax > az ? [p.z + o[0], p.y + o[1]] : [p.x + o[0], p.y + o[1]]));
    }
    const put = (i) => {
      const n = N || nn[i], s = shade ? shade[i] : 1;
      B.p.push(w[i].x, w[i].y, w[i].z); B.n.push(n.x, n.y, n.z);
      B.u.push(uv ? uv[i][0] : pts[i].x, uv ? uv[i][1] : pts[i].y);
      B.c.push(col[0] * s, col[1] * s, col[2] * s); B.m.push(mat);
    };
    for (let i = 1; i < pts.length - 1; i++) { put(0); put(i); put(i + 1); }
  }

  /**
   * The workhorse: a beam from a to b. Chamfered rectangle (or round) section swept along the length,
   * with bow, taper, twist and knife-cut irregularity.
   */
  beam(a, b, w, h, { c = pal.wood, mat = MAT.wood, seg, bow = 0.02, taper = 1, wobble = 0.05, chamfer = 0.16, round = 0, up = null, glow = false, jitter = 0.06, bowDir = null, caps = true, endColor = null, twist = 0 } = {}) {
    a = Array.isArray(a) ? V(...a) : a; b = Array.isArray(b) ? V(...b) : b;
    const r = this.r, dir = b.clone().sub(a), len = dir.length();
    if (len < 1e-4) return this;
    dir.normalize();
    const ref = up ? V(...up) : Math.abs(dir.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0);
    const X = ref.clone().cross(dir).normalize(), Y = dir.clone().cross(X).normalize();
    seg = seg ?? Math.max(1, Math.min(6, Math.round(len / 1.1)));
    const ch = Math.min(w, h) * chamfer;
    const section = round
      ? Array.from({ length: round }, (_, i) => { const t = (i / round) * Math.PI * 2; return [Math.cos(t) * w / 2, Math.sin(t) * h / 2]; })
      : [[w / 2, -h / 2 + ch], [w / 2, h / 2 - ch], [w / 2 - ch, h / 2], [-w / 2 + ch, h / 2], [-w / 2, h / 2 - ch], [-w / 2, -h / 2 + ch], [-w / 2 + ch, -h / 2], [w / 2 - ch, -h / 2]];
    const col = this.color(c, jitter), bd = bowDir ?? r.range(-1, 1), be = r.range(-1, 1) * 0.5, uo = r() * 7, vo = r() * 7;
    const wob = section.map(() => 1 + r.range(-wobble, wobble));
    const ring = (t, inset = 0, back = 0) => {
      const k = lerp(1, taper, t) * (1 - inset), s = Math.sin(t * Math.PI) * len * bow;
      const o = a.clone().addScaledVector(dir, len * t + back).addScaledVector(Y, s * bd).addScaledVector(X, s * be);
      const ct = Math.cos(twist * t), st = Math.sin(twist * t);
      return section.map(([x, y], i) => {
        const j = 1 + r.range(-wobble, wobble) * 0.4;
        const px = (x * ct - y * st) * k * wob[i] * j, py = (x * st + y * ct) * k * wob[i] * j;
        return o.clone().addScaledVector(X, px).addScaledVector(Y, py);
      });
    };
    const e = Math.min(ch, len * 0.2);
    const rings = [];
    if (caps && !round) rings.push([ring(0, 0.16), 0]);
    for (let i = 0; i <= seg; i++) {
      let t = i / seg;
      if (caps && !round) t = i === 0 ? e / len : i === seg ? 1 - e / len : t;
      rings.push([ring(t), t * len]);
    }
    if (caps && !round) rings.push([ring(1, 0.16), len]);
    const n = section.length, per = 2 * (w + h);
    for (let i = 0; i < rings.length - 1; i++) {
      const [A, ua] = rings[i], [B, ub] = rings[i + 1];
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n, v0 = vo + (k / n) * per, v1 = vo + ((k + 1) / n) * per;
        const normals = round ? [A[k], A[k2], B[k2], B[k]].map((p, q) => p.clone().sub((q < 2 ? A : B).reduce((s, v) => s.add(v), V(0, 0, 0)).divideScalar(n)).normalize()) : null;
        this.poly([A[k], A[k2], B[k2], B[k]], col, { mat, glow, normals, uv: [[ua + uo, v0], [ua + uo, v1], [ub + uo, v1], [ub + uo, v0]] });
      }
    }
    if (caps) {
      const cc = endColor ? this.color(endColor, jitter) : mat === MAT.wood && !col.metal ? col.map((v) => Math.min(1, v * 1.35 + 0.02)) : col;
      const F = rings[0][0], L = rings[rings.length - 1][0];
      this.poly([...F].reverse(), cc, { mat: MAT.smooth, glow });
      this.poly(L, cc, { mat: MAT.smooth, glow });
    }
    return this;
  }
  /** Axis-aligned chamfered block, centred on x/z, sitting on y. */
  block(x, y, z, w, h, d, o = {}) {
    return this.beam([x, y, z], [x, y + h, z], w, d, { bow: 0, wobble: 0.015, chamfer: 0.1, seg: Math.max(1, Math.round(h / 0.8)), up: [0, 0, 1], ...o });
  }
  log(a, b, d, o = {}) { return this.beam(a, b, d, d, { round: 9, ...o }); }

  /** Surface of revolution. profile: [[radius, y], ...] bottom to top. */
  lathe(x, y, z, profile, { n = 14, c = pal.stone, mat = MAT.stone, glow = false, jitter = 0.03, wobble = 0, colors = null } = {}) {
    const base = this.color(c, jitter);
    const P = profile.map(([r, h], j) => Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2, k = r * (1 + wobble * noise3(Math.cos(t) * 2, h * 1.5, Math.sin(t) * 2 + j * 0.1));
      return V(x + Math.sin(t) * k, y + h, z + Math.cos(t) * k);
    }));
    let v = 0;
    for (let j = 0; j < P.length - 1; j++) {
      const dr = profile[j + 1][0] - profile[j][0], dh = profile[j + 1][1] - profile[j][1], L = Math.hypot(dr, dh) || 1;
      const col = colors?.[j] ? this.color(colors[j], jitter) : base;
      for (let i = 0; i < n; i++) {
        const i2 = (i + 1) % n, nrm = (k) => { const t = (k / n) * Math.PI * 2; return V(Math.sin(t) * dh / L, -dr / L, Math.cos(t) * dh / L); };
        this.poly([P[j][i], P[j][i2], P[j + 1][i2], P[j + 1][i]], col, { mat, glow, normals: [nrm(i), nrm(i + 1), nrm(i + 1), nrm(i)], uv: [[i * 0.3, v], [i * 0.3 + 0.3, v], [i * 0.3 + 0.3, v + L], [i * 0.3, v + L]] });
      }
      v += L;
    }
    return this;
  }
  sphere(x, y, z, r, o = {}) {
    const k = o.rings ?? 7, sy = o.sy ?? 1;
    return this.lathe(x, y, z, Array.from({ length: k + 1 }, (_, i) => { const t = -Math.PI / 2 + (i / k) * Math.PI; return [Math.max(0.0005, Math.cos(t) * r), Math.sin(t) * r * sy]; }), { mat: MAT.smooth, ...o });
  }
  torus(x, y, z, R, r, { n = 24, k = 7, c = pal.brass, mat = MAT.smooth, glow = false, axis = 'y', arc = 1, start = 0, jitter = 0.03 } = {}) {
    const col = this.color(c, jitter);
    const pt = (i, j) => {
      const a = (start + (i / n) * arc) * Math.PI * 2, b = (j / k) * Math.PI * 2, q = R + Math.cos(b) * r, h = Math.sin(b) * r;
      const f = (u, v, w) => (axis === 'y' ? V(u, w, v) : axis === 'z' ? V(u, v, w) : V(w, u, v));
      const p = f(Math.cos(a) * q, Math.sin(a) * q, h), nn = f(Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b));
      return [p.add(V(x, y, z)), nn];
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
      let q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      if (axis === 'y') q = q.reverse();
      this.poly(q.map((e) => e[0]), col, { mat, glow, normals: q.map((e) => e[1]) });
    }
    return this;
  }

  /** A wall of cut stones bedded in mortar, in the plane z = 0, x centred. `skip(x, y)` leaves holes; stones are cut to the edge of a hole and the mortar behind them closes every joint. */
  stoneWall(w, h, { d = 0.34, course = 0.42, c = [pal.stone, pal.stoneWarm, pal.stone, pal.rock], skip = null, back = true } = {}) {
    const r = this.r, bed = this.color(pal.mortar, 0.02), J = 0.013, o = { c, mat: MAT.stone, bow: 0, wobble: 0.055, chamfer: 0.15, seg: 1, jitter: 0.09 };
    if (back) this.beam([-w / 2, h / 2, 0], [w / 2, h / 2, 0], d * 0.7, h, { c: pal.mortar, mat: MAT.stone, bow: 0, wobble: 0, seg: Math.ceil(w / 0.8), chamfer: 0.02 });
    const open = (x0, x1, y) => { // the solid stretches of a course between two x positions
      if (!skip) return [[x0, x1]]; const out = [], n = Math.max(1, Math.round((x1 - x0) / 0.05)), at = (i) => x0 + ((x1 - x0) * i) / n; let s = null;
      for (let i = 0; i <= n; i++) { const solid = i < n && !skip(at(i + 0.5), y); if (solid && s === null) s = at(i); if (!solid && s !== null) { out.push([s, at(i)]); s = null; } } return out;
    };
    const stone = (x0, x1, y0, y1) => { if (x1 - x0 > 0.07 && y1 - y0 > 0.05) this.beam([x0 + J, (y0 + y1) / 2, 0], [x1 - J, (y0 + y1) / 2, 0], d * r.range(0.97, 1.2), y1 - y0 - J * 2, o); };
    for (let y = 0; y < h - 0.08;) {
      let ch = Math.min(course * r.range(0.78, 1.25), h - y); if (h - y - ch < 0.12) ch = h - y;
      if (!back) for (let i = 0; i < 3; i++) for (const [a, b] of open(-w / 2, w / 2, y + (ch * (i + 0.5)) / 3)) for (const s of [1, -1]) {
        const y0 = y + (ch * i) / 3, y1 = y + (ch * (i + 1)) / 3, z = s * d * 0.36, q = [V(a, y0, z), V(b, y0, z), V(b, y1, z), V(a, y1, z)]; this.poly(s > 0 ? q : q.reverse(), bed, { mat: MAT.stone });
      }
      for (let x = -w / 2; x < w / 2 - 0.05;) {
        let cw = Math.min(course * r.range(0.9, 2.1), w / 2 - x);
        if (w / 2 - x - cw < 0.2) cw = w / 2 - x;
        const pair = r() < 0.16 && ch > 0.3 && cw < course * 1.5, cut = r.range(0.42, 0.58); // now and then two thin stones make up one course
        for (const [a, b] of open(x, x + cw, y + ch / 2)) if (pair) { stone(a, b, y, y + ch * cut); stone(a, b, y + ch * cut, y + ch); } else stone(a, b, y, y + ch);
        x += cw;
      }
      y += ch;
    }
    return this;
  }
  /** Vertical planks in the plane z = 0, x centred. */
  plankWall(w, h, { c = [pal.wood, pal.wood, pal.woodLight], d = 0.1, pw = 0.34, skip = null, horizontal = false } = {}) {
    const r = this.r, L = horizontal ? h : w;
    for (let x = -L / 2; x < L / 2 - 0.04;) {
      const p = Math.min(pw * r.range(0.8, 1.25), L / 2 - x), cx = x + p / 2, z = r.range(-0.02, 0.03);
      if (horizontal) this.beam([-w / 2, cx + h / 2, z], [w / 2, cx + h / 2, z], d, p - 0.02, { c, bow: 0.004, jitter: 0.1 });
      else {
        let runs = [[0, h]];
        if (skip) { // break planks around openings
          runs = []; let s = null;
          for (let y = 0; y <= h + 0.001; y += 0.1) { const hole = skip(cx, y); if (!hole && s === null) s = y; if ((hole || y + 0.1 > h + 0.001) && s !== null) { if (y - s > 0.12) runs.push([s, hole ? y - 0.1 : h]); s = null; } }
        }
        for (const [y0, y1] of runs) this.beam([cx, y0, z], [cx, y1, z], p - 0.02, d, { c, up: [0, 0, 1], bow: 0.003, jitter: 0.1 });
      }
      x += p;
    }
    return this;
  }

  /**
   * One roof slope laid shingle by shingle. Ridge runs along x at height 0; the slope falls toward +z.
   * `flare` lifts the eaves, `sag` dips the ridge, which gives the storybook silhouette.
   */
  roofSlope(w, run, rise, { flare = 0.35, sag = 0.12, c = [pal.slate, pal.slate, pal.slateDark, pal.slateWarm], row = 0.44, tile = 0.42, over = 0.06, thick = 0.07, taper = 0, under = pal.woodDark, lift: corner = 0.16, rafters = run > 1.5, trim = pal.wood } = {}) {
    const r = this.r, rows = Math.round(Math.hypot(run, rise) / row);
    const surf = (x, t) => {
      const drop = lerp(t, 1 - (1 - t) ** 2, flare);               // steep at the ridge, flatter at the eaves
      const e = Math.abs(x) / (w / 2);
      return V(x * (1 + taper * t), -rise * drop - sag * (1 - e * e) * (1 - t * 0.6) + corner * e ** 4 * t, run * t);
    };
    const N = Math.max(2, Math.round((w * (1 + taper * 0.6)) / 0.9)), M = 5, uc = this.color(under, 0);
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { // sarking board below the tiles
      const f = (a, b) => surf(-w / 2 + (a / N) * w, b / M).add(V(0, -0.08, 0));
      const q = [f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j)];
      this.poly(q, uc); this.poly([...q].reverse(), uc);
    }
    for (let j = rows - 1; j >= 0; j--) {
      const t0 = j / rows, t1 = Math.min(1.03, (j + 1.42) / rows);
      const tl = tile / (1 + taper * (t0 + t1) / 2);
      for (let x = -w / 2 - (j % 2 ? tl * 0.5 : 0); x < w / 2;) {
        const tw = tl * r.range(0.75, 1.3), xa = Math.max(-w / 2, x), xb = Math.min(w / 2, x + tw - 0.05 * tl);
        x += tw;
        if (xb - xa < 0.18 * tl) continue;
        const col = this.color(c, 0.1), lift = over + r.range(0, 0.035), te = j === rows - 1 ? 1.03 : t1 + r.range(-0.012, 0.012);
        const A = surf(xa, t0), B = surf(xb, t0), C = surf(xb, te), D = surf(xa, te);
        A.y += 0.01; B.y += 0.01; C.y += lift; D.y += lift + r.range(-0.012, 0.012);
        const dn = (p) => p.clone().add(V(0, -thick, 0));
        const uv = [[xa, t0 * run], [xb, t0 * run], [xb, t1 * run], [xa, t1 * run]].map(([a, b]) => [a + j * 0.7, b]);
        this.poly([A, D, C, B], col, { mat: MAT.slate, uv: [uv[0], uv[3], uv[2], uv[1]], shade: [0.82, 1.12, 1.12, 0.82] });
        this.poly([D, dn(D), dn(C), C], col.map((v) => v * 1.25), { mat: MAT.slate });
        if (j === rows - 1) this.poly([dn(A), dn(B), dn(C), dn(D)], col.map((v) => v * 0.7), { mat: MAT.slate });
        this.poly([A, dn(A), dn(D), D], col, { mat: MAT.slate }); this.poly([B, C, dn(C), dn(B)], col, { mat: MAT.slate });
      }
    }
    // the edge is built like an edge: a fascia board closes the tiles off, and rafter tails carry it
    const span = w * (1 + taper), at = (X, t, y) => surf(X / (1 + taper * t), t).add(V(0, y, 0)), size = Math.min(0.15, 0.05 + run * 0.03), nf = Math.max(2, Math.round(span / 1.3));
    for (let i = 0; i < nf; i++) this.beam(at(-span / 2 + (span * i) / nf, 1.0, -0.07), at(-span / 2 + (span * (i + 1.01)) / nf, 1.0, -0.07), size * 0.55, size * 1.35, { c: trim, bow: 0, seg: 1, wobble: 0, jitter: 0.02, caps: i === 0 || i === nf - 1 });
    if (rafters) { const n = Math.floor((span - 0.5) / 0.78); for (let i = 0; i <= n; i++) { const X = -span / 2 + 0.25 + ((span - 0.5) * i) / Math.max(1, n); if (Math.abs(X) > (w * (1 + taper * 0.8)) / 2) continue; this.beam(at(X, 0.8, -0.08 - size * 0.5), at(X, 0.985, -0.08 - size * 0.5), size * 0.72, size, { c: pal.woodDark, bow: 0, seg: 1, wobble: 0.03 }); } }
    return surf;
  }
  /** Gable roof with bargeboards and ridge beam. Ridge along x at (0, y, 0). */
  gable(w, run, rise, o = {}) {
    let s;
    this.at(0, 0, 0, (k) => { s = k.roofSlope(w, run, rise, o); });
    this.at(0, 0, 0, (k) => k.roofSlope(w, run, rise, o), { ry: Math.PI });
    const board = o.board ?? pal.woodLight, bt = o.boardSize ?? 0.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pts = [-0.05, 0.25, 0.5, 0.75, 1.07].map((t) => { const p = s(sx * (w / 2), Math.max(0, t)); if (t < 0) p.y += 0.25; return V(sx * (w / 2 + 0.08), p.y + 0.02, sz * p.z); });
      for (let i = 0; i < 4; i++) this.beam(pts[i], pts[i + 1], bt * 0.7, bt * 1.7, { c: board, seg: 1, caps: true, wobble: 0.03, bow: 0 });
    }
    const n = 4, sag = o.sag ?? 0.12;
    for (let i = 0; i < n; i++) {
      const y = (e) => 0.1 - sag * (1 - e * e), e0 = -1.05 + (2.1 * i) / n, e1 = -1.05 + (2.1 * (i + 1)) / n;
      this.log([e0 * w / 2, y(e0), 0], [e1 * w / 2, y(e1), 0], 0.27, { c: board, bow: 0, seg: 1 });
    }
    return s;
  }

  /** A lit window in the plane z = 0 centred on (x, y): glass set back in its frame, curtains, a sill on corbels and a drip cap. Options: `shutters` and `box` (flowers). */
  window(x, y, w, h, { c = pal.ember, cols = 2, rows = 2, power = 1, frame = pal.woodLight, reach = 5, shutters = null, box = false, curtains = w > 0.8 && h > 0.8 } = {}) {
    const hot = this.color(c, 0), hw = w / 2, hh = h / 2, g = 0.095, r = this.r;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { // every pane is its own piece of old glass, brighter towards the lamp inside
      const X = (q) => x - hw + (w * q) / cols, Y = (q) => y - hh + (h * q) / rows, tone = r.range(0.93, 1.03), s = (a, b) => tone * (1.06 - 0.34 * Math.hypot((a / cols - 0.5) * 1.1, b / rows - 0.55));
      this.poly([V(X(i), Y(j), g), V(X(i + 1), Y(j), g), V(X(i + 1), Y(j + 1), g), V(X(i), Y(j + 1), g)], hot, { glow: true, uv: [[0, 0], [1, 0], [1, 1], [0, 1]], shade: [s(i, j), s(i + 1, j), s(i + 1, j + 1), s(i, j + 1)] });
    }
    if (curtains) { const cc = hot.map((v, i) => v * [0.72, 0.5, 0.44][i]); for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { // drawn to the side and tied two thirds down
      const at = (q, t) => V(x + e * (hw - (q / 4) * w * 0.3 * (t > 0.66 ? 1 - (t - 0.66) * 0.5 : 1 - 0.62 * Math.sin((t / 0.66) * 1.5708) ** 2 * 1)), y + hh - h * t, g + 0.004 + (q % 2) * 0.002);
      for (let j = 0; j < 4; j++) { const p = [at(k, j / 4), at(k, (j + 1) / 4), at(k + 1, (j + 1) / 4), at(k + 1, j / 4)], f = k % 2 ? 1.08 : 0.88; this.poly(e < 0 ? p : p.reverse(), cc, { glow: true, shade: [f, f, f, f] }); } } }
    const f = 0.13, o = { c: frame, bow: 0.004, wobble: 0.04 }, bar = { ...o, c: pal.woodDark, bow: 0, wobble: 0.02 };
    this.beam([x - hw - f * 1.5, y - hh - 0.03, 0.12], [x + hw + f * 1.5, y - hh - 0.03, 0.12], 0.32, 0.11, { ...o, chamfer: 0.28 }).beam([x - hw - f, y + hh + 0.03, 0.09], [x + hw + f, y + hh + 0.03, 0.09], 0.22, 0.16, o).beam([x - hw - f * 1.5, y + hh + 0.135, 0.11], [x + hw + f * 1.5, y + hh + 0.135, 0.11], 0.32, 0.055, { ...o, chamfer: 0.3 });
    this.beam([x - hw - 0.02, y - hh, 0.09], [x - hw - 0.02, y + hh, 0.09], 0.13, 0.2, o).beam([x + hw + 0.02, y - hh, 0.09], [x + hw + 0.02, y + hh, 0.09], 0.13, 0.2, o);
    for (const e of [-1, 1]) this.beam([x + e * (hw - 0.02), y - hh - 0.25, 0.06], [x + e * (hw - 0.02), y - hh - 0.08, 0.17], 0.1, 0.1, { ...o, seg: 1, taper: 1.3 });
    for (let i = 1; i < cols; i++) this.beam([x - hw + (w * i) / cols, y - hh, g + 0.02], [x - hw + (w * i) / cols, y + hh, g + 0.02], 0.055, 0.065, bar);
    for (let i = 1; i < rows; i++) this.beam([x - hw, y - hh + (h * i) / rows, g + 0.02], [x + hw, y - hh + (h * i) / rows, g + 0.02], 0.065, 0.05, bar);
    if (shutters) for (const e of [-1, 1]) this.at(x + e * (hw + 0.1), y, 0.2, (q) => { const sw = Math.min(0.62, w * 0.36), m = e * sw / 2; q.beam([m, -hh, 0], [m, hh, 0], sw, 0.05, { ...S1, c: shutters, up: [0, 0, 1] }); // framed leaf with louvres and strap hinges
      for (const a of [0.045, sw - 0.045]) q.beam([e * a, -hh, 0.03], [e * a, hh, 0.03], 0.09, 0.05, { ...S1, c: shutters, up: [0, 0, 1] }); for (const b of [-hh + 0.05, 0, hh - 0.05]) q.beam([0.02 * e, b, 0.03], [e * (sw - 0.02), b, 0.03], 0.05, 0.1, { ...S1, c: shutters });
      const n = Math.round(h / 0.15); for (let i = 0; i < n; i++) { const b = -hh + 0.14 + ((h - 0.28) * i) / (n - 1); if (Math.abs(b) > 0.07) q.at(m, b, 0.028, (l) => l.beam([-sw / 2 + 0.08, 0, 0], [sw / 2 - 0.08, 0, 0], 0.012, 0.085, { ...S1, c: shutters, caps: false }), { rx: 0.5 }); } for (const b of [-hh * 0.62, hh * 0.62]) q.beam([0, b, 0.065], [e * sw * 0.62, b, 0.065], 0.015, 0.045, { ...S1, c: pal.iron, taper: 0.5 }); }, { ry: -e * 0.16 });
    if (box) this.at(x, y - hh - 0.34, 0.3, (q) => { q.beam([-hw * 0.96, 0, 0], [hw * 0.96, 0, 0], 0.27, 0.25, { c: pal.wood, chamfer: 0.12 }); for (const e of [-0.7, 0.7]) q.beam([e * hw, -0.02, 0.145], [e * hw, -0.02, 0.12], 0.05, 0.3, { ...S1, c: pal.iron }); q.beam([-hw * 0.92, 0.12, 0], [hw * 0.92, 0.12, 0], 0.2, 0.03, { ...S1, c: '#4a2a3a' }); q.blooms(-hw * 0.86, hw * 0.86, 0.13, 0.1, Math.round(w * 9)); });
    this.light(x, y, 0.75, c, 1.1 * power, reach);
    return this;
  }
  /** A bed of leafy stems with five-petalled flowers between two x positions. */
  blooms(x0, x1, y, depth, n, cols = [pal.magenta, pal.crimsonTip, '#ffd9ec', pal.emberHot]) {
    const r = this.r;
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n + r.range(-0.04, 0.04), z = r.range(-depth, depth), h = r.range(0.14, 0.3), lx = r.range(-0.06, 0.06), lz = z * 0.5 + 0.03;
      this.beam([x, y - 0.02, z], [x + lx, y + h, z + lz], 0.014, 0.014, { c: pal.leafVine, seg: 1, bow: 0, caps: false, mat: MAT.leaf });
      for (let j = 0; j < 4; j++) this.at(x + lx * j * 0.2, y + 0.03 + j * h * 0.2, z + lz * j * 0.2, (q) => q.at(0, 0.07, 0.05, (l) => l.leaf(0.17, [pal.leafVine, pal.moss, pal.grassTip])), { ry: i * 2.4 + j * 1.7, rx: 0.75 });
      if (i % 3 !== 2) this.at(x + lx, y + h, z + lz, (q) => { const c = q.color(r.pick(cols), 0.06), R = r.range(0.055, 0.085), up = V(0, 1, 0); for (let p = 0; p < 5; p++) { const a = p * 1.2566, f = (b, k, t) => V(Math.sin(b) * k * R, t * R, Math.cos(b) * k * R), P = [f(a, 0.1, 0), f(a - 0.55, 0.85, 0.35), f(a, 1.25, 0.3), f(a + 0.55, 0.85, 0.35)]; q.poly(P, c, { mat: MAT.leaf, normals: [up, up, up, up], shade: [0.7, 1.1, 1.25, 1.1] }); q.poly([...P].reverse(), c, { mat: MAT.leaf, normals: [up, up, up, up], shade: [0.8, 0.9, 0.8, 0.6] }); } q.sphere(0, R * 0.12, 0, R * 0.3, { c: pal.emberHot, rings: 3, n: 6 }); }, { ry: r() * 6, rx: r.range(0.1, 0.7), rz: r.range(-0.4, 0.4) });
    }
    return this;
  }
  /** Something stuffed: a box with the air of a cushion. Centred on (x, y, z). `soft` 0.3 is firm, 0.8 is a pillow. */
  cushion(x, y, z, w, h, d, { c = pal.cloth, soft = 0.45, n = 20, rings = 10, piping = null, jitter = 0.02, mat = this.own ? MAT.smooth : MAT.cloth } = {}) {
    const p = (v, e) => Math.sign(v) * Math.abs(v) ** e, col = this.color(c, jitter), f = 2 - soft;
    const pt = (i, j) => { const u = (i / n) * 6.28318, t = (j / rings - 0.5) * 3.14159, ct = Math.cos(t), st = Math.sin(t), cu = Math.cos(u), su = Math.sin(u); return [V(x + (w / 2) * p(ct, soft) * p(cu, soft), y + (h / 2) * p(st, soft), z + (d / 2) * p(ct, soft) * p(su, soft)), V((p(ct, f) * p(cu, f)) / w, p(st, f) / h, (p(ct, f) * p(su, f)) / d).normalize()]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const q = [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)]; this.poly(q.map((e) => e[0]), col, { mat, normals: q.map((e) => e[1]) }); }
    if (piping) for (let i = 0; i < n; i++) { const a = pt(i, rings * 0.74)[0], b = pt(i + 1, rings * 0.74)[0]; if (a.distanceTo(b) > 0.004) this.beam(a, b, 0.016, 0.016, { c: piping, round: 5, mat: MAT.smooth, bow: 0, seg: 1, wobble: 0, caps: false, jitter: 0 }); }
    return this;
  }
  lantern(x, y, z, { s = 1, c = pal.emberHot, power = 1, chain = 0, reach = 5.5 } = {}) {
    if (chain) this.beam([x, y + 0.32 * s, z], [x, y + 0.32 * s + chain, z], 0.03, 0.03, { c: pal.iron, mat: MAT.smooth, seg: 1 });
    this.lathe(x, y - 0.22 * s, z, [[0.05 * s, -0.05 * s], [0.17 * s, 0], [0.17 * s, 0.05 * s], [0.12 * s, 0.07 * s]], { n: 6, c: pal.iron, mat: MAT.smooth });
    this.lathe(x, y - 0.15 * s, z, [[0.105 * s, 0], [0.135 * s, 0.13 * s], [0.105 * s, 0.27 * s]], { n: 6, c, glow: true, jitter: 0 });
    this.lathe(x, y + 0.12 * s, z, [[0.21 * s, 0], [0.12 * s, 0.09 * s], [0.03 * s, 0.17 * s], [0.03 * s, 0.22 * s]], { n: 6, c: pal.iron, mat: MAT.smooth });
    for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283; this.beam([x + Math.sin(t) * 0.14 * s, y - 0.18 * s, z + Math.cos(t) * 0.14 * s], [x + Math.sin(t) * 0.14 * s, y + 0.13 * s, z + Math.cos(t) * 0.14 * s], 0.022 * s, 0.022 * s, { c: pal.iron, mat: MAT.smooth, seg: 1 }); }
    this.light(x, y, z, c, power, reach);
    return this;
  }
  lampPost(x, z, { h = 2.7, dir = 0, c = pal.emberHot } = {}) {
    return this.at(x, 0, z, (k) => {
      k.block(0, -0.2, 0, 0.5, 0.45, 0.5, { c: pal.stone, mat: MAT.stone, wobble: 0.06 });
      k.beam([0, 0, 0], [0, h, 0], 0.17, 0.17, { c: pal.woodDark, bow: 0.02, taper: 0.8 });
      k.block(0, 0.24, 0, 0.34, 0.09, 0.34, { c: pal.stoneWarm, mat: MAT.stone, chamfer: 0.25 }); for (const y of [0.42, h - 0.78]) k.beam([0, y, 0], [0, y + 0.06, 0], 0.2, 0.2, { ...S1, c: pal.iron }); k.sphere(0, h + 0.06, 0, 0.09, { c: pal.iron, rings: 5, n: 10 });
      k.beam([0, h - 0.12, -0.12], [0, h + 0.06, 0.72], 0.1, 0.12, { c: pal.woodDark });
      k.beam([0, h - 0.7, 0], [0, h - 0.08, 0.42], 0.07, 0.07, { c: pal.woodDark });
      k.lantern(0, h - 0.52, 0.62, { s: 1.15, chain: 0.12, c, power: 1.2, reach: 7 });
      k.collide(0, 0, 0.22, h);
    }, { ry: dir });
  }

  /** Climbing leaves scattered over a patch of the plane z = 0. */
  ivy(x, y, w, h, count = 60, { c = [pal.leafVine, pal.moss, '#2bb37a'], size = 0.2, hang = 1 } = {}) {
    const r = this.r;
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1, drop = r() ** 1.5 * (0.45 + 0.55 * Math.abs(noise3(u * 3 + x, y, 3))) * h * hang;
      this.at(x + u * w / 2, y - drop, 0.06 + r() * 0.16, (k) => k.leaf(size * r.range(0.7, 1.3), c), { ry: r.range(-0.7, 0.7), rx: r.range(-0.5, 0.5), rz: r.range(-0.8, 0.8) });
    }
    return this;
  }
  /** A pointed leaf folded along its midrib, so it catches the light on one side. */
  leaf(s, c, normal = null) {
    const col = this.color(c, 0.12), a = V(0, -s * 0.62, 0), m = V(0, -s * 0.02, -s * 0.03), t = V(0, s * 0.66, s * 0.1), n = normal ?? V(0, 0.35, 0.94);
    for (const e of [-1, 1]) { const p = [a, V(e * s * 0.32, -s * 0.24, s * 0.09), V(e * s * 0.27, s * 0.18, s * 0.11), t, m], q = n.clone().add(V(e * -0.32, 0, 0)).normalize(), sh = [0.68, 0.95, 1.08, 1.22, 0.86].map((v) => v * (e > 0 ? 1.06 : 0.92)); this.poly(e > 0 ? p : p.reverse(), col, { mat: MAT.leaf, normals: [q, q, q, q, q], shade: e > 0 ? sh : sh.reverse() }); }
  }

  /** Chiselled boulder: noise-displaced sphere cut by random planes. */
  rock(x, y, z, s, { sx = 1, sy = 0.8, sz = 1, detail = 2, moss = 0.6, c = pal.rock, strata = 0, crisp = false } = {}) {
    const geo = icosphere(detail), r = this.r, seed = r() * 100;
    const cuts = Array.from({ length: 11 }, () => ({ n: V(r.range(-1, 1), r.range(-0.7, 1), r.range(-1, 1)).normalize(), d: crisp ? r.range(0.5, 0.82) : r.range(0.62, 0.88) }));
    const pts = geo.v.map((v) => {
      const p = v.clone().multiplyScalar(1 + 0.2 * fbm3(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6, 3));
      for (const q of cuts) { const d = p.dot(q.n) - q.d; if (d > 0) p.addScaledVector(q.n, -d * (crisp ? 1 : 0.9)); }
      if (strata) p.x += 0.05 * Math.sin(p.y * 14), (p.z += 0.05 * Math.sin(p.y * 14 + 1));
      return V(x + p.x * s * sx, y + p.y * s * sy, z + p.z * s * sz);
    });
    const base = new Color(c), lite = new Color(pal.rockLight), dark = new Color(pal.rockDark), ms = new Color(pal.moss), out = new Color();
    for (const [a, b, d] of geo.f) {
      const A = pts[a], B = pts[b], D = pts[d], n = B.clone().sub(A).cross(D.clone().sub(A)).normalize();
      const cx = (A.x + B.x + D.x) / 3, cy = (A.y + B.y + D.y) / 3, cz = (A.z + B.z + D.z) / 3;
      out.copy(base).lerp(lite, clamp(n.y * 0.5 + 0.25 + 0.4 * noise3(cx * 0.9, cy * 2.2, cz * 0.9))).lerp(dark, clamp(-n.y * 0.7));
      const m = n.y + 0.35 * noise3(cx * 1.4 + 7, cy, cz * 1.4) > 1.25 - moss ? 1 : 0;
      if (m) out.copy(ms).multiplyScalar(0.85 + 0.35 * r());
      this.poly([A, B, D], [out.r, out.g, out.b], { mat: m ? MAT.leaf : MAT.rock, uv: [A, B, D].map((p) => [p.x + p.z * 0.6, p.y]) });
    }
    return this;
  }

  light(x, y, z, c, power = 1, reach = 5) {
    const p = V(x, y, z).applyMatrix4(this.m), col = new Color(c);
    this.lights.push({ p: [p.x, p.y, p.z], c: [col.r, col.g, col.b], power, reach });
  }
  /** Named point other systems can look up (interaction spots, dynamic parts, particles). */
  anchor(name, x, y, z, extra = {}) {
    const p = V(x, y, z).applyMatrix4(this.m), e = V(0, 0, 1).transformDirection(this.m);
    this.anchors[name] = { p: [p.x, p.y, p.z], yaw: Math.atan2(e.x, e.z), ...extra };
    return this;
  }
  /** A flat surface that gets its texture in the browser: painted text or a live screen. */
  sign(x, y, z, w, h, data) {
    const m = this.m.clone().multiply(new Matrix4().makeTranslation(x, y, z));
    this.signs.push({ m: m.toArray().map((v) => +v.toFixed(4)), w, h, ...data });
    return this;
  }
  /** Hipped roof with upturned corners. W x D at the eaves, ridge length L along x. */
  hip(W, D, L, rise, o = {}) {
    const f = { w: L, run: D / 2, taper: W / L - 1 }, g = { w: 0.3, run: (W - L) / 2, taper: D / 0.3 - 1 };
    const opt = { flare: 0.7, sag: 0, lift: 0.55, ...o };
    for (const a of [0, Math.PI]) this.at(0, 0, 0, (k) => k.roofSlope(f.w, f.run, rise, { ...opt, taper: f.taper }), { ry: a });
    for (const s of [1, -1]) this.at((s * L) / 2, 0, 0, (k) => k.roofSlope(g.w, g.run, rise, { ...opt, taper: g.taper }), { ry: (s * Math.PI) / 2 });
    const drop = (t) => -rise * lerp(t, 1 - (1 - t) ** 2, opt.flare) + opt.lift * t;
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const pt = (t) => [sx * (L / 2 + (W - L) / 2 * t), drop(t) + 0.1, sz * D / 2 * t];
      for (let i = 0; i < 5; i++) this.log(pt(i / 5), pt((i + 1.05) / 5), 0.2, { c: o.board ?? pal.woodLight, seg: 1, bow: 0 });
    }
    this.log([-L / 2 - 0.25, 0.14, 0], [L / 2 + 0.25, 0.14, 0], 0.28, { c: o.board ?? pal.woodLight, bow: 0 });
    return this;
  }

  /** Cylinder collider. */
  collide(x, z, r, h, y = 0) {
    const p = V(x, y, z).applyMatrix4(this.m);
    this.colliders.push({ t: 'c', x: p.x, z: p.z, r, y0: p.y - 0.5, y1: p.y + h });
  }
  /** Oriented box collider: centre, full sizes. */
  collideBox(x, z, w, d, h, y = 0) {
    const p = V(x, y, z).applyMatrix4(this.m), e = new Vector3(1, 0, 0).transformDirection(this.m);
    this.colliders.push({ t: 'b', x: p.x, z: p.z, hw: w / 2, hd: d / 2, a: Math.atan2(-e.z, e.x), y0: p.y - (y ? 0 : 0.5), y1: p.y + h });
  }
}

// What a building has several of: where the piece stands within its arguments, and what is left of them
const at3 = (x, y, z, ...o) => [[x, y, z], o], flat = (...o) => [[0, 0, 0], o], PIECES = { lantern: at3, cushion: at3, window: (x, y, ...o) => [[x, y, 0], o], lampPost: (x, z, { dir, ...o } = {}) => [[x, 0, z], o], stoneWall: flat, plankWall: flat, roofSlope: flat };
for (const [name, split] of Object.entries(PIECES)) { const make = Kit.prototype[name]; Kit.prototype[name] = function (...a) { const [p, rest] = split(...a); return this.piece(`${name} ${sign(rest)}`, this.m.clone().multiply(new Matrix4().makeTranslation(...p)), () => make.apply(this, a)); }; }

const icoCache = {};
function icosphere(d) {
  if (icoCache[d]) return icoCache[d];
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => V(...p).normalize());
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let i = 0; i < d; i++) {
    const mid = new Map(), m = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; if (!mid.has(k)) { mid.set(k, v.length); v.push(v[a].clone().add(v[b]).normalize()); } return mid.get(k); };
    f = f.flatMap(([a, b, c]) => { const x = m(a, b), y = m(b, c), z = m(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  }
  return (icoCache[d] = { v, f });
}
export { V };
