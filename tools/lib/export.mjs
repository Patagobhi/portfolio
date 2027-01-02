// Kits -> welded, quantised, packed GLB
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMaterialsEmissiveStrength, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { statSync } from 'node:fs';
import { bake } from './bake.mjs';
import { pack } from './pack.mjs';
import { clamp } from '../../src/world/math.js';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
export const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization, KHRMaterialsEmissiveStrength]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** Tiling UVs live in roughly -16..48 metres; store them as 16-bit fractions of that range. The shader unpacks. */
export const packUV = (uv) => Uint16Array.from(uv, (v) => Math.round(clamp((v + 16) / 64) * 65535));
const b8 = (v) => Math.round(clamp(v) * 255);

/** parts: { name: { kit, bake?: opts|false, baked?: light that was baked elsewhere, at?: [x,y,z], extras?: notes kept with the node, split?: (x,y,z) => boolean } }. Triangles wholly inside `split` go to a node called `<name>In`, so rooms can be skipped while nobody can see them. */
export async function writeGLB(file, parts, { extras } = {}) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)), buf = doc.createBuffer(), scene = doc.createScene();
  const mats = { solid: doc.createMaterial('solid'), glow: doc.createMaterial('glow') };
  let tris = 0;
  for (const [name, part] of Object.entries(parts)) {
    const halves = part.split ? [name, `${name}In`] : [name], meshes = halves.map((h) => doc.createMesh(h));
    for (const kind of ['solid', 'glow']) {
      const g = part.kit[kind], n = g.p.length / 3;
      if (!n) continue;
      tris += n / 3;
      const baked = kind === 'solid' && part.baked ? part.baked : kind === 'solid' && part.bake !== false ? bake(g, [...part.kit.lights, ...(part.lights ?? [])], part.bake) : null;
      const col = new Uint8Array(n * 4), lt = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        // colours are stored gamma-encoded: 8 bits are too few for dark linear values
        for (let a = 0; a < 3; a++) { col[i * 4 + a] = b8(Math.sqrt(clamp(g.c[i * 3 + a]))); lt[i * 4 + a] = baked ? b8(Math.sqrt(baked.light[i * 3 + a] / 4)) : 0; }
        col[i * 4 + 3] = baked ? b8(baked.ao[i]) : g.ao ? b8(g.ao[i]) : 255;
        lt[i * 4 + 3] = b8(g.m[i]);
      }
      const side = part.split && Uint8Array.from({ length: n / 3 }, (_, t) => [0, 3, 6].every((o) => part.split(g.p[t * 9 + o], g.p[t * 9 + o + 1], g.p[t * 9 + o + 2])));
      for (const [h, mesh] of meshes.entries()) {
      const keep = side && Array.from(side.keys()).filter((t) => side[t] === h), take = (arr, k) => { if (!keep) return arr; const out = new arr.constructor(keep.length * 3 * k); keep.forEach((t, i) => { for (let j = 0; j < 3 * k; j++) out[i * 3 * k + j] = arr[t * 3 * k + j]; }); return out; }; if (keep && !keep.length) continue;
      const prim = doc.createPrimitive().setMaterial(mats[kind]), size = { VEC2: 2, VEC3: 3, VEC4: 4, SCALAR: 1 };
      const attr = (sem, type, arr, norm = false) => prim.setAttribute(sem, doc.createAccessor().setBuffer(buf).setType(type).setNormalized(norm).setArray(take(arr, size[type])));
      attr('POSITION', 'VEC3', new Float32Array(g.p)); attr('NORMAL', 'VEC3', new Float32Array(g.n)); attr('TEXCOORD_0', 'VEC2', packUV(g.u), true);
      attr('COLOR_0', 'VEC4', col, true); attr('_LIGHT', 'VEC4', lt, true);
      if (g.w) attr('_SWAY', 'SCALAR', new Uint8Array(g.w.map(b8)), true);
      mesh.addPrimitive(prim);
      }
    }
    halves.forEach((h, i) => scene.addChild(doc.createNode(h).setTranslation(part.at ?? [0, 0, 0]).setExtras(part.extras ?? {}).setMesh(meshes[i])));
  }
  if (extras) scene.setExtras(extras);
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
  await io.write(file, doc); await pack(io, file);
  const kb = Math.round(statSync(file).size / 1024);
  console.log(`${file.replace(/\\/g, '/').split('/').pop().padEnd(16)} ${String(Math.round(tris)).padStart(7)} tris  ${String(kb).padStart(5)} KB`);
}
