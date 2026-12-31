// Which building is the player standing in? Footprints come from the `room` anchor stored with each model.
import { places } from '../world/generated/index.js';

const rooms = Object.entries(places).flatMap(([id, p]) => { const a = p.anchors.room; return a ? [{ id, x: a.p[0], y: a.p[1], z: a.p[2], c: Math.cos(a.yaw), s: Math.sin(a.yaw), hw: a.hw, hd: a.hd, h: a.h, round: a.round }] : []; });
export function roomAt(x, z, y) {
  for (const r of rooms) {
    const dx = x - r.x, dz = z - r.z, u = dx * r.c - dz * r.s, v = dx * r.s + dz * r.c;
    if (y < r.y - 1 || y > r.y + r.h) continue;
    if (r.round ? Math.hypot(u, v) < r.hw : Math.abs(u) < r.hw && Math.abs(v) < r.hd) return r.id;
  }
  return null;
}
