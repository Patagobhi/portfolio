// The kick scooter: where it is, whether it is being ridden, and getting on and off. Player.jsx does the driving.
import { places } from '../world/generated/index.js';
import { player, world } from './runtime.js';
import { useStore, isBlocked } from './store.js';
import { emit } from './audio.js';

export const scooter = { x: 2.2, y: 0, z: 7.2, yaw: 0.5, riding: false, follow: true, v: 0, spin: 0, steer: 0, lean: 0, pop: 1, push: 0 };
const body = { t: 'b', x: 0, z: 0, hw: 0.14, hd: 0.44, a: 0, y0: 0, y1: 0 }; world.loose.push(body);
/** The parked scooter stands in the way; the ridden one does not. */
export function settle() { Object.assign(body, { x: scooter.x, z: scooter.z, a: scooter.yaw, y0: scooter.y - 0.3, y1: scooter.y + 0.95, off: scooter.riding || scooter.follow }); }

/** Stand it up beside the player. */
export function park(x = player.x + Math.cos(player.yaw) * -0.62, z = player.z + Math.sin(player.yaw) * 0.62, yaw = player.yaw) {
  Object.assign(scooter, { x, z, yaw, y: world.ground ? world.ground.at(x, z) : 0, v: 0, steer: 0.35, lean: 0, push: 0 }); settle();
}
export function mount() {
  if (scooter.riding || player.room) return;
  Object.assign(scooter, { riding: true, follow: false, v: player.speed, pop: 0 }); player.auto = null; useStore.getState().set({ riding: true }); settle(); emit('mount');
}
export function dismount() {
  if (!scooter.riding) return;
  scooter.riding = false; park(); useStore.getState().set({ riding: false }); emit('dismount');
}
export function toggleScooter() {
  const s = useStore.getState(); if (isBlocked(s)) return;
  if (scooter.riding) dismount(); else if (player.room) s.notify('The scooter waits outside.'); else mount();
}
/** Wheels stay outside: walking in through a door leaves the scooter next to it. */
export function leaveAtDoor(id) {
  const d = places[id].anchors.door; scooter.riding = false; useStore.getState().set({ riding: false }); emit('dismount');
  if (!d) return park(); const c = Math.cos(d.yaw), s = Math.sin(d.yaw), u = d.w / 2 + 0.95, v = 1.25;
  park(d.p[0] + u * c + v * s, d.p[2] - u * s + v * c, d.yaw + 1.2);
}
