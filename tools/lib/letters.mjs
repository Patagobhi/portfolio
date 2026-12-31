// Real raised lettering for the building signs, cut from the site's own typeface.
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';
import wawoff2 from 'wawoff2';
import { ExtrudeGeometry, ShapePath, Vector3 } from 'three';
import { MAT } from './kit.mjs';
import { pal } from '../../src/world/palette.js';

const fonts = {};
async function load(key, file) { const buf = Buffer.from(await wawoff2.decompress(readFileSync(`node_modules/@fontsource/${file}`))); fonts[key] = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)); }
await load('serif', 'bodoni-moda/files/bodoni-moda-latin-800-normal.woff2'); await load('sans', 'plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff2');

/** Centred on x, sitting on the baseline y = 0, facing +z. `face` glows; the sides stay solid. */
export function letters(k, text, { size = 0.6, depth = 0.1, font = 'sans', c = pal.cream, side = pal.woodDark, glow = true, track = 0.04, power = 0 } = {}) {
  const f = fonts[font], shapes = []; let x = 0;
  for (const ch of text) {
    const g = f.charToGlyph(ch), path = g.getPath(0, 0, size), sp = new ShapePath();
    for (const q of path.commands) { const X = (v) => v + x, Y = (v) => -v; if (q.type === 'M') sp.moveTo(X(q.x), Y(q.y)); else if (q.type === 'L') sp.lineTo(X(q.x), Y(q.y)); else if (q.type === 'Q') sp.quadraticCurveTo(X(q.x1), Y(q.y1), X(q.x), Y(q.y)); else if (q.type === 'C') sp.bezierCurveTo(X(q.x1), Y(q.y1), X(q.x2), Y(q.y2), X(q.x), Y(q.y)); }
    if (path.commands.length) shapes.push(...sp.toShapes()); x += (g.advanceWidth / f.unitsPerEm) * size + track * size;
  }
  const w = x - track * size, geo = new ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 4 }), P = geo.attributes.position, N = geo.attributes.normal, face = k.color(c, 0), edge = k.color(side, 0);
  for (let i = 0; i < P.count; i += 3) {
    const nz = N.getZ(i); if (nz < -0.5) continue; const pts = [0, 1, 2].map((j) => new Vector3(P.getX(i + j) - w / 2, P.getY(i + j), P.getZ(i + j))), front = nz > 0.5;
    k.poly(pts, front ? face : edge, { mat: MAT.smooth, glow: front && glow });
  }
  if (power) for (let i = -1; i <= 1; i++) k.light((i * w) / 3, size * 0.3, 0.9, c, power, 5);
  return w;
}
