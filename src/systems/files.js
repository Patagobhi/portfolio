import { LATER } from './later.js';

// The models of the world, in the order they matter. The rooms in later.js follow once the world is open.
export const FILES = ['character', 'plaza', 'flora', 'flowers', 'mountains', 'islands', 'studio', 'panes', 'arcade', 'machines', 'lab', 'hall', 'tower', 'climb', 'wheel', 'reel', 'scooter'];
/** The pictures of the world. Small screens and slow machines get the `-s` ones. */
const sized = (list) => Object.fromEntries(Object.entries(list).map(([k, v]) => [k, `/textures/${k}${v}.webp`]));
export const pictures = (small) => { const s = small ? '-s' : ''; return sized({ surfaces: s, leaf: '', flower: s, clouds: s, sea: '', banks: '', ridge: s }); };
/** The light in the workshop: it comes with the room. */
export const roomPictures = (small) => { const s = small ? '-s' : ''; return sized({ 'workshop-light': s, 'workshop-sun': s }); };
/** What the inside of the contact tower is made of: it comes with the room too. */
export const towerPictures = (small) => sized({ tower: small ? '-s' : '' });
/** Everything, for fetching ahead: what the world waits for first, the late rooms last. */
export const ahead = (small) => [...FILES.map((n) => `/models/${n}.glb`), ...Object.values(pictures(small)), ...Object.values(LATER).map((n) => `/models/${n}.glb`), ...Object.values(roomPictures(small)), ...Object.values(towerPictures(small))];
