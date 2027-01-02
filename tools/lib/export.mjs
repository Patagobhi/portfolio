// Kits -> welded, quantised, packed GLB
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMaterialsEmissiveStrength, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { statSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { bake } from './bake.mjs';
import { findCopies, litAlike, shareLight } from './copies.mjs';
import { pack } from './pack.mjs';
import { clamp } from '../../src/world/math.js';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
export const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization, KHRMaterialsEmissiveStrength]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** Tiling UVs live in roughly -16..48 metres; store them as 16-bit fractions of that range. The shader unpacks. */
export const packUV = (uv) => Uint16Array.from(uv, (v) => Math.round(clamp((v + 16) / 64) * 65535));
const b8 = (v) => Math.round(clamp(v) * 255), r4 = (v) => Math.round(v * 1e4) / 1e4, size = { VEC2: 2, VEC3: 3, VEC4: 4, SCALAR: 1 };
const fill = (doc, buf, mesh, material, A) => { const prim = doc.createPrimitive().setMaterial(material); for (const [sem, [type, arr, norm = false]] of Object.entries(A)) prim.setAttribute(sem, doc.createAccessor().setBuffer(buf).setType(type).setNormalized(norm).setArray(arr)); mesh.addPrimitive(prim); };

/** One piece of a group of copies, in its own frame, and how each copy differs: where it stands, its colour, its light. Runtime: src/scenes/copies.js. */
function writeCopies(doc, buf, scene, mats, kit, baked, group, name, split) {
  const M = group.marks, lit = baked && shareLight(group, kit, baked), top = lit ? Math.max(1e-3, ...lit.light) / 4 : 1, p = new Vector3(), q = new Quaternion(), s = new Vector3();
  const copies = { at: M.map((m) => { m.at.decompose(p, q, s); return [...p.toArray(), ...q.toArray(), s.x].map(r4); }), ...(group.tint.some((t) => t.some((e) => Math.abs(e - 1) > 0.02)) ? { tint: group.tint.map((t) => t.map(r4)) } : {}), ...(group.shine.some((t) => t.some((e) => Math.abs(e - 1) > 0.02)) ? { shine: group.shine.map((t) => t.map(r4)) } : {}), ...(lit ? { light: lit.each.map((e) => [...e.rgb.map((v) => r4(v * top)), r4(e.open)]), lean: lit.each.map((e) => e.lean.map(r4)) } : {}) };
  const inside = (kind, t) => split && M.every((m) => { const g = kit[kind], o = (m[kind][0] + t * 3) * 3; return [0, 3, 6].every((e) => split(g.p[o + e], g.p[o + e + 1], g.p[o + e + 2])); });
  const nodes = [[name, false], [`${name}In`, true]].map(([of, room], h) => {
    const mesh = doc.createMesh(`${of}_copies`);
    for (const kind of ['solid', 'glow']) {
      const [a, b] = M[0][kind], g = kit[kind], own = kind === 'solid' ? group.a : group.b, keep = []; for (let t = 0; t < (b - a) / 3; t++) if (!!inside(kind, t) === room) keep.push(t * 3, t * 3 + 1, t * 3 + 2); if (!keep.length) continue;
      const pick = (arr, k, off = 0) => { const out = new arr.constructor(keep.length * k); keep.forEach((v, i) => { for (let j = 0; j < k; j++) out[i * k + j] = arr[(off + v) * k + j]; }); return out; }, n = keep.length, col = new Uint8Array(n * 4), lt = new Uint8Array(n * 4);
      keep.forEach((v, i) => { for (let c = 0; c < 3; c++) { col[i * 4 + c] = b8(Math.sqrt(clamp(g.c[(a + v) * 3 + c]))); lt[i * 4 + c] = lit && kind === 'solid' ? b8(Math.sqrt(lit.light[v] / top / 4)) : 0; } col[i * 4 + 3] = lit && kind === 'solid' ? b8(lit.ao[v]) : 255; lt[i * 4 + 3] = b8(g.m[a + v]); });
      fill(doc, buf, mesh, mats[kind], { POSITION: ['VEC3', pick(own.p, 3)], NORMAL: ['VEC3', pick(own.n, 3)], TEXCOORD_0: ['VEC2', pick(packUV(g.u.slice(a * 2, b * 2)), 2), true], COLOR_0: ['VEC4', col, true], _LIGHT: ['VEC4', lt, true] });
    }
    return mesh.listPrimitives().length ? [of, mesh] : (mesh.dispose(), null);
  }).filter(Boolean);
  for (const [of, mesh] of nodes) scene.addChild(doc.createNode(`${of}_copies`).setExtras({ of, copies }).setMesh(mesh)); return lit?.error;
}

