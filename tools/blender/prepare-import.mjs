// Web models -> plain GLB that Blender can open, plus the terrain and planting list.
//   node tools/blender/prepare-import.mjs   writes blender-projects/_import/ (not committed)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { Document } from '@gltf-transform/core';
import { dequantize, transformPrimitive } from '@gltf-transform/functions';
import { io } from '../lib/export.mjs';
import { whole } from '../lib/pack.mjs';
import { groundHeight, coast, pathMask, pathLines } from '../../src/world/terrain.js';
import { scatter, flagstones } from '../../src/world/scatter.js';
import { locations } from '../../src/data/locations.js';
import { clamp, lerp, noise3, smooth } from '../../src/world/math.js';
import { pal } from '../../src/world/palette.js';
import { steps, moves, place, YAW } from '../../src/data/climb.js';
import { WHEEL } from '../../src/data/wheel.js';
import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';

const places = Object.fromEntries(['plaza', 'studio', 'arcade', 'lab', 'hall', 'tower', 'climb', 'wheel'].map((id) => [id, JSON.parse(readFileSync(`src/world/generated/${id}.json`))]));
/** A piece of a mesh of its own: moved, and its colour multiplied (vertex colours are square roots). `_SWAY`, where a model has it, marks what takes the paint. */
function another(prim, rgb, M) {
  const k = prim.clone(), paint = rgb?.map(Math.sqrt), c = k.getAttribute('COLOR_0').clone(), mark = k.getAttribute('_SWAY'), e = [];
  if (paint) for (let i = 0; i < c.getCount(); i++) if (!mark || mark.getScalar(i) > 0.5) { c.getElement(i, e); c.setElement(i, [...paint.map((f, a) => clamp(e[a] * f)), e[3]]); }
  k.setAttribute('COLOR_0', c); for (const a of ['POSITION', 'NORMAL']) k.setAttribute(a, k.getAttribute(a).clone());
  if (M) transformPrimitive(k, M.elements); return k;
}
const OUT = 'blender-projects/_import';
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync('public/models').filter((n) => n.endsWith('.glb') && !['character.glb', 'hall-in.glb', 'panes.glb'].includes(n))) {
  const doc = await whole(io, `public/models/${f}`);
  await doc.transform(dequantize({ pattern: /^(POSITION|NORMAL)$/ }));
  const scene = doc.getRoot().listScenes()[0];
  for (const n of scene.listChildren()) { // the website draws these many times from one model: here every copy is an object, all of them sharing its mesh
    const { at } = n.getExtras(); if (!at) continue;
    const again = (o, name) => { const k = doc.createNode(name).setMesh(o.getMesh()).setMatrix(o.getMatrix()); o.listChildren().forEach((c, j) => k.addChild(again(c, `${name}_${j}`))); return k; };
    at.forEach((a, i) => { const name = `${n.getName()}_${i}`; scene.addChild(doc.createNode(name).setTranslation(a.slice(0, 3)).setRotation(new Quaternion().setFromEuler(new Euler(a[3], a[4], a[5], 'YXZ')).toArray()).setScale([a[6], a[7] ?? a[6], a[8] ?? a[6]]).addChild(again(n, `${name}_mesh`))); });
    n.dispose();
  }
  for (const n of scene.listChildren()) { // pieces a building has several of (tools/lib/copies.mjs) go back into the building
    const { of, copies } = n.getExtras(); if (!copies) continue; const home = scene.listChildren().find((o) => o.getName() === of), back = new Matrix4().fromArray(home.getMatrix()).invert(), own = new Matrix4().fromArray(n.getMatrix());
    copies.at.forEach((a, i) => { const M = new Matrix4().compose(new Vector3().fromArray(a), new Quaternion().fromArray(a, 3), new Vector3().setScalar(a[7])).premultiply(back).multiply(own); for (const q of n.getMesh().listPrimitives()) home.getMesh().addPrimitive(another(q, (q.getMaterial().getName() === 'glow' ? copies.shine : copies.tint)?.[i], M)); });
    n.dispose();
  }
  for (const n of scene.listChildren().filter((o) => o.getName() === 'cabin')) { // one cabin for the website, one of each colour for Blender
    const base = new Color(WHEEL.primer).toArray(); WHEEL.paint.forEach((c, i) => { const m = doc.createMesh(`cabin${i}`), rgb = new Color(c).toArray().map((e, a) => e / base[a]); for (const q of n.getMesh().listPrimitives()) m.addPrimitive(another(q, q.getMaterial().getName() === 'glow' ? null : rgb)); scene.addChild(doc.createNode(`cabin${i}`).setMatrix(n.getMatrix()).setMesh(m)); });
    n.dispose();
  }
  for (const e of doc.getRoot().listExtensionsUsed()) if (/meshopt/i.test(e.extensionName)) e.dispose();
  await io.write(`${OUT}/${f}`, doc);
}

