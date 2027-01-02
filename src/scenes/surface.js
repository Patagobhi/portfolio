// The painted materials of the world as texture arrays: one with colour and roughness, one with slopes. What each row is: tools/blender/34_world_surfaces.py and 33_tower_surfaces.py.
import { CanvasTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RedFormat, RGBAFormat, RGFormat, Texture } from 'three';
import { asset } from '../systems/asset.js';
import { pictures, roomPictures, towerPictures } from '../systems/files.js';

const picture = async (url) => { const r = await fetch(asset(url)); if (!r.ok) throw new Error(`${url}: ${r.status}`); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };

export const textures = { skin: { value: null }, lean: { value: null }, leaf: { value: null }, flower: { value: null }, roomLight: { value: null }, roomSun: { value: null }, towerSkin: { value: null }, towerLean: { value: null }, clouds: { value: null }, sea: { value: null }, banks: { value: null }, ridge: { value: null } };
/** A sheet of grey tiles, kept as a single channel: a quarter of the memory. */
const sheet = async (url, repeat) => { const t = new Texture(await picture(url)); t.format = RedFormat; t.colorSpace = NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; if (repeat) t.wrapS = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
/** A light picture: stored as written by Blender, never mipmapped, because its patches lie close together. */
const lightPicture = async (url) => { const t = new Texture(await picture(url)); t.colorSpace = NoColorSpace; t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t; };
/** Eight small grey tiles for the objects on the entry screen: rg = slope, b = brightness, a = roughness. */
export async function surfaceArray() {
  const s = await picture('/textures/surfaces-s.webp'), S = s.width / 4, L = s.height / S, c = new OffscreenCanvasOr(s.width, S), g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(S * S * 4 * L);
  for (let k = 0; k < L; k++) {
    g.drawImage(s, 0, -k * S); const d = g.getImageData(0, 0, s.width, S).data, W = s.width, base = k * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = base + (y * S + x) * 4, i = (y * W + x) * 4; out[o] = d[i]; out[o + 1] = d[i + S * 4]; out[o + 2] = d[i + S * 8]; out[o + 3] = d[i + S * 12]; }
  }
  s.close(); return array(out, S, L, RGBAFormat, true);
}
const array = (data, S, L, format, small) => { const t = new DataArrayTexture(data, S, S, L); t.format = format; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = small ? 2 : 6; t.unpackAlignment = 1; t.colorSpace = NoColorSpace; t.needsUpdate = true; return t; };
/** A sheet of painted materials (tools/pack-textures.mjs) unpacked into colour with roughness, and slopes. In small pieces, so frames get through in between. */
async function materials(url, small) {
  const s = await picture(url), T = s.width / 4, L = s.height / T, H = T / 4, c = new OffscreenCanvasOr(s.width, H), g = c.getContext('2d', { willReadFrequently: true }), skin = new Uint8Array(T * T * 4 * L), lean = new Uint8Array(T * T * 2 * L);
  for (let b = 0; b < L * 4; b++) {
    g.drawImage(s, 0, -b * H); const d = g.getImageData(0, 0, s.width, H).data, base = b * H * T;
    for (let y = 0; y < H; y++) for (let x = 0; x < T; x++) { const o = base + y * T + x, i = (y * s.width + x) * 4; skin[o * 4] = d[i]; skin[o * 4 + 1] = d[i + 1]; skin[o * 4 + 2] = d[i + 2]; lean[o * 2] = d[i + T * 4]; lean[o * 2 + 1] = d[i + T * 8]; skin[o * 4 + 3] = d[i + T * 12]; }
    await new Promise((r) => setTimeout(r));
  }
  s.close(); return [array(skin, T, L, RGBAFormat, small), array(lean, T, L, RGFormat, small)];
}
/** The light in the workshop, which arrives with the room itself. */
export async function loadRoomLight(small) { const p = roomPictures(small); [textures.roomLight.value, textures.roomSun.value] = await Promise.all([lightPicture(p['workshop-light']), lightPicture(p['workshop-sun'])]); }
/** The materials of the contact tower, which arrive with it. */
export async function loadTowerSurfaces(small) { [textures.towerSkin.value, textures.towerLean.value] = await materials(towerPictures(small).tower, small); }
let last = null;
/** Asked for on the click and again by the world: the second time they are already on their way. A changed size replaces them. */
export function loadTextures(small) {
  if (last?.small !== small) { const mine = last = { small, done: load(small).catch((e) => { if (last === mine) last = null; throw e; }) }; } return last.done;
}
async function load(small) {
  const p = pictures(small);
  const [[skin, lean], l, f, clouds, sea, banks, ridge] = await Promise.all([materials(p.world, small), picture(p.leaf), picture(p.flower), sheet(p.clouds, true), sheet(p.sea, true), sheet(p.banks), sheet(p.ridge, true)]); textures.ridge.value = ridge; textures.clouds.value = clouds; textures.sea.value = sea; textures.banks.value = banks;
  const e = Math.min(l.width, small ? 512 : 1024), cl = new OffscreenCanvasOr(e, e), gl = cl.getContext('2d'); gl.drawImage(l, 0, 0, e, e);
  const leaf = new CanvasTexture(cl); leaf.colorSpace = NoColorSpace; leaf.minFilter = LinearMipmapLinearFilter; leaf.anisotropy = 4; leaf.premultiplyAlpha = false; leaf.flipY = false;
  const flower = new Texture(f); flower.colorSpace = NoColorSpace; flower.minFilter = LinearMipmapLinearFilter; flower.anisotropy = small ? 2 : 4; flower.premultiplyAlpha = false; flower.flipY = false; flower.needsUpdate = true; textures.flower.value = flower;
  l.close(); textures.skin.value = skin; textures.lean.value = lean; textures.leaf.value = leaf; performance.mark('w:pictures'); return textures;
}
function OffscreenCanvasOr(w, h) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
