// The tiling materials (stone, wood, bark, slate, cloth, paint, metal, earth) as one texture array: rg = slope, b = colour, a = roughness.
import { CanvasTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, Texture } from 'three';
import { asset } from '../systems/asset.js';

const LAYERS = 8;
const picture = async (url) => { const r = await fetch(asset(url)); if (!r.ok) throw new Error(`${url}: ${r.status}`); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };

export const textures = { surfaces: { value: null }, leaf: { value: null }, flower: { value: null }, roomLight: { value: null }, roomSun: { value: null } };
/** A light picture: stored as written by Blender, never mipmapped, because its patches lie close together. */
const lightPicture = async (url) => { const t = new Texture(await picture(url)); t.colorSpace = NoColorSpace; t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t; };
export async function loadTextures(small) {
  const tag = small ? '-s' : '';
  const [s, l, a, b, f] = await Promise.all([picture(small ? '/textures/surfaces-s.webp' : '/textures/surfaces.webp'), picture('/textures/leaf.webp'), lightPicture(`/textures/workshop-light${tag}.webp`), lightPicture(`/textures/workshop-sun${tag}.webp`), picture(`/textures/flower${tag}.webp`)]); textures.roomLight.value = a; textures.roomSun.value = b;
  const S = s.width / 4, c = new OffscreenCanvasOr(s.width, S), g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(S * S * 4 * LAYERS);
  for (let k = 0; k < LAYERS; k++) {
    g.drawImage(s, 0, -k * S); const d = g.getImageData(0, 0, s.width, S).data, W = s.width, base = k * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = base + (y * S + x) * 4, i = (y * W + x) * 4; out[o] = d[i]; out[o + 1] = d[i + S * 4]; out[o + 2] = d[i + S * 8]; out[o + 3] = d[i + S * 12]; }
  }
  const t = new DataArrayTexture(out, S, S, LAYERS); t.format = RGBAFormat; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = small ? 2 : 6; t.colorSpace = NoColorSpace; t.needsUpdate = true;
  const e = Math.min(l.width, small ? 512 : 1024), cl = new OffscreenCanvasOr(e, e), gl = cl.getContext('2d'); gl.drawImage(l, 0, 0, e, e);
  const leaf = new CanvasTexture(cl); leaf.colorSpace = NoColorSpace; leaf.minFilter = LinearMipmapLinearFilter; leaf.anisotropy = 4; leaf.premultiplyAlpha = false; leaf.flipY = false;
  const flower = new Texture(f); flower.colorSpace = NoColorSpace; flower.minFilter = LinearMipmapLinearFilter; flower.anisotropy = small ? 2 : 4; flower.premultiplyAlpha = false; flower.flipY = false; flower.needsUpdate = true; textures.flower.value = flower;
  s.close(); l.close(); textures.surfaces.value = t; textures.leaf.value = leaf; return textures;
}
function OffscreenCanvasOr(w, h) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
