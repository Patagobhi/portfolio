// Tap to walk, for touch screens. A tap near an exhibit walks up to it; anywhere else walks to that spot.
import { Vector3 } from 'three';
import { player, view, world } from './runtime.js';
import { points } from './interactions.js';

const v = new Vector3(), dir = new Vector3(), REACH = 45, FINGER = 56;

export function tapMove(px, py, rect) {
  const cam = view.camera; if (!cam || !world.ground) return;
  const nx = ((px - rect.left) / rect.width) * 2 - 1, ny = 1 - ((py - rect.top) / rect.height) * 2;
  let best = null, bd = FINGER;
  for (const p of points) {
    if (p.off || (p.room && p.room !== player.room)) continue;
    if (Math.hypot(p.p[0] - player.x, p.p[2] - player.z) > REACH) continue;
    v.set(p.p[0], p.p[1] + 0.9, p.p[2]).project(cam); if (v.z > 1) continue;
    const d = Math.hypot(((v.x - nx) * rect.width) / 2, ((v.y - ny) * rect.height) / 2);
    if (d < bd) { bd = d; best = p; }
  }
  if (best) { player.auto = { x: best.p[0], z: best.p[2], speed: 6, near: Math.min(best.r * 0.55, 1.2) }; return; }
  const o = cam.position; dir.set(nx, ny, 0.5).unproject(cam).sub(o).normalize();
  for (let t = 1; t < REACH; t += 0.2) {
    const x = o.x + dir.x * t, z = o.z + dir.z * t;
    if (o.y + dir.y * t <= world.ground.at(x, z)) { player.auto = { x, z, speed: 6, near: 0.25 }; return; }
  }
}
