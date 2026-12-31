// blender-projects/_export/character.glb (written by Blender) -> compressed public/models/character.glb
import { statSync } from 'node:fs';
import { resample, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { io } from '../lib/export.mjs';

const doc = await io.read('blender-projects/_export/character.glb'), root = doc.getRoot();
for (const m of root.listMaterials()) m.setName(/glow/i.test(m.getName()) ? 'glow' : 'solid');
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
  const has = p.listSemantics();
  for (const need of ['COLOR_0', '_LIGHT', 'TEXCOORD_0']) if (!has.includes(need)) throw new Error(`${m.getName()} lost ${need} on export (has ${has})`);
}
const clips = root.listAnimations().map((a) => a.getName()).sort();
if (`${clips}` !== 'Idle,Jump,Land,Run,Walk') throw new Error(`Unexpected clips: ${clips}`);
await doc.transform(resample(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
await io.write('public/models/character.glb', doc);
console.log('character.glb', Math.round(statSync('public/models/character.glb').size / 1024), 'KB', clips.join(' '), root.listNodes().map((n) => n.getName()).join(','));
