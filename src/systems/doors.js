// Working double doors. Each leaf owns one collider that turns with it, so what you see is always what you bump into.
// Leaves swing away from whoever opens them, and wait rather than push or trap the player.
import { places } from '../world/generated/index.js';
import { player } from './runtime.js';
import { distance, RADIUS } from './collision.js';
import { emit } from './audio.js';
import { later, roomReady, useRooms } from './later.js';
import { useStore } from './store.js';

const OPEN = 1.72, SPEED = 3.4, THICK = 0.07;
export const doors = Object.entries(places).flatMap(([id, p]) => {
  const a = p.anchors.door; if (!a) return [];
  const [x, y, z] = a.p, w = a.w, c = Math.cos(a.yaw), s = Math.sin(a.yaw);
  const leaf = (side) => ({ side, hx: x + (side * w * c) / 2, hz: z - (side * w * s) / 2, col: { t: 'b', x, z, hw: w / 4, hd: THICK, a: 0, y0: y - 0.3, y1: y + a.h, reach: w } });
  const d = { id, x, y, z, w, h: a.h, yaw: a.yaw, c, s, angle: 0, goal: 0, open: false, leaves: [leaf(-1), leaf(1)] }; place(d, 0); return [d];
});

/** Put both leaf colliders where the leaves are drawn for this opening angle. */
function place(d, angle) {
  for (const l of d.leaves) { const yaw = d.yaw + (l.side < 0 ? angle : Math.PI - angle); l.yaw = yaw; l.col.a = yaw; l.col.x = l.hx + (Math.cos(yaw) * d.w) / 4; l.col.z = l.hz - (Math.sin(yaw) * d.w) / 4; }
}
const touching = (d) => player.y < d.y + d.h && player.y > d.y - 1.6 && d.leaves.some((l) => distance(l.col, player.x, player.z).d < RADIUS - 0.03);

export function toggleDoor(d) {
  if (!d.open && !roomReady(d.id)) { // what is behind it is still on its way
    if (useRooms.getState()[d.id] === 'lost') later.fetch(d.id);
    if (!d.wait) useStore.getState().notify('This room is still loading. The door opens by itself when it is ready'); d.wait = true; return;
  }
  d.open = !d.open; emit(d.open ? 'doorOpen' : 'doorClose');
  if (!d.open) { d.goal = 0; return; }
  const side = (player.x - d.x) * d.s + (player.z - d.z) * d.c; // > 0: standing outside
  d.goal = Math.abs(d.angle) > 0.2 ? Math.sign(d.angle) * OPEN : side > 0 ? OPEN : -OPEN;
}
useRooms.subscribe((rooms) => { for (const d of doors) if (d.wait && (rooms[d.id] === 'ready' || rooms[d.id] === 'lost')) { d.wait = false; if (rooms[d.id] === 'lost') useStore.getState().notify('This room could not be downloaded. Try the door again'); else if (!d.open && Math.hypot(player.x - d.x, player.z - d.z) < 6) toggleDoor(d); } });
export function updateDoors(dt) {
  for (const d of doors) {
    if (d.angle === d.goal) continue;
    const left = d.goal - d.angle, was = d.angle, v = Math.max(0.25, Math.min(1, Math.abs(left) * 1.6)) * SPEED * dt; // eases into the stop
    const stuck = touching(d); d.angle = Math.abs(left) <= v ? d.goal : was + Math.sign(left) * v; place(d, d.angle);
    if (!stuck && touching(d)) { d.angle = was; place(d, was); } // someone is standing in the way: hold here, try again next frame
  }
}
