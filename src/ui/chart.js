// One set of map colours and one outline of the island, shared by the minimap (canvas) and the travel map (SVG).
import { coast, pathLines } from '../world/terrain.js';
import { places } from '../world/generated/index.js';
import { locations, REEL_SPOT } from '../data/locations.js';

export const MAP = { sea: '#3f63ee', shoal: '#7fa6ff', sand: '#ffe3a3', land: '#7fd6a0', meadow: '#9be3b4', edge: '#1d5a52', path: '#fffaf0', wall: '#ffffff', water: '#4cc9f0', ink: '#151a3f', you: '#d81e5b' };
export const shoreAt = (i, n, grow = 0) => { const a = (i / n) * Math.PI * 2, r = coast(a) + grow; return [Math.cos(a) * r, Math.sin(a) * r]; };
export const roads = pathLines.map((l) => l.pts);
export const pins = [...locations, { ...REEL_SPOT, id: 'reel', icon: 'reel' }];
/** The clearing round each place, in metres. */
export const yard = (id) => ({ plaza: 5.8, lab: 9.4, wheel: 8.4 })[id] ?? 5.6;
/** The footprint of every building, as points on the ground, with the side its door is on. */
export const houses = locations.filter((l) => places[l.id].anchors.room).map((l) => {
  const { room, door } = places[l.id].anchors, c = Math.cos(room.yaw), s = Math.sin(room.yaw), at = (x, z) => [room.p[0] + x * c + z * s, room.p[2] - x * s + z * c], w = (door.w ?? 2) / 2;
  const plan = room.round ? Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2, r = room.hw / Math.cos(Math.PI / 8); return at(Math.sin(a) * r, Math.cos(a) * r); }) : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => at(x * room.hw, z * room.hd));
  return { id: l.id, color: l.color, plan, door: [at(-w, room.hd), at(w, room.hd)] };
});
export const line = (pts, close) => `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${close ? 'Z' : ''}`;
