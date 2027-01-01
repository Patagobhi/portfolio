import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Euler, Quaternion, Vector3, Matrix4 } from 'three';
import { ENTRY, entryFov } from '../data/entry.js';
import { player, view, fx, input } from '../systems/runtime.js';
import { cameraBlocked } from '../systems/collision.js';
import { byId } from '../data/locations.js';
import { WHEEL } from '../data/wheel.js';
import { scooter } from '../systems/scooter.js';
import { ride } from '../wheel/ride.js';
import { shared } from '../scenes/materials.js';
import { useStore, isBlocked } from '../systems/store.js';
import { damp, dampAngle, clamp, smooth, lerp } from '../world/math.js';

const FOV = 54, W = byId.wheel, HUB = [W.x, W.y + WHEEL.hub, W.z], FX = Math.sin(W.yaw), FZ = Math.cos(W.yaw);
/** On the wheel the camera leaves his shoulder: it floats out in front of the cabin and swings round with the height of the ride. Moving the mouse turns it. */
function cinema(k, r, dt) {
  const on = ride.mode === 'on' || ride.mode === 'home' || (ride.mode === 'board' && ride.t > 0.5); if (ride.mode === 'board' || k.on < 0.001) { k.yaw = view.yaw; k.pitch = view.pitch; } if (ride.mode === 'board') k.fresh = true; else if (k.fresh && on) { k.fresh = false; k.yaw = view.yaw; k.pitch = view.pitch; }
  k.on = damp(k.on, on ? 1 : 0, on ? 1.5 : 3.2, dt); if (k.on < 0.002 && !on) { k.on = 0; return; }
  const h = smooth(0.08, 0.92, clamp((player.y - HUB[1] - WHEEL.floor + WHEEL.R) / (2 * WHEEL.R))); // 0 at the deck, 1 at the top: his face first, then the view he is looking at
  const a = Math.atan2(FX, FZ) + lerp(0.72, Math.PI - 0.5, h) + (view.yaw - k.yaw), up = lerp(0.2, 1.7, h) + (view.pitch - k.pitch) * 3, d = lerp(3.7, 4.9, h);
  k.pos.set(player.x + Math.sin(a) * d, player.y + 1.1 + up, player.z + Math.cos(a) * d); k.aim.set(player.x + FX * h * 2, player.y + 0.95, player.z + FZ * h * 2); k.q.setFromRotationMatrix(k.m.lookAt(k.pos, k.aim, k.up)); const e = smooth(0, 1, k.on); r.pos.lerp(k.pos, e); r.quat.slerp(k.q, e);
}
/** Third-person follow camera. It shortens its own arm when something is in the way and eases back out afterwards. */
export default function CameraRig() {
  const camera = useThree((s) => s.camera);
  const r = useMemo(() => { const p = new Vector3(...ENTRY.camera), q = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(p, new Vector3(...ENTRY.target), new Vector3(0, 1, 0))); return { from: p, fromQ: q, arm: view.dist, yaw: view.yaw, pitch: view.pitch, tx: 0, ty: 0, tz: 0, seen: -1, pos: new Vector3(), quat: new Quaternion(), e: new Euler(0, 0, 0, 'YXZ') }; }, []);
  view.camera = camera; const k = useMemo(() => ({ on: 0, pos: new Vector3(), aim: new Vector3(), q: new Quaternion(), m: new Matrix4(), up: new Vector3(0, 1, 0) }), []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), jump = r.seen !== player.teleport;
    if (jump) { r.seen = player.teleport; r.tx = player.x; r.ty = player.y; r.tz = player.z; r.yaw = view.yaw; r.pitch = view.pitch; r.arm = view.dist; }
    // drift gently behind the player when running without touching the mouse
    if (!isBlocked(useStore.getState()) && input.x && player.speed > 2) view.yaw -= input.x * dt * 0.55;
    r.tx = damp(r.tx, player.x, 14, dt); r.tz = damp(r.tz, player.z, 14, dt); r.ty = damp(r.ty, player.y, player.grounded ? 9 : 5, dt);
    r.yaw = dampAngle(r.yaw, view.yaw, 22, dt); r.pitch = damp(r.pitch, view.pitch, 22, dt);
    const cp = Math.cos(r.pitch), dx = Math.sin(r.yaw) * cp, dy = Math.sin(r.pitch), dz = Math.cos(r.yaw) * cp, side = 0.34;
    const ox = r.tx + Math.cos(r.yaw) * side, oy = r.ty + 1.42, oz = r.tz - Math.sin(r.yaw) * side;
    const reach = player.room ? Math.min(view.dist, 4.1) : view.dist + (scooter.riding ? 0.7 : 0); let arm = reach;
    for (let d = 0.5; d <= reach; d += 0.22) if (cameraBlocked(ox + dx * d, oy + dy * d, oz + dz * d)) { arm = Math.max(0.9, d - 0.3); break; }
    r.arm = arm < r.arm ? damp(r.arm, arm, 28, dt) : damp(r.arm, arm, 3.5, dt);
    r.pos.set(ox + dx * r.arm, oy + dy * r.arm - player.land * 0.07, oz + dz * r.arm); r.quat.setFromEuler(r.e.set(-r.pitch - 0.015, r.yaw, 0));
    cinema(k, r, dt);
    let fov = FOV + clamp((player.speed - 4.5) / 3) * 5 + fx.portal * 22;
    if (fx.intro < 1) { const t = smooth(0, 1, fx.intro); r.pos.lerpVectors(r.from, r.pos.clone(), t); r.quat.copy(r.fromQ.clone().slerp(r.quat, t)); fov = lerp(entryFov(camera.aspect), fov, t); }
    shared.uFocus.value = r.arm * clamp(fx.intro);
    camera.position.copy(r.pos); camera.quaternion.copy(r.quat);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fx.intro < 1 ? fov : damp(camera.fov, fov, 9, dt); camera.updateProjectionMatrix(); }
  }, -1);
  return null;
}
