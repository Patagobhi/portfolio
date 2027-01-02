// Flat artwork -> raised pieces: reads the path of an icon (src/components/brands.js) and cuts it out of solid material.
import { ExtrudeGeometry, Path, Shape, Vector2, Vector3 } from 'three';

/** An SVG path as closed loops of points, curves already broken into short lines. */
export function loops(d, fine = 7) {
  const out = []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, cmd = '', was = '', loop = null;
  const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; }, num = () => { skip(); const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i.exec(d.slice(i)); if (!m) throw new Error(`path: number expected at ${i}: ${d.slice(i, i + 12)}`); i += m[0].length; return +m[0]; }, flag = () => { skip(); return +d[i++]; };
  const to = (a, b) => { const l = loop.at(-1); if (Math.hypot(a - l[0], b - l[1]) > 1e-4) loop.push([a, b]); x = a; y = b; };
  const cubic = (x1, y1, x2, y2, a, b) => { const x0 = x, y0 = y; for (let k = 1; k <= fine; k++) { const t = k / fine, u = 1 - t; to(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * a, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * b); } cx = x2; cy = y2; };
  const arc = (rx, ry, turn, large, sweep, a, b) => { // centre form, as in the SVG specification
    const x0 = x, y0 = y, f = (turn * Math.PI) / 180, c = Math.cos(f), s = Math.sin(f), dx = (x0 - a) / 2, dy = (y0 - b) / 2, px = c * dx + s * dy, py = c * dy - s * dx, big = (px / rx) ** 2 + (py / ry) ** 2; if (!rx || !ry || (!dx && !dy)) return to(a, b); if (big > 1) { rx *= Math.sqrt(big); ry *= Math.sqrt(big); }
    const q = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) / (rx * rx * py * py + ry * ry * px * px))), ux = (q * rx * py) / ry, uy = (-q * ry * px) / rx, mx = c * ux - s * uy + (x0 + a) / 2, my = s * ux + c * uy + (y0 + b) / 2;
    const t0 = Math.atan2((py - uy) / ry, (px - ux) / rx); let dt = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - t0; if (sweep && dt < 0) dt += 2 * Math.PI; if (!sweep && dt > 0) dt -= 2 * Math.PI;
    const n = Math.max(2, Math.ceil(Math.abs(dt) / 0.3)); for (let k = 1; k <= n; k++) { const t = t0 + (dt * k) / n, e = rx * Math.cos(t), g = ry * Math.sin(t); k === n ? to(a, b) : to(c * e - s * g + mx, s * e + c * g + my); }
  };
  const close = () => { if (loop?.length > 2) { const [a, b] = loop[0], l = loop.at(-1); if (Math.hypot(a - l[0], b - l[1]) < 1e-3) loop.pop(); out.push(loop); } loop = null; };
  while (skip(), i < d.length) {
    if (/[a-z]/i.test(d[i])) cmd = d[i++]; else if (cmd === 'M') cmd = 'L'; else if (cmd === 'm') cmd = 'l';
    const r = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), X = (v) => v + (r ? x : 0), Y = (v) => v + (r ? y : 0); if (C !== 'M' && C !== 'Z' && !loop) loop = [[x, y]];
    if (C === 'M') { close(); const a = X(num()), b = Y(num()); x = sx = a; y = sy = b; loop = [[x, y]]; }
    else if (C === 'L') { const a = X(num()), b = Y(num()); to(a, b); } else if (C === 'H') to(X(num()), y); else if (C === 'V') to(x, Y(num()));
    else if (C === 'C') { const v = [X(num()), Y(num()), X(num()), Y(num()), X(num()), Y(num())]; cubic(...v); }
    else if (C === 'S') { const a = 'CS'.includes(was) ? 2 * x - cx : x, b = 'CS'.includes(was) ? 2 * y - cy : y, v = [X(num()), Y(num()), X(num()), Y(num())]; cubic(a, b, ...v); }
    else if (C === 'Q') { const q = [X(num()), Y(num())], e = [X(num()), Y(num())]; cubic(x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y), e[0] + (2 / 3) * (q[0] - e[0]), e[1] + (2 / 3) * (q[1] - e[1]), ...e); }
    else if (C === 'A') { const rx = num(), ry = num(), t = num(), l = flag(), s = flag(), a = X(num()), b = Y(num()); arc(rx, ry, t, l, s, a, b); }
    else if (C === 'Z') { close(); x = sx; y = sy; } else throw new Error(`path: ${cmd} is not known`);
    was = C;
  }
  close(); return out;
}

