// The stones of the climb, for tools/blender/50_places.py -> blender-projects/_export/climb.json
import { writeFileSync } from 'node:fs';
import { steps } from '../../src/data/climb.js';
writeFileSync('blender-projects/_export/climb.json', JSON.stringify(steps.filter((s) => s.kind === 'stone').map(({ x, y, z, w, d, ry }) => ({ x, y, z, w, d, ry: ry ?? 0 }))));
