import { projects } from './projects.js';
import { achievements } from './achievements.js';

// The places on the island. `name` is what the sign says, `place` is what the map calls it.
// x/z in metres, `y` is the ground height the terrain flattens to.
// `spawn` is where the map puts you (relative to the place) and `face` is where you look (radians, 0 = north).
// `foot` is the half-width and half-depth of a building (then an offset): keeps grass out of the rooms.
// `icon` is a key in components/glyphs.js and `color` is used by the map, the minimap and the panels.
export const locations = [
  { id: 'plaza', place: 'Spawn Plaza', name: 'About Me', blurb: 'About me, by the fountain', icon: 'about', color: '#ffb04d', x: 0, z: 0, y: 0, radius: 10.5, yaw: 0, spawn: [0, 7], face: 0 },
  { id: 'studio', place: 'Developer Studio', name: 'Skills', blurb: 'What I build with', icon: 'skills', color: '#35d0bd', x: -23, z: -19, y: 1.6, radius: 10.5, yaw: 0.62, foot: [5.9, 5.2], spawn: [5.2, 7.4], face: 0.62 },
  { id: 'arcade', place: 'Project Arcade', name: 'Projects', blurb: 'My games, one cabinet each', icon: 'projects', color: '#ff6ec0', x: 24, z: -19, y: 1.1, radius: 10.5, yaw: -0.7, foot: [7.5, 5.6], spawn: [-6.3, 7.5], face: -0.7 },
  { id: 'lab', place: 'Prototype Laboratory', name: 'Sky Climb', blurb: 'A parkour tower built from my movement code', icon: 'systems', color: '#6fb7ff', x: 36, z: 14, y: 0.5, radius: 12.5, yaw: -1.35, spawn: [-11.8, 0.2], face: -1.45 },
  { id: 'hall', place: 'Achievement Hall', name: 'Achievements', blurb: 'Clubs, events and jams', icon: 'achievements', color: '#ffd25e', x: -35, z: 11, y: 1.0, radius: 11, yaw: 1.3, foot: [7.7, 6.2], spawn: [9.9, 2.75], face: 1.3 },
  { id: 'tower', place: 'Contact Tower', name: 'Contact', blurb: 'The signal tower', icon: 'contact', color: '#ff8a5c', x: 1, z: -49, y: 7.2, radius: 10.5, yaw: 0, foot: [6.2, 6.2, -1.8], spawn: [0, 8.6], face: 0 },
  { id: 'wheel', place: 'Sunset Wheel', name: 'Ferris Wheel', blurb: 'Take a seat and see the whole island', icon: 'wheel', color: '#ffc46b', x: -5, z: 40, y: 0.7, radius: 9.6, yaw: 3.05, spawn: [0.9, -10.4], face: 3.05 },
];
export const byId = Object.fromEntries(locations.map((l) => [l.id, l]));

// Winding stone paths: [from, to, ...bend points]. Height is interpolated between the two ends.
export const paths = [
  { a: 'plaza', b: 'studio', via: [[-8, -9], [-14, -10]] },
  { a: 'plaza', b: 'arcade', via: [[8, -8.5], [15, -10]] },
  { a: 'plaza', b: 'lab', via: [[11, 4], [21, 11]] },
  { a: 'plaza', b: 'hall', via: [[-11, 3], [-21, 9]] },
  { a: 'plaza', b: 'tower', via: [[2.5, -13], [-2, -24], [2, -34]] },
  { a: 'studio', b: 'hall', via: [[-31, -8], [-37, -2]] },
  { a: 'plaza', b: 'wheel', via: [[2.5, 13], [-4, 22]] },
  { a: 'arcade', b: 'lab', via: [[35, -9], [39, 0]] },
];

// The open-air cinema (built in Blender by tools/blender/04_reel_screen.py) between the plaza and the arcade.
export const REEL_SPOT = { point: [6.13, 2.3, -17.55], r: 3.1, x: 7, z: -20, name: 'Gameplay Reel', color: '#b79bff' };

// Every portfolio section and the panel that shows it, for the menu and for browsers without 3D.
const opens = { plaza: { type: 'about' }, studio: { type: 'skills' }, arcade: { type: 'project', id: projects[0].id }, hall: { type: 'achievement', id: achievements[0].id }, tower: { type: 'contact' } };
export const sections = [...locations.filter((l) => opens[l.id]).map((l) => ({ ...l, panel: opens[l.id] })), { ...REEL_SPOT, id: 'reel', icon: 'reel', panel: { type: 'reel' } }];
