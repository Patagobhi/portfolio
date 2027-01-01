// The island's rim, for 41_islands.py: radius and ground height every half degree.
import { writeFileSync } from 'node:fs'; import { coast, groundHeight } from '../../src/world/terrain.js';
const rim = Array.from({ length: 720 }, (_, i) => { const a = (i / 720) * Math.PI * 2, r = coast(a); return [r, groundHeight(Math.cos(a) * r, Math.sin(a) * r)].map((v) => +v.toFixed(3)); });
writeFileSync('blender-projects/_export/coast.json', JSON.stringify(rim)); console.log('coast', rim.length);
