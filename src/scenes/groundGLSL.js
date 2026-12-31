import { WORLD_HALF } from '../world/terrain.js';
import { Color } from 'three';
import { pal } from '../world/palette.js';
const v = (hex) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

// Terrain and grass agree on colour because they call the same function.
export const groundGLSL = /* glsl */ `
uniform sampler2D uSurf; uniform sampler2D uLampMap;
vec2 mapUV(vec2 xz) { return (xz + ${WORLD_HALF.toFixed(1)}) / ${(WORLD_HALF * 2).toFixed(1)}; }
vec3 turf(vec2 xz, float drift, float fine) {
  vec3 c = mix(${v(pal.grassDeep)}, ${v(pal.grass)}, smoothstep(.25, .7, fine));
  c = mix(c, ${v(pal.grassAlt)}, smoothstep(.52, .86, drift) * .55);
  return mix(c, ${v('#2aa58c')}, smoothstep(.48, .16, drift) * .55);
}
vec3 lampAt(vec2 xz) { vec3 l = texture2D(uLampMap, mapUV(xz)).rgb; return l * l * 4.; }`;
