// Two-bone inverse kinematics. It runs after the animation mixer and before the frame is drawn, on the real skeleton:
// the clips say what the body wants to do, this makes hands and feet actually meet the world.
import { Matrix4, Quaternion, Vector3 } from 'three';

const a = new Vector3(), b = new Vector3(), c = new Vector3(), t = new Vector3(), u = new Vector3(), side = new Vector3(), mid = new Vector3(), v0 = new Vector3(), v1 = new Vector3();
const q = new Quaternion(), pw = new Quaternion(), keep = new Quaternion(), s = new Vector3(), p = new Vector3(), m = new Matrix4();
const worldQ = (o, out) => { o.matrixWorld.decompose(p, out, s); return out; };

/** Turn a bone by a rotation given in world space. */
export function turn(bone, delta) {
  worldQ(bone.parent, pw); bone.quaternion.premultiply(pw).premultiply(delta).premultiply(pw.invert()); bone.updateMatrix(); bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld, bone.matrix);
}
/** Bend `upper` and `lower` so `end` reaches `target` (world). The joint keeps bending the way the clip bends it, or toward `pole`. `end` keeps its own world rotation, plus `twist`. */
export function reach(upper, lower, end, target, weight, pole = null, twist = null) {
  if (weight < 0.002) return;
  a.setFromMatrixPosition(upper.matrixWorld); b.setFromMatrixPosition(lower.matrixWorld); c.setFromMatrixPosition(end.matrixWorld); worldQ(end, keep);
  t.copy(c).lerp(target, weight); const l1 = a.distanceTo(b), l2 = b.distanceTo(c); u.subVectors(t, a); const L = Math.min(Math.max(u.length(), Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.998); u.normalize(); t.copy(a).addScaledVector(u, L);
  side.subVectors(b, a); if (pole) { side.normalize().lerp(pole, weight); } side.addScaledVector(u, -side.dot(u)); if (side.lengthSq() < 1e-6) side.set(0, 0, 1).addScaledVector(u, -u.z); side.normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); mid.copy(a).addScaledVector(u, x).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
  turn(upper, q.setFromUnitVectors(v0.subVectors(b, a).normalize(), v1.subVectors(mid, a).normalize())); lower.matrixWorld.multiplyMatrices(upper.matrixWorld, lower.matrix); end.matrixWorld.multiplyMatrices(lower.matrixWorld, end.matrix);
  c.setFromMatrixPosition(end.matrixWorld); turn(lower, q.setFromUnitVectors(v0.subVectors(c, mid).normalize(), v1.subVectors(t, mid).normalize())); end.matrixWorld.multiplyMatrices(lower.matrixWorld, end.matrix);
  if (twist) keep.premultiply(q.identity().slerp(twist, weight)); worldQ(lower, pw); end.quaternion.copy(pw.invert().multiply(keep)); end.updateMatrix(); end.matrixWorld.multiplyMatrices(lower.matrixWorld, end.matrix); end.updateMatrixWorld(true);
}
export const boneAt = (bone, out) => out.setFromMatrixPosition(bone.matrixWorld);
export { m as scratch };
