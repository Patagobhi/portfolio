// Packs models that an exporter left unpacked, or all of them.
//   node tools/pack-models.mjs [hall] [tower] ...
import { readdirSync } from 'node:fs';
import { io } from './lib/export.mjs';
import { pack } from './lib/pack.mjs';

const kb = (n) => Math.round(n / 1024), names = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('public/models').filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
for (const n of names) { const [a, b] = await pack(io, `public/models/${n}.glb`); console.log(n.padEnd(12), kb(a), '->', kb(b), 'KB'); }
