// Pictures painted in Blender (blender-projects/_export) -> small web pictures in public/textures
//   node tools/pack-textures.mjs
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
mkdirSync('public/textures', { recursive: true });
const S = 512, { data, info } = await sharp('blender-projects/_export/surfaces.png').removeAlpha().raw().toBuffer({ resolveWithObject: true }), L = info.height / S;
// Every channel becomes its own grey tile, because lossy colour pictures keep brightness sharp and smear colour: slope x | slope y | colour | roughness, one row per surface.
const grey = Buffer.alloc(S * 4 * S * L);
for (let y = 0; y < S * L; y++) for (let x = 0; x < S; x++) {
  const i = (y * S * 2 + x) * 3, j = i + S * 3, hollow = data[j + 1] / 255, o = y * S * 4 + x;
  grey[o] = data[i]; grey[o + S] = data[i + 1]; grey[o + S * 2] = Math.round(data[i + 2] * hollow); grey[o + S * 3] = data[j];
}
const put = async (img, name, q) => { await img.webp({ quality: q, effort: 6 }).toFile(`public/textures/${name}`); console.log(name, Math.round(statSync(`public/textures/${name}`).size / 1024), 'KB'); };
const base = () => sharp(grey, { raw: { width: S * 4, height: S * L, channels: 1 } });
await put(base(), 'surfaces.webp', 76); await put(base().resize(S * 2, (S / 2) * L, { kernel: 'lanczos3' }), 'surfaces-s.webp', 80);
await put(sharp('blender-projects/_export/leaf_atlas.png'), 'leaf.webp', 84);
