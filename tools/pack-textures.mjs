// Pictures painted in Blender (blender-projects/_export) -> small web pictures in public/textures
//   node tools/pack-textures.mjs          everything
//   node tools/pack-textures.mjs world    only the materials of the world and its buildings
//   node tools/pack-textures.mjs tower    only the materials inside the contact tower
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
mkdirSync('public/textures', { recursive: true });
const S = 512, want = process.argv[2], read = (name) => sharp(`blender-projects/_export/${name}.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const put = async (img, name, q, o = {}) => { await img.webp({ quality: q, effort: 6, ...o }).toFile(`public/textures/${name}`); console.log(name, Math.round(statSync(`public/textures/${name}`).size / 1024), 'KB'); };
if (!want || want === 'surfaces') { // the small grey tiles of the entry screen
  const { data, info } = await read('surfaces'), L = info.height / S;
  // Every channel becomes its own grey tile, because lossy colour pictures keep brightness sharp and smear colour: slope x | slope y | colour | roughness, one row per surface.
  const grey = Buffer.alloc(S * 4 * S * L);
  for (let y = 0; y < S * L; y++) for (let x = 0; x < S; x++) {
    const i = (y * S * 2 + x) * 3, j = i + S * 3, hollow = data[j + 1] / 255, o = y * S * 4 + x;
    grey[o] = data[i]; grey[o + S] = data[i + 1]; grey[o + S * 2] = Math.round(data[i + 2] * hollow); grey[o + S * 3] = data[j];
  }
  const base = () => sharp(grey, { raw: { width: S * 4, height: S * L, channels: 1 } });
  await put(base().resize(S * 2, (S / 2) * L, { kernel: 'lanczos3' }), 'surfaces-s.webp', 80);
  await put(sharp('blender-projects/_export/leaf_atlas.png'), 'leaf.webp', 84);
}
/** colour | slope x | slope y | roughness, one row per material. Where a metal is dull it is patina or rust, so how metallic it is follows from its roughness. */
async function materials(name, q) {
  const [c, m] = await Promise.all([read(`${name}_albedo`), read(`${name}_maps`)]), L = c.info.height / S, sheet = Buffer.alloc(S * 4 * S * L * 3);
  for (let y = 0; y < S * L; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 3, a = (y * S * 2 + x) * 3, o = (y * S * 4 + x) * 3; for (let k = 0; k < 3; k++) { sheet[o + k] = c.data[i + k]; sheet[o + S * 3 + k] = m.data[a]; sheet[o + S * 6 + k] = m.data[a + 1]; sheet[o + S * 9 + k] = m.data[a + S * 3]; } }
  const base = () => sharp(sheet, { raw: { width: S * 4, height: S * L, channels: 3 } });
  await Promise.all([put(base(), `${name}.webp`, q), put(base().resize(S * 2, (S / 2) * L, { kernel: 'lanczos3' }), `${name}-s.webp`, q + 2)]);
}
for (const [name, q] of [['world', 70], ['tower', 74]]) if (!want || want === name) await materials(name, q);
