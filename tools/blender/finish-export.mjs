// Blender exports in blender-projects/_export -> compressed files in public/models
//   node tools/blender/finish-export.mjs [character] [reel] [entry] [scooter] [machines]
import { statSync } from 'node:fs';
import { resample, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { io } from '../lib/export.mjs';

const want = process.argv.length > 2 ? process.argv.slice(2) : ['character', 'reel', 'entry'];
for (const name of want) {
  const doc = await io.read(`blender-projects/_export/${name}.glb`), root = doc.getRoot();
  if (name === 'entry') { // ordinary glossy materials: nothing baked to protect
    await doc.transform(weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
    await io.write('public/models/entry.glb', doc); console.log('entry.glb', Math.round(statSync('public/models/entry.glb').size / 1024), 'KB', root.listNodes().map((n) => n.getName()).join(' ')); continue;
  }
  for (const m of root.listMaterials()) m.setName(/glow/i.test(m.getName()) ? 'glow' : 'solid');
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const has = p.listSemantics();
    for (const need of ['COLOR_0', '_LIGHT', 'TEXCOORD_0']) if (!has.includes(need)) throw new Error(`${m.getName()} lost ${need} on export (has ${has})`);
  }
  if (name === 'scooter' || name === 'machines') for (const n of root.listNodes()) n.getMesh()?.setName(n.getName());
  if (name === 'character') {
    const clips = root.listAnimations().map((a) => a.getName()).sort();
    if (`${clips}` !== 'Climb,Fall,Idle,Interact,Jog,Jump,Land,Look,Push,Ride,Run,Sit,Stop,Walk') throw new Error(`Unexpected clips: ${clips}`);
  }
  await doc.transform(resample(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
  await io.write(`public/models/${name}.glb`, doc);
  console.log(`${name}.glb`, Math.round(statSync(`public/models/${name}.glb`).size / 1024), 'KB');
}
