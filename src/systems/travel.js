// Quick Travel: portal out, move, portal in. About 1.2 seconds.
import gsap from 'gsap';
import { byId } from '../data/locations.js';
import { useStore } from './store.js';
import { calm } from './settings.js';
import { player, view, fx, world } from './runtime.js';
import { emit } from './audio.js';
import { scooter } from './scooter.js';
import { reset } from '../wheel/ride.js';
import { quit } from '../climb/run.js';

export function placeAt(id) {
  reset(); quit(); player.climb = null; player.glide = false;
  scooter.follow = !scooter.riding; scooter.v = scooter.push = 0; // on foot, it waits near you wherever you arrive
  const l = byId[id], x = l.x + l.spawn[0], z = l.z + l.spawn[1];
  Object.assign(player, { x, z, y: world.ground ? world.ground.at(x, z) + 0.05 : l.y, vx: 0, vy: 0, vz: 0, yaw: l.face + Math.PI, speed: 0, grounded: true, auto: null, teleport: player.teleport + 1 });
  view.yaw = l.face; view.pitch = 0.16;
}
export function travelTo(id) {
  const s = useStore.getState();
  if (s.travelling || !byId[id]) return;
  s.set({ travelling: id, menu: null, panel: null, prompt: null }); emit('travel');
  const quick = calm();
  gsap.timeline({ onComplete: () => s.set({ travelling: null }) })
    .to(fx, { portal: 1, duration: quick ? 0.15 : 0.5, ease: 'power2.in' })
    .add(() => { placeAt(id); s.set({ location: id }); })
    .to({}, { duration: quick ? 0 : 0.12 })
    .to(fx, { portal: 0, duration: quick ? 0.2 : 0.6, ease: 'power2.out' });
}
