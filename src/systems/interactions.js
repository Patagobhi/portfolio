// Everything E can do. Points come from anchors stored next to the models, so moving a building moves its prompts.
import { places } from '../world/generated/index.js';
import { profile } from '../data/profile.js';
import { projects } from '../data/projects.js';
import { achievements } from '../data/achievements.js';
import { links } from '../data/links.js';
import { REEL_SPOT } from '../data/locations.js';
import { useStore } from './store.js';
import { player, world } from './runtime.js';
import { doors, toggleDoor } from './doors.js';
import { scooter, mount } from './scooter.js';
import { emit } from './audio.js';
import { steps } from '../data/climb.js';
import { run, windDown } from '../climb/run.js';
import { call, getOff, ride as wheel } from '../wheel/ride.js';

const add = (place, id, label, act) => { const p = places[place], a = p.anchors[id]; return a ? [{ id: `${place}:${id}`, p: a.p, r: a.r ?? 2, label, act, room: p.anchors.room && !a.outside ? place : null }] : []; };
const open = (type, id) => () => useStore.getState().openPanel({ type, id });

let lastOpen = 0;
/** Straight to the real page: no stop on the way. Runs inside the key press or tap, so browsers allow the new tab. */
export function openLink(l) {
  const { notify } = useStore.getState(), now = performance.now(); if (now - lastOpen < 900) return; lastOpen = now;
  if (!l.url) return notify(`${l.label}: coming soon`);
  if (l.url.startsWith('mailto:')) { window.location.href = l.url; return notify(`Writing to ${l.url.slice(7)}`); }
  const tab = window.open(l.url, '_blank'); if (tab) { tab.opener = null; notify(`${l.label} opened in a new tab`); } else notify(`Your browser blocked the new tab.`, l.url);
}

export const points = [
  ...add('plaza', 'about', 'About me', open('about')),
  ...add('studio', 'skills', 'See all my skills', open('skills')),
  ...profile.skills.flatMap((g) => add('studio', g.id, g.title, open('skills', g.id))),
  ...projects.flatMap((p) => add('arcade', p.id, p.title, open('project', p.id))),
  { id: 'reel', p: REEL_SPOT.point, r: REEL_SPOT.r, label: 'Watch the gameplay reel', act: open('reel') },
  ...achievements.flatMap((a) => add('hall', a.id, a.title, open('achievement', a.id))),
  ...links.flatMap((l) => add('tower', l.id, l.url ? `Open ${l.label}` : `${l.label}: coming soon`, () => openLink(l))),
  ...add('climb', 'start', 'About the Sky Climb', open('climb')),
  ...steps.filter((q) => q.check).flatMap((q) => add('climb', `flag${q.i}`, 'Ride the wind down', windDown)).map((q) => ({ ...q, r: 1.5, high: 2.9, quiet: true })),
  ...add('climb', 'goal', 'Ride the wind down', windDown).map((q) => ({ ...q, r: 3.4, high: 2.6, quiet: true, get off() { return run.on; } })),
  { ...add('wheel', 'board', '', call)[0], label: () => (wheel.mode === 'call' ? 'Your cabin is coming' : 'Take a seat on the wheel') },
  ...doors.map((d) => ({ id: `door:${d.id}`, p: [d.x, d.y + 1, d.z], r: 2.1, label: () => (d.open ? 'Close the door' : d.wait ? 'Opening in a moment' : 'Open the door'), act: () => toggleDoor(d), room: null, door: true })),
  { id: 'scooter', p: [0, 0, 0], r: 1.35, label: 'Ride the scooter', act: mount, quiet: true, room: null, get off() { return scooter.riding || !!player.room; } },
];
const ride = points[points.length - 1];

let current = null, shown = '';
/** Nearest reachable point; writes to the store only when what it says changes. */
export function scan(reach = 0) {
  ride.p[0] = scooter.x; ride.p[1] = scooter.y; ride.p[2] = scooter.z;
  let best = null, bd = 1e9;
  for (const q of points) {
    if (q.off || (q.room && q.room !== player.room)) continue; // no reading exhibits through walls
    const d = Math.hypot(q.p[0] - player.x, q.p[2] - player.z);
    const rank = q === ride ? d + 2 : d; // anything else in reach comes before the scooter (R always works)
    if (d < q.r + reach && rank < bd && Math.abs(q.p[1] - player.y) < (q.high ?? 3.2)) { bd = rank; best = q; }
  }
  world.focus = best && best !== ride ? { x: best.p[0], y: best.p[1] + (best.door ? 0.1 : 0.2), z: best.p[2] } : null;
  const label = best ? (typeof best.label === 'function' ? best.label() : best.label) : '';
  if (best !== current || label !== shown || (best && !useStore.getState().prompt)) { current = best; shown = label; useStore.getState().set({ prompt: best && { id: best.id, label } }); }
}
export function interact() { if (player.seat) return getOff(); if (!current) return; if (current !== ride && player.grounded) player.reach = { x: current.p[0], y: current.p[1] + (current.door ? 0.05 : 0.15), z: current.p[2], t: 0, fresh: true }; if (!current.door) emit('interact'); current.act(); }
