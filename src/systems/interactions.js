// Everything E can do. Points come from anchors stored next to the models, so moving a building moves its prompts.
import { places } from '../world/generated/index.js';
import { projects } from '../data/projects.js';
import { achievements } from '../data/achievements.js';
import { experiments } from '../data/experiments.js';
import { links } from '../data/links.js';
import { REEL_SPOT } from '../data/locations.js';
import { useStore } from './store.js';
import { player } from './runtime.js';
import { emit } from './audio.js';

export const lab = { on: false };
const A = (place, id) => places[place].anchors[id];
const add = (place, id, label, act) => { const a = A(place, id); return a ? [{ id: `${place}:${id}`, p: a.p, r: a.r ?? 2, label, act }] : []; };
const open = (type, id) => () => useStore.getState().openPanel({ type, id });

export const points = [
  ...add('plaza', 'welcome', 'Meet Simant', open('welcome')),
  ...add('studio', 'about', 'About, education and skills', open('about')),
  ...projects.flatMap((p) => add('arcade', p.id, `View ${p.title}`, open('project', p.id))),
  { id: 'reel', p: REEL_SPOT.point, r: REEL_SPOT.r, label: 'Watch the gameplay reel', act: open('reel') },
  ...achievements.flatMap((a) => add('hall', a.id, a.title, open('achievement', a.id))),
  ...links.flatMap((l) => add('tower', l.id, `Contact: ${l.label}`, open('contact', l.id))),
  ...experiments.flatMap((e) => add('lab', `${e.id === 'switch' ? 'none' : `${e.id}-info`}`, `About: ${e.title}`, open('experiment', e.id))),
  ...add('lab', 'switch', 'Pull the lever', () => { lab.on = !lab.on; emit('switch'); }),
];

let current = null;
/** Nearest reachable point; writes to the store only when it changes. */
export function scan(reach = 0) {
  let best = null, bd = 1e9;
  for (const q of points) {
    const d = Math.hypot(q.p[0] - player.x, q.p[2] - player.z);
    if (d < q.r + reach && d < bd && Math.abs(q.p[1] - player.y) < 3.2) { bd = d; best = q; }
  }
  if (best !== current) { current = best; useStore.getState().set({ prompt: best && { id: best.id, label: best.label } }); }
}
export function interact() { if (!current) return; emit('interact'); current.act(); }
