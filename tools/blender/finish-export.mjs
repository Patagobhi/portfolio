// Blender exports in blender-projects/_export -> compressed files in public/models
//   node tools/blender/finish-export.mjs [character] [reel] [entry] [scooter] [machines]
import { statSync } from 'node:fs';
import sharp from 'sharp';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { resample, meshopt, mergeDocuments, prune, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { io } from '../lib/export.mjs';
import { pack } from '../lib/pack.mjs';

const want = process.argv.length > 2 ? process.argv.slice(2) : ['character', 'reel', 'entry'];
for (const name of want) {
  const doc = await io.read(`blender-projects/_export/${name}.glb`), root = doc.getRoot();
  if (name === 'entry') { // the pixel pieces (08_floating.py), the controller (07_controller.py) and the treasures (60_entry.py)
    const scene = root.listScenes()[0];
    for (const file of ['controller', 'treasures']) {
      const own = await io.read(`blender-projects/_export/${file}.glb`), parts = new Set(own.getRoot().listNodes().map((n) => n.getName().replace(/_(solid|glow|gem|glass|brew|water|print)$/, '')));
      for (const n of root.listNodes()) if (parts.has(n.getName())) n.dispose();
      mergeDocuments(doc, own); for (const s of root.listScenes().slice(1)) { for (const n of s.listChildren()) scene.addChild(n); s.dispose(); }
    }
    await sharp('tools/blender/prints.svg', { density: 72 }).resize(768).webp({ quality: 84 }).toFile('public/textures/prints.webp');
    await doc.transform(unpartition());
    await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 16 }));
    await io.write('public/models/entry.glb', doc); await pack(io, 'public/models/entry.glb'); console.log('entry.glb', Math.round(statSync('public/models/entry.glb').size / 1024), 'KB', root.listNodes().map((n) => n.getName()).join(' ')); continue;
  }
  if (name === 'character') { // textured and skinned: pictures painted by 11_hero_paint.py
    const clips = root.listAnimations().map((a) => a.getName()).sort();
    if (`${clips}` !== 'Climb,Fall,Idle,Interact,Jog,Jump,Land,Look,Push,Ride,Run,Sit,Stop,Walk') throw new Error(`Unexpected clips: ${clips}`);
    doc.createExtension(EXTTextureWebP).setRequired(true);
    const picture = async (id, size, q) => doc.createTexture(id).setMimeType('image/webp').setURI(`${id}.webp`).setImage(await sharp(`blender-projects/_export/${id}.png`).resize(size, size, { kernel: 'lanczos3' }).webp({ quality: q, effort: 6 }).toBuffer());
    const color = await picture('hero_color', 2048, 86), normal = await picture('hero_normal', 2048, 84), orm = await picture('hero_orm', 1024, 82);
    for (const m of root.listMaterials()) if (/glow/i.test(m.getName())) m.setName('glow').setBaseColorFactor([0.1, 0.78, 0.9, 1]); else m.setName('hero').setBaseColorTexture(color).setNormalTexture(normal).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setMetallicFactor(0).setRoughnessFactor(1);
    for (const a of root.listAnimations()) for (const c of a.listChannels()) if (c.getTargetPath() === 'scale' || (c.getTargetPath() === 'translation' && c.getTargetNode().getName() !== 'hips')) c.dispose();
    await doc.transform(resample(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
    await io.write('public/models/character.glb', doc); await pack(io, 'public/models/character.glb'); console.log('character.glb', Math.round(statSync('public/models/character.glb').size / 1024), 'KB'); continue;
  }
  if (name === 'flora') {
    for (const m of root.listMaterials()) m.setName(/glow/i.test(m.getName()) ? 'glow' : /leaf/i.test(m.getName()) ? 'leaf' : 'solid');
    await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 }));
    await io.write('public/models/flora.glb', doc); await pack(io, 'public/models/flora.glb'); console.log('flora.glb', Math.round(statSync('public/models/flora.glb').size / 1024), 'KB', root.listNodes().length, 'nodes'); continue;
  }
  if (name === 'flowers') { // one material, one picture: its channels are data, so no pixel may become fully transparent (webp would forget its colour)
    for (const m of root.listMaterials()) m.setName('flower');
    await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 }));
    await io.write('public/models/flowers.glb', doc); await pack(io, 'public/models/flowers.glb');
    const { data, info } = await sharp('blender-projects/_export/flower_atlas.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 3; i < data.length; i += 4) data[i] = Math.max(data[i], 3);
    const pic = () => sharp(data, { raw: info }); await pic().webp({ quality: 90, alphaQuality: 90, smartSubsample: true, effort: 6 }).toFile('public/textures/flower.webp'); await pic().resize(info.width / 2, info.height / 2, { kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 90, smartSubsample: true, effort: 6 }).toFile('public/textures/flower-s.webp');
    console.log('flowers', ...['models/flowers.glb', 'textures/flower.webp', 'textures/flower-s.webp'].map((f) => `${f} ${Math.round(statSync(`public/${f}`).size / 1024)} KB`), root.listNodes().length, 'nodes'); continue;
  }
  if (name === 'places') { // pieces for the buildings: kept beside their generators, which bake light into them (tools/build-assets.mjs)
    for (const m of root.listMaterials()) m.setName(m.getName().includes('glow') ? 'glow' : 'solid');
    await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 8, quantizeTexcoord: 16 })); await io.write('tools/models/parts.glb', doc);
    console.log('parts.glb', Math.round(statSync('tools/models/parts.glb').size / 1024), 'KB', root.listNodes().filter((n) => n.getMesh()).map((n) => `${n.getName()}:${n.getMesh().listPrimitives().reduce((s, p) => s + p.getIndices().getCount() / 3, 0)}`).join(' ')); continue;
  }
  if (name === 'islands') { // the cliff and the floating islands; plain nodes, one mesh per surface
    for (const m of root.listMaterials()) m.setName(['glow', 'leaf', 'fall'].find((k) => m.getName().includes(k)) ?? 'solid');
    await doc.transform(weld(), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 })); await io.write('public/models/islands.glb', doc); await pack(io, 'public/models/islands.glb');
    console.log('islands.glb', Math.round(statSync('public/models/islands.glb').size / 1024), 'KB', root.listNodes().map((n) => n.getName()).join(' ')); continue;
  }
  if (name === 'mountains') { // no normals: their light is in the picture
    await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeTexcoord: 14 })); await io.write('public/models/mountains.glb', doc); await pack(io, 'public/models/mountains.glb');
    const src = sharp('blender-projects/_export/ridge.png'), { width: w, height: h } = await src.metadata(); for (const [tag, k] of [['', 1], ['-s', 2]]) await src.clone().resize(w / k, h / k).extractChannel(0).webp({ quality: k === 1 ? 58 : 66, effort: 6 }).toFile(`public/textures/ridge${tag}.webp`);
    console.log(...['models/mountains.glb', 'textures/ridge.webp', 'textures/ridge-s.webp'].map((f) => `${f} ${Math.round(statSync(`public/${f}`).size / 1024)} KB`)); continue;
  }
  if (name === 'workshop') { // lit room: every material keeps its name, the light pictures become webp
    for (const n of root.listNodes()) n.getMesh()?.setName(n.getName());
    for (const n of root.listNodes()) if (n.getName() === 'robotHead') { const m = n.getMesh(); n.setMesh(null).addChild(doc.createNode('robotHeadShell').setMesh(m)); } // packing moves the node that carries the mesh; the neck joint must stay where it is
    for (const m of root.listMaterials()) m.setName(m.getName().replace(/\.\d+$/, ''));
    await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 16 }));
    await io.write('public/models/workshop.glb', doc); await pack(io, 'public/models/workshop.glb');
    for (const [id, q] of [['workshop-light', 90], ['workshop-sun', 84]]) for (const [tag, size] of [['', 2048], ['-s', 1024]]) await sharp(`blender-projects/_export/${id}.png`).resize(size, size).webp({ quality: q, effort: 6 }).toFile(`public/textures/${id}${tag}.webp`);
    const kb = (f) => Math.round(statSync(f).size / 1024); console.log('workshop.glb', kb('public/models/workshop.glb'), 'KB', root.listMeshes().map((m) => `${m.getName()}:${m.listPrimitives().map((p) => p.listSemantics().join('+')).join('|')}`).join(' '), '\nlight', kb('public/textures/workshop-light.webp'), kb('public/textures/workshop-light-s.webp'), 'sun', kb('public/textures/workshop-sun.webp'), kb('public/textures/workshop-sun-s.webp')); continue;
  }
  for (const m of root.listMaterials()) m.setName(/glow/i.test(m.getName()) ? 'glow' : 'solid');
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const has = p.listSemantics();
    for (const need of ['COLOR_0', '_LIGHT', 'TEXCOORD_0']) if (!has.includes(need)) throw new Error(`${m.getName()} lost ${need} on export (has ${has})`);
  }
  if (name === 'scooter' || name === 'machines') for (const n of root.listNodes()) n.getMesh()?.setName(n.getName());
  await doc.transform(resample(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
  await io.write(`public/models/${name}.glb`, doc); await pack(io, `public/models/${name}.glb`);
  console.log(`${name}.glb`, Math.round(statSync(`public/models/${name}.glb`).size / 1024), 'KB');
}
