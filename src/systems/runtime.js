// Per-frame mutable state. Plain objects, no React: these change 60 times a second.
export const player = { x: 0, y: 0, z: 5.6, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true, speed: 0, ride: null, land: 0, auto: null, room: null, teleport: 0, climb: null, seat: null, reach: null, fell: 0, glide: false };
export const view = { yaw: 0, pitch: 0.2, dist: 5 };
export const input = { x: 0, y: 0, jump: false, run: false, look: [0, 0] };
export const fx = { portal: 0, intro: 0, landed: -1 };
export const world = { ground: null, colliders: [], movers: [], loose: [] }; // loose: single things that can be put down anywhere, like the parked scooter
