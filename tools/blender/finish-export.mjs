// Blender exports in blender-projects/_export -> compressed files in public/models
//   node tools/blender/finish-export.mjs [character] [reel] [entry] [scooter] [machines]
import { statSync } from 'node:fs';
import { resample, meshopt, mergeDocuments, prune, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { io } from '../lib/export.mjs';

const want = process.argv.length > 2 ? process.argv.slice(2) : ['character', 'reel', 'entry'];
for (const name of want) {
  const doc = await io.read(`blender-projects/_export/${name}.glb`), root = doc.getRoot();
  if (name === 'entry') { // ordinary glossy materials: nothing baked to protect. The controller comes from its own file (07_controller.py)
    const own = await io.read('blender-projects/_export/controller.glb'), parts = new Set(own.getRoot().listNodes().map((n) => n.getName())), scene = root.listScenes()[0];
    for (const n of root.listNodes()) if (parts.has(n.getName())) n.dispose();
    mergeDocuments(doc, own); for (const s of root.listScenes().slice(1)) { for (const n of s.listChildren()) scene.addChild(n); s.dispose(); }
    await doc.transform(unpartition());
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
