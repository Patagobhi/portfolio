import { settings } from './settings.js';

// Pick a tier once from what the device tells us; the frame governor in WorldCanvas trims resolution after that.
const tiers = {
  high: { name: 'high', dpr: 1.5, grass: 46000, patch: 58, shadow: 2048, post: true, msaa: 4, treeLod: 30, pbr: true, ao: true, lens: true, particles: 260, clouds: 26, view: 1.2 },
  medium: { name: 'medium', dpr: 1.15, grass: 24000, patch: 46, shadow: 1024, post: true, msaa: 0, fxaa: true, treeLod: 20, pbr: true, ao: false, lens: true, particles: 150, clouds: 18, view: 1 },
  low: { name: 'low', dpr: 1, grass: 8000, patch: 32, shadow: 512, post: false, msaa: 0, treeLod: 11, pbr: false, ao: false, lens: false, particles: 60, clouds: 10, view: 0.7 },
};

export function detectQuality() {
  if (import.meta.env.DEV && !picked) { picked = { ...choose() }; for (const [k, v] of new URLSearchParams(location.search)) if (k in picked && k !== 'name') picked[k] = v === 'true' ? true : v === 'false' ? false : +v; } // look-dev: any value from the address bar
  if (picked) return picked; return (picked = choose());
}
let picked = null;
/** Called when the setting changes, so the next world is built with the new choice. */
export const repick = () => { picked = null; };
function choose() {
  const forced = new URLSearchParams(location.search).get('quality'), chosen = settings().quality;
  if (tiers[forced] ?? tiers[chosen]) return tiers[forced] ?? tiers[chosen];
  const fit = settings().fit; if (tiers[fit]) return tiers[fit]; // measured on an earlier visit
  const touch = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 4;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* no WebGL: the canvas shows its own message */ }
  if (/swiftshader|llvmpipe|basic render/i.test(gpu) || mem <= 2) return { ...tiers.low, shadow: 0 };
  if (touch) return cores >= 8 && mem >= 6 ? { ...tiers.medium, grass: 14000, patch: 38, msaa: 0, lens: false, dpr: 1.25 } : tiers.low;
  if (/intel|iris|uhd|mali|adreno|vega (3|6|8)|radeon\(tm\) graphics/i.test(gpu) || cores <= 4 || mem <= 4) return tiers.medium;
  return tiers.high;
}
