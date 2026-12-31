// The six places on the island. x/z in metres, `y` is the ground height the terrain flattens to.
// `spawn` is where Quick Travel puts you (relative to the place) and `face` is where you look (radians, 0 = north).
export const locations = [
  { id: 'plaza', name: 'Spawn Plaza', blurb: 'Start here', x: 0, z: 0, y: 0, radius: 10.5, yaw: 0, spawn: [0, 5.6], face: 0 },
  { id: 'studio', name: 'Developer Studio', blurb: 'About, education, skills', x: -23, z: -19, y: 1.6, radius: 10.5, yaw: 0.62, spawn: [5.4, 8.2], face: 0.6 },
  { id: 'arcade', name: 'Project Arcade', blurb: 'Four games', x: 24, z: -19, y: 1.1, radius: 10.5, yaw: -0.7, spawn: [-7.6, 9.2], face: -0.7 },
  { id: 'lab', name: 'Prototype Laboratory', blurb: 'Systems you can play with', x: 36, z: 14, y: 0.5, radius: 12.5, yaw: -1.35, spawn: [-11.8, 0.2], face: -1.45 },
  { id: 'hall', name: 'Achievement Hall', blurb: 'Events, clubs, community', x: -35, z: 11, y: 1.0, radius: 11, yaw: 1.3, spawn: [10, -0.6], face: 1.4 },
  { id: 'tower', name: 'Contact Tower', blurb: 'Links and resume', x: 1, z: -49, y: 7.2, radius: 10.5, yaw: 0, spawn: [0, 8.8], face: 0 },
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
  { a: 'arcade', b: 'lab', via: [[35, -9], [39, 0]] },
];

// The open-air cinema (built in Blender by tools/blender/04_reel_screen.py) between the plaza and the arcade.
export const REEL_SPOT = { point: [6.13, 2.3, -17.55], r: 3.1 };
