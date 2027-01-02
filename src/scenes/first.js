// Depth first. A building is thousands of planks, stones and beams in one mesh, drawn in the order they were built, so a room used to be shaded up to three times over:
// the shell outside, the beams behind the boards, then the boards themselves. Here the building he is in, or next to, first writes only how far away it is, which costs next to nothing.
// After that the graphics card shades each pixel once: only the surface that can be seen passes.
import { InstancedMesh, Mesh, MeshBasicMaterial } from 'three';
import { ORDER } from './order.js';

const depth = new MeshBasicMaterial({ colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); // a hair further away than the real surface, which then always passes
const WORTH = 600, twins = new Map(); // triangles below which it is not worth a call; place -> its depth-only meshes
const solid = (o) => o.isMesh && (o.material.isMeshStandardMaterial || o.material.isMeshLambertMaterial) && !o.material.transparent && !o.material.alphaTest && !o.userData.twin && ((o.geometry.index ?? o.geometry.attributes.position).count / 3) * (o.count ?? 1) >= WORTH;

/** Gives every solid mesh of an object a twin that only writes depth. They are drawn while `place` is near: see visibility.js. */
export function depthFirst(place, object) {
  const list = twins.get(place) ?? new Set(), found = []; twins.set(place, list); object.traverse((o) => { if (solid(o)) found.push(o); });
  for (const o of found) {
    const t = o.isInstancedMesh ? new InstancedMesh(o.geometry, depth, o.count) : new Mesh(o.geometry, depth);
    if (o.isInstancedMesh) { t.instanceMatrix = o.instanceMatrix; t.boundingBox = o.boundingBox; t.boundingSphere = o.boundingSphere; }
    t.renderOrder = ORDER.depth; t.visible = false; t.raycast = () => {}; t.userData.twin = true; t.frustumCulled = o.frustumCulled; o.userData.twin = true; o.add(t); list.add(t);
  }
  return object;
}
/** Switches them on for the places where `near` says so. */
export function drawDepth(near) { for (const [id, list] of twins) { const on = near(id); if (list.on !== on) { list.on = on; for (const t of list) t.visible = on; } } }