const within = ([x, y], l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
/** Loops -> shapes: a loop inside another one is a hole in it. */
const shapes = (list) => { const deep = list.map((l) => list.filter((o) => o !== l && within(l[0], o)).length), v = (l) => l.map(([x, y]) => new Vector2(x, y)); return list.flatMap((l, i) => { if (deep[i] % 2) return []; const s = new Shape(v(l)); list.forEach((h, j) => { if (deep[j] === deep[i] + 1 && within(h[0], l)) s.holes.push(new Path(v(h))); }); return [s]; }); };

/** Raises loops (24 x 24 units, y down, as icons are drawn) `depth` metres out of the plane z, `size` metres for the 24 units, with a small bevel that catches the light. */
export function raise(k, list, { size = 1, depth = 0.05, z = 0, c = '#ffffff', mat = 1, bevel = 0.008 } = {}) {
  const s = size / 24, geo = new ExtrudeGeometry(shapes(list.map((l) => l.map(([x, y]) => [(x - 12) * s, (12 - y) * s]))), { depth: depth - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 4 }), P = geo.attributes.position, N = geo.attributes.normal, col = k.color(c, 0);
  for (let i = 0; i < P.count; i += 3) if (N.getZ(i) > -0.2) k.poly([0, 1, 2].map((j) => new Vector3(P.getX(i + j), P.getY(i + j), P.getZ(i + j) + z)), col, { mat });
}

/** The rounded tile an app icon sits on: a squircle `w` wide and `d` deep with softly turned edges. Centred on the origin, the same from both sides. */
export function tile(k, w, d, { c, mat = 1, bevel = 0.035, n = 56, pow = 5 } = {}) {
  const col = k.color(c, 0), at = (i, inset, z) => { const t = (i / n) * Math.PI * 2, a = Math.cos(t), b = Math.sin(t), r = (w / 2 - inset) / (Math.abs(a) ** pow + Math.abs(b) ** pow) ** (1 / pow); return new Vector3(a * r, b * r, z); };
  const out = (i) => { const p = at(i, 0, 0), g = new Vector3(Math.sign(p.x) * Math.abs(p.x) ** (pow - 1), Math.sign(p.y) * Math.abs(p.y) ** (pow - 1), 0); return g.normalize(); }, E = 4, prof = [];
  for (let j = 0; j <= E; j++) { const t = (j / E) * Math.PI / 2; prof.push([bevel * (1 - Math.sin(t)), -d / 2 + bevel * (1 - Math.cos(t)), t - Math.PI / 2]); } for (let j = 0; j <= E; j++) { const t = (j / E) * Math.PI / 2; prof.push([bevel * (1 - Math.cos(t)), d / 2 - bevel * (1 - Math.sin(t)), t]); }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; k.poly(q.map(([a, b]) => at(a % n, prof[b][0], prof[b][1])), col, { mat, normals: q.map(([a, b]) => out(a % n).multiplyScalar(Math.cos(prof[b][2])).add(new Vector3(0, 0, Math.sin(prof[b][2])))) }); }
  for (const e of [1, -1]) for (const [a, b] of [[bevel, w * 0.2], [w * 0.2, w / 2]]) for (let i = 0; i < n; i++) { const q = [at(i, a, (e * d) / 2), at((i + 1) % n, a, (e * d) / 2), at((i + 1) % n, b, (e * d) / 2), at(i, b, (e * d) / 2)], f = b === w / 2 ? q.slice(0, 3) : q; k.poly(e > 0 ? f : f.reverse(), col, { mat }); }
}
