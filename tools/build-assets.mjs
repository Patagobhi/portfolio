// npm run assets            build everything except the scooter and cabinets, which are finished in Blender
// npm run assets -- studio  build only some files
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Matrix3, Matrix4, Vector3 } from 'three';
import { withCopies } from './lib/copies.mjs';
import { io, writeGLB } from './lib/export.mjs';
import { byId } from '../src/data/locations.js';
import * as yard from './models/places.mjs';
import * as buildings from './models/buildings.mjs';
import { plaza } from './models/plaza.mjs';
import { climb } from './models/climb.mjs';
import { wheel } from './models/wheel.mjs';
import { scooterParts } from './models/scooter.mjs';

const P = { ...yard, ...buildings, plaza, climb, wheel };
const OUT = 'public/models', GEN = 'src/world/generated';
mkdirSync(OUT, { recursive: true }); mkdirSync(GEN, { recursive: true });

const r3 = (v) => Math.round(v * 1000) / 1000;
/** Local -> world, so runtime code never repeats the transform. */
function toWorld(kit, loc) {
  const c = Math.cos(loc.yaw), s = Math.sin(loc.yaw);
  const pt = ([x, y, z]) => [r3(loc.x + x * c + z * s), r3(loc.y + y), r3(loc.z - x * s + z * c)];
  return {
    lights: kit.lights.map((l) => ({ p: pt(l.p), c: l.c.map(r3), power: r3(l.power), reach: l.reach })),
    colliders: kit.colliders.map((o) => { const [x, , z] = pt([o.x, 0, o.z]); return Object.fromEntries(Object.entries({ ...o, x, z, y0: r3(o.y0 + loc.y), y1: r3(o.y1 + loc.y), ...(o.t === 'b' ? { a: r3(o.a + loc.yaw) } : {}) }).map(([k, v]) => [k, typeof v === 'number' ? r3(v) : v])); }),
    anchors: Object.fromEntries(Object.entries(kit.anchors).map(([k, a]) => [k, { ...a, p: pt(a.p), yaw: r3(a.yaw + loc.yaw) }])),
    signs: kit.signs,
  };
}

/** Pieces modelled in Blender (tools/blender/50_places.py) join the shell of their building before its light is baked. */
async function wear(id, kit) {
  for (const node of (await io.read('tools/models/parts.glb')).getRoot().listNodes()) {
    const [place, kind] = node.getName().split('_'); if (place !== id || !node.getMesh()) continue;
    const M = new Matrix4().fromArray(node.getWorldMatrix()), R = new Matrix3().getNormalMatrix(M), B = kit[kind], v = new Vector3(), n = new Vector3();
    for (const p of node.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), Nn = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), C = p.getAttribute('COLOR_0'), L = p.getAttribute('_LIGHT'), ix = p.getIndices().getArray(), a = [], b = [], u = [], c = [], l = [];
      for (const i of ix) { v.fromArray(P.getElement(i, a)).applyMatrix4(M); n.fromArray(Nn.getElement(i, b)).applyMatrix3(R).normalize(); U.getElement(i, u); C.getElement(i, c); L.getElement(i, l); B.p.push(v.x, v.y, v.z); B.n.push(n.x, n.y, n.z); B.u.push(u[0] * 64 - 16, u[1] * 64 - 16); B.c.push(c[0] * c[0], c[1] * c[1], c[2] * c[2]); B.m.push(l[3]); }
    }
  }
}

const jobs = {
  // flora.glb and flowers.glb are owned by Blender: tools/blender/20_foliage.py and 22_flowers.py
  machines: async () => { const m = P.machines(); await writeGLB(`${OUT}/machines.glb`, m); return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { signs: v.kit.signs }])); },
  scooter: async () => writeGLB(`${OUT}/scooter.glb`, scooterParts()),
  // The published scooter and cabinets get rounded edges in Blender afterwards: tools/blender/09_props.py
  // character.glb is owned by Blender (rig + animations): see tools/blender/
};
for (const id of ['plaza', 'studio', 'arcade', 'lab', 'hall', 'tower', 'climb', 'wheel']) jobs[id] = async () => {
  const made = withCopies(P[id]), kit = made.kit ?? made; await wear(id, kit);
  const room = kit.anchors.room, c = Math.cos(room?.yaw ?? 0), s = Math.sin(room?.yaw ?? 0);
  const split = room && !made.within && ((x, y, z) => { const dx = x - room.p[0], dz = z - room.p[2], u = dx * c - dz * s, v = dx * s + dz * c; return y > room.p[1] - 0.06 && y < room.p[1] + room.h + 0.05 && (room.round ? Math.hypot(u, v) < room.hw + 0.02 : Math.abs(u) < room.hw + 0.02 && Math.abs(v) < room.hd + 0.02); });
  await writeGLB(`${OUT}/${id}.glb`, { [id]: { kit, split }, ...(made.parts ?? {}) }, { share: true }); if (made.within) await writeGLB(`${OUT}/${id}-in.glb`, made.within.parts());
  return toWorld(kit, byId[id === 'climb' ? 'lab' : id]);
};

const want = process.argv.slice(2);
if (want.length === 1) {
  const data = await jobs[want[0]]();
  if (data) writeFileSync(`${GEN}/${want[0]}.json`, JSON.stringify(data));
} else { // one process per file: baking is CPU-bound and independent
  const list = (want.length ? want : Object.keys(jobs).filter((n) => n !== 'scooter' && n !== 'machines'));
  const codes = await Promise.all(list.map((n) => new Promise((res) => spawn(process.execPath, [fileURLToPath(import.meta.url), n], { stdio: 'inherit' }).on('exit', res))));
  if (codes.some(Boolean)) process.exit(1);
}