// Terrain mesh with painted vertex colours (sqrt encoded like every other model)
const SEG = 260, RING = 104, pos = [0, groundHeight(0, 0), 0], idx = [], col = [], c = Object.fromEntries(['grassDeep', 'grass', 'grassTip', 'path', 'soil', 'rock', 'rockDark'].map((k) => [k, new Color(pal[k]).toArray()]));
const paint = (x, y, z, cliff) => {
  const p = smooth(0.3, 0.65, pathMask(x, z)), n = 0.5 + 0.5 * noise3(x * 0.4, z * 0.4, 3);
  for (let a = 0; a < 3; a++) { let v = lerp(lerp(c.grassDeep[a], c.grass[a], n), c.grassTip[a], n * 0.18); v = lerp(v, lerp(c.soil[a], c.path[a], n), p); v = lerp(v, lerp(c.rockDark[a], c.rock[a], n), cliff); col.push(Math.round(255 * Math.sqrt(clamp(v)))); }
  col.push(Math.round(255 * (1 - smooth(0.05, 0.4, pathMask(x, z))) * (1 - cliff) * smooth(coast(Math.atan2(z, x)) - 1, coast(Math.atan2(z, x)) - 3.5, Math.hypot(x, z)))); // alpha = where grass grows
};
paint(0, 0, 0, 0);
for (let j = 1; j <= RING; j++) for (let i = 0; i < SEG; i++) {
  const a = (i / SEG) * Math.PI * 2, r = (coast(a) + 0.25) * (j / RING), x = Math.cos(a) * r, z = Math.sin(a) * r, y = groundHeight(x, z), e = 0.5;
  const slope = Math.hypot(groundHeight(x + e, z) - groundHeight(x - e, z), groundHeight(x, z + e) - groundHeight(x, z - e));
  pos.push(x, y, z); paint(x, y, z, smooth(0.65, 1.1, slope));
}
for (let i = 0; i < SEG; i++) idx.push(0, 1 + ((i + 1) % SEG), 1 + i);
for (let j = 0; j < RING - 1; j++) for (let i = 0; i < SEG; i++) { const a = 1 + j * SEG + i, b = 1 + j * SEG + ((i + 1) % SEG); idx.push(a, b, a + SEG, b, b + SEG, a + SEG); }
const d = new Document(), b = d.createBuffer(), acc = (t, v, n) => d.createAccessor().setBuffer(b).setType(t).setArray(v).setNormalized(!!n);
d.createScene().addChild(d.createNode('terrain').setMesh(d.createMesh('terrain').addPrimitive(d.createPrimitive().setMaterial(d.createMaterial('solid')).setIndices(acc('SCALAR', new Uint32Array(idx))).setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('COLOR_0', acc('VEC4', new Uint8Array(col), true)))));
await io.write(`${OUT}/terrain.glb`, d);

const inst = { ...scatter().instances, ...flagstones(pathLines) };
writeFileSync(`${OUT}/layout.json`, JSON.stringify({ locations, wheel: WHEEL, climb: steps.filter(moves).map((s) => ({ node: s.turn ? `gear${s.i}` : `${s.kind}${s.i}`, p: place(s.x, s.y, s.z), yaw: YAW + s.ry })), machines: Object.fromEntries(Object.entries(places.arcade.anchors).filter(([k]) => k.startsWith('machine:')).map(([k, v]) => [k.slice(8), v])), lights: Object.values(places).flatMap((p) => p.lights), signs: Object.fromEntries(Object.entries(places).map(([k, p]) => [k, p.signs.filter((q) => q.type === 'text')])), instances: Object.fromEntries(Object.entries(inst).map(([k, v]) => [k, Array.from(v, (n) => Math.round(n * 1e3) / 1e3)])) }));
console.log('ready', readdirSync(OUT).join(' '));
