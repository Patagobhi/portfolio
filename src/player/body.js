// What the animation clips cannot know: where the ground is under each foot, where the handlebars are, what he is reaching for.
// Runs every frame after the mixer: pelvis, legs, spine, arms, head, in that order.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { boneAt, reach, turn } from './ik.js';
import { player, view, world } from '../systems/runtime.js';
import { floorAt } from '../systems/collision.js';
import { scooter } from '../systems/scooter.js';
import { clamp, damp } from '../world/math.js';

const UP = new Vector3(0, 1, 0), GRIP = [0.215, 0.965, 0.253];
/** Where the wrist is when the palm lies on a bar of radius r that runs across, the hand pointing along `way`. m: 1 left, -1 right. The clips are made with the same numbers (tools/blender/12_hero_rig.py). */
export const wrist = (bar, r, way, m) => { const h = new Vector3(way[0] * m, way[1], way[2]).normalize(); return new Vector3(bar[0] * m, bar[1], bar[2]).addScaledVector(h, -0.072).addScaledVector(new Vector3(-m, 0, 0).cross(h).normalize(), m * (0.024 + r)); };
const bars = (steer, out) => out.makeRotationFromEuler(new Euler(-0.14, 0, 0)).multiply(new Matrix4().makeRotationY(steer)).setPosition(0, 0.2, 0.36);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Body {
  constructor(rig) {
    this.rig = rig; this.b = {}; rig.traverse((o) => { if (o.isBone) this.b[o.name.replace(/\W/g, '')] = o; });
    this.feet = ['L', 'R'].map((s) => ({ s, off: 0, pitch: 0, roll: 0, h: 0 })); this.drop = 0; this.on = 0; this.head = { yaw: 0, pitch: 0 }; this.acc = 0; this.bob = 0; this.wink = 2; this.bv = 0; this.vy = 0; this.sp = 0;
    this.rest = bars(0, new Matrix4()).invert(); this.hold = [1, -1].map((m) => wrist(GRIP, 0.022, [-0.1, -0.42, 0.9], m).applyMatrix4(this.rest)); this.lap = 0; this.grip = 0; this.hands = 0;
    this.v = new Vector3(); this.t = new Vector3(); this.pole = new Vector3(); this.q = new Quaternion(); this.q2 = new Quaternion(); this.m = new Matrix4(); this.f = new Vector3(); this.r = new Vector3();
  }
  update({ root, lean, dt, spin, still }) {
    const { b, v, t, q, q2, rig } = this, onFoot = !scooter.riding && !player.seat && !player.climb, planted = onFoot && player.grounded;
    this.on = damp(this.on, planted ? 1 : 0, planted ? 14 : 20, dt); const f = this.f.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)), r = this.r.set(f.z, 0, -f.x);
    rig.position.y = 0; root.updateWorldMatrix(true, true);

    // ---- the ground under each foot ----
    const kept = floorAt.ride, under = (x, z) => { const h = floorAt(x, z, player.y) - player.y; return h < -0.44 ? null : h; }; let low = 0;
    for (const o of this.feet) {
      const foot = b[`foot${o.s}`]; boneAt(foot, v); const h = this.on > 0.02 ? under(v.x, v.z) : 0; let off = clamp(h ?? 0, -0.36, 0.4), pitch = 0, roll = 0; o.h = v.y - player.y;
      // open ground may be steep; on built things a big difference is a step, not a slope
      const earth = h !== null && Math.abs(world.ground.at(v.x, v.z) - player.y - h) < 0.01, most1 = earth ? 0.24 : 0.13, most2 = earth ? 0.16 : 0.09;
      if (h !== null && this.on > 0.02) { const toe = under(v.x + f.x * 0.12, v.z + f.z * 0.12), heel = under(v.x - f.x * 0.06, v.z - f.z * 0.06), a = under(v.x + r.x * 0.06, v.z + r.z * 0.06), c = under(v.x - r.x * 0.06, v.z - r.z * 0.06); if (toe !== null && heel !== null && Math.abs(toe - heel) < most1) pitch = Math.atan2(toe - heel, 0.18); if (a !== null && c !== null && Math.abs(a - c) < most2) roll = Math.atan2(a - c, 0.12); }
      // follows a slope exactly, and takes a few frames over a step
      const to = off * this.on, most = 4 * dt; o.off += clamp(to - o.off, -most, most); o.pitch = damp(o.pitch, pitch * this.on, 14, dt); o.roll = damp(o.roll, roll * this.on, 14, dt); low = Math.min(low, o.off);
    }
    floorAt.ride = kept;
    // the pelvis sinks until the lower foot reaches, and rides a soft spring when he lands
    this.drop = damp(this.drop, low, 14, dt); const hit = player.grounded ? player.land : 0; this.bv += (-hit * 5 - this.bob * 260 - this.bv * 21) * dt; this.bob = clamp(this.bob + this.bv * dt, -0.10, 0.04);
    const sink = onFoot ? this.drop + this.bob * this.on : 0; rig.position.y = sink; rig.updateWorldMatrix(false, true);

    // ---- spine: leans into acceleration, follows turns and slopes a beat late ----
    if (onFoot) {
      const acc = dt ? (player.speed - this.sp) / dt : 0; this.sp = player.speed; this.acc = damp(this.acc, player.grounded ? clamp(acc * 0.010, -0.16, 0.16) : 0, 8, dt); const slope = clamp((this.feet[0].pitch + this.feet[1].pitch) * 0.5, -0.4, 0.4);
      // from the waist up: the hips carry the legs, and the feet are already placed
      turn(b.chest, q.setFromAxisAngle(r, this.acc + slope * 0.30 * clamp(player.speed / 2))); b.chest.updateMatrixWorld(true);
    } else this.sp = player.speed;

    // ---- legs ----
    for (const o of this.feet) {
      const lift = o.off; if (!onFoot || (Math.abs(lift - sink) < 0.002 && Math.abs(o.pitch) + Math.abs(o.roll) < 0.01)) continue;
      // the ankle stands square to the slope, not straight up
      const foot = b[`foot${o.s}`]; boneAt(foot, t); t.y += lift - sink; q.setFromAxisAngle(r, -o.pitch).multiply(q2.setFromAxisAngle(f, o.roll)); t.addScaledVector(v.copy(UP).applyQuaternion(q).sub(UP), o.h); reach(b[`leg${o.s}`], b[`shin${o.s}`], foot, t, 1, null, q);
    }

    // ---- hands: on the bars, on the ledge, or toward what he is using ----
    this.grip = damp(this.grip, scooter.riding && scooter.pop > 0.5 ? 1 : 0, 12, dt); this.hands = damp(this.hands, player.climb && player.climb.t < 0.74 ? 1 : 0, player.climb ? 30 : 12, dt);
    if (this.grip > 0.01) {
      const m = bars(scooter.steer, this.m); q.setFromRotationMatrix(m).multiply(q2.setFromRotationMatrix(this.rest)); lean.getWorldQuaternion(q2); const twist = q2.clone().multiply(q).multiply(q2.clone().invert());
      ['L', 'R'].forEach((s, i) => { t.copy(this.hold[i]).applyMatrix4(m).applyMatrix4(lean.matrixWorld); reach(b[`arm${s}`], b[`fore${s}`], b[`hand${s}`], t, this.grip, null, twist); });
    }
    if (this.hands > 0.01 && player.climb) { const c = player.climb; for (const [s, k] of [['L', 1], ['R', -1]]) { t.set(c.ex, c.y1 + 0.05, c.ez).addScaledVector(r, 0.20 * k).addScaledVector(f, 0.05); this.pole.copy(r).multiplyScalar(k).addScaledVector(UP, -0.6).addScaledVector(f, -0.3).normalize(); reach(b[`arm${s}`], b[`fore${s}`], b[`hand${s}`], t, this.hands, this.pole); } }
    this.lap = damp(this.lap, player.seat?.hands ? 1 : 0, 9, dt); if (player.seat?.hands) ['L', 'R'].forEach((s, i) => reach(b[`arm${s}`], b[`fore${s}`], b[`hand${s}`], t.copy(player.seat.hands[i]), this.lap));
    if (player.reach) { const p = player.reach; p.t += dt; const w = clamp(p.t / 0.28) * clamp((0.66 - p.t) / 0.24); boneAt(b.armR, v); t.set(p.x, p.y, p.z).sub(v); const d = t.length(); t.multiplyScalar(Math.min(0.42, d - 0.05) / d).add(v); if (t.clone().sub(v).dot(f) > 0) reach(b.armR, b.foreR, b.handR, t, w * 0.9); }

    // ---- eyes: a blink every few seconds, now and then a double one ----
    this.wink -= dt; if (this.wink < -0.19) this.wink = Math.random() < 0.18 ? 0.12 : 2.2 + Math.random() * 3.8; const open = this.wink > 0 ? 1 : 1 - Math.sin((-this.wink / 0.19) * Math.PI) ** 0.6 * 0.93; if (b.eyeL) b.eyeL.scale.y = b.eyeR.scale.y = open;

    // ---- head: eyes go where he is about to go, or to what he can use ----
    let yaw = clamp(spin * 0.075, -0.5, 0.5), pitch = 0; const aim = player.reach ?? world.focus;
    if (aim && onFoot && player.speed < 3) { boneAt(b.head, v); const dy = wrap(Math.atan2(aim.x - v.x, aim.z - v.z) - player.yaw); if (Math.abs(dy) < 1.7) { yaw = clamp(dy, -0.95, 0.95); pitch = clamp(-Math.atan2(aim.y - v.y - 0.15, Math.hypot(aim.x - v.x, aim.z - v.z)), -0.45, 0.4); } }
    else if (still > 0.6 && !scooter.riding && !player.seat) { const dy = wrap(view.yaw + Math.PI - player.yaw); if (Math.abs(dy) < 1.5) yaw = clamp(dy * 0.55, -0.7, 0.7); }
    this.head.yaw = damp(this.head.yaw, yaw, 7, dt); this.head.pitch = damp(this.head.pitch, pitch, 7, dt); const k = player.climb ? 0 : 1;
    turn(b.chest, q.setFromAxisAngle(UP, this.head.yaw * 0.22 * k * (this.grip > 0.1 ? 0 : 1))); b.chest.updateMatrixWorld(true); turn(b.head, q.setFromAxisAngle(UP, this.head.yaw * 0.7 * k).multiply(q2.setFromAxisAngle(r, this.head.pitch * k))); b.head.updateMatrixWorld(true);
  }
}
