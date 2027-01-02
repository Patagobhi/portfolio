// Pieces a building has several of (tools/lib/copies.mjs): stored once, drawn in one go, each copy with its own place, colour and light.
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { copiesOf } from './assets.js';

const p = new Vector3(), q = new Quaternion(), s = new Vector3(), M = new Matrix4(), c = new Color();
const row = (a, n) => new InstancedBufferAttribute(Float32Array.from(a.flat()), n);

/** The instanced pieces that belong to a node of a model, as one group. mats: { solid, glow }, both made for copies. */
export function copies(file, name, mats, { cast = true } = {}) {
  const out = new Group();
  for (const node of copiesOf(file, name)) {
    const { at, tint, shine, light, lean } = node.userData.copies, parts = []; node.updateMatrixWorld(true); node.traverse((o) => { if (o.isMesh) parts.push(o); });
    for (const o of parts) {
      const glows = o.material.name === 'glow', m = new InstancedMesh(o.geometry, glows ? mats.glow : mats.solid, at.length), paint = glows ? shine : tint;
      if (!glows) { o.geometry.setAttribute('iLight', row(light ?? at.map(() => [1, 1, 1, 1]), 4)); o.geometry.setAttribute('iLean', row(lean ?? at.map(() => [0, 0, 0]), 3)); }
      at.forEach((a, i) => { m.setMatrixAt(i, M.compose(p.fromArray(a), q.fromArray(a, 3), s.setScalar(a[7])).multiply(o.matrixWorld)); m.setColorAt(i, paint ? c.setRGB(...paint[i].map((e) => Math.sqrt(Math.max(0, e)))) : c.setRGB(1, 1, 1)); }); // vertex colours are square roots, so this factor is one too
      m.computeBoundingBox(); m.computeBoundingSphere(); m.castShadow = cast && !glows; m.receiveShadow = !glows; m.name = node.name; out.add(m);
    }
  }
  return out;
}