/** parts: { name: { kit, bake?: opts|false, baked?: light that was baked elsewhere, at?: [x,y,z], extras?: notes kept with the node, split?: (x,y,z) => boolean } }. Triangles wholly inside `split` go to a node called `<name>In`, so rooms can be skipped while nobody can see them. share: store what a part has several of once (copies.mjs). */
export async function writeGLB(file, parts, { extras, share = false } = {}) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)), buf = doc.createBuffer(), scene = doc.createScene();
  const mats = { solid: doc.createMaterial('solid'), glow: doc.createMaterial('glow') };
  let tris = 0;
  for (const [name, part] of Object.entries(parts)) {
    const lit = part.baked ?? (part.bake !== false && part.kit.solid.m.length ? bake(part.kit.solid, [...part.kit.lights, ...(part.lights ?? [])], part.bake) : null), found = share && !part.baked ? findCopies(part.kit) : [], groups = lit ? litAlike(found, part.kit, lit) : found;
    const halves = part.split ? [name, `${name}In`] : [name], meshes = halves.map((h) => doc.createMesh(h));
    for (const kind of ['solid', 'glow']) {
      const g = part.kit[kind], n = g.p.length / 3;
      if (!n) continue;
      tris += n / 3; const gone = groups.length && new Uint8Array(n / 3); for (const c of groups) for (const m of c.marks) gone.fill(1, m[kind][0] / 3, m[kind][1] / 3);
      const baked = kind === 'solid' ? lit : null;
      const col = new Uint8Array(n * 4), lt = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        // colours are stored gamma-encoded: 8 bits are too few for dark linear values
        for (let a = 0; a < 3; a++) { col[i * 4 + a] = b8(Math.sqrt(clamp(g.c[i * 3 + a]))); lt[i * 4 + a] = baked ? b8(Math.sqrt(baked.light[i * 3 + a] / 4)) : 0; }
        col[i * 4 + 3] = baked ? b8(baked.ao[i]) : g.ao ? b8(g.ao[i]) : 255;
        lt[i * 4 + 3] = b8(g.m[i]);
      }
      const side = part.split && Uint8Array.from({ length: n / 3 }, (_, t) => [0, 3, 6].every((o) => part.split(g.p[t * 9 + o], g.p[t * 9 + o + 1], g.p[t * 9 + o + 2])));
      for (const [h, mesh] of meshes.entries()) {
      const keep = (side || gone) && Array.from({ length: n / 3 }, (_, t) => t).filter((t) => (!side || side[t] === h) && !(gone && gone[t])), take = (arr, k) => { if (!keep) return arr; const out = new arr.constructor(keep.length * 3 * k); keep.forEach((t, i) => { for (let j = 0; j < 3 * k; j++) out[i * 3 * k + j] = arr[t * 3 * k + j]; }); return out; }; if (keep && !keep.length) continue;
      const A = { POSITION: ['VEC3', new Float32Array(g.p)], NORMAL: ['VEC3', new Float32Array(g.n)], TEXCOORD_0: ['VEC2', packUV(g.u), true], COLOR_0: ['VEC4', col, true], _LIGHT: ['VEC4', lt, true], ...(g.w ? { _SWAY: ['SCALAR', new Uint8Array(g.w.map(b8)), true] } : {}) };
      for (const v of Object.values(A)) v[1] = take(v[1], size[v[0]]); fill(doc, buf, mesh, mats[kind], A);
      }
    }
    halves.forEach((h, i) => scene.addChild(doc.createNode(h).setTranslation(part.at ?? [0, 0, 0]).setExtras(part.extras ?? {}).setMesh(meshes[i])));
    const off = groups.map((c) => writeCopies(doc, buf, scene, mats, part.kit, lit, c, name, part.split)).filter(Boolean); if (groups.length) console.log(`  ${name}: ${groups.length} pieces stand in ${groups.reduce((a, c) => a + c.marks.length, 0)} places; their light is off by ${off.map((e) => e.map((v) => v.toFixed(3)).join('/')).join(' ')}`);
  }
  const drawn = scene.listChildren().reduce((a, n) => a + n.getMesh().listPrimitives().reduce((b, p) => b + p.getAttribute('POSITION').getCount() / 3, 0) * (n.getExtras().copies?.at.length ?? 1), 0); if (drawn !== tris) throw new Error(`${file}: ${tris} triangles were modelled, ${drawn} would be drawn`);
  if (extras) scene.setExtras(extras);
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
  await io.write(file, doc); await pack(io, file);
  const kb = Math.round(statSync(file).size / 1024);
  console.log(`${file.replace(/\\/g, '/').split('/').pop().padEnd(16)} ${String(Math.round(tris)).padStart(7)} tris  ${String(kb).padStart(5)} KB`);
}
