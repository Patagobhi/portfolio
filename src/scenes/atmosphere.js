// One place for the light and air of the world. Overrides Three's fog chunks so every material shares the same haze:
// cool lavender away from the sun, peach toward it, thicker in the valleys.
import { Color, ShaderChunk, Vector3 } from 'three';

export const SUN = new Vector3(-0.8, 0.5, 0.42).normalize();        // where the key light comes from
export const GLOW = new Vector3(-0.42, 0.06, -0.9).normalize();     // where the sky burns brightest
const v = (hex) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const d = (V) => `vec3(${V.x.toFixed(4)}, ${V.y.toFixed(4)}, ${V.z.toFixed(4)})`;
export const sunGLSL = d(SUN);

export const skyGLSL = /* glsl */ `
vec3 skyColor(vec3 dir) {
  float h = dir.y, glow = pow(max(dot(normalize(vec3(dir.x, 0., dir.z) + 1e-5), normalize(vec3(${GLOW.x.toFixed(3)}, 0., ${GLOW.z.toFixed(3)}))), 0.), 2.);
  vec3 low = mix(${v('#b887c9')}, ${v('#ffb27a')}, .25 + .75 * glow);
  vec3 band = mix(${v('#8a5cc2')}, ${v('#f0708f')}, .2 + .8 * glow);
  vec3 mid = mix(${v('#4a3ba6')}, ${v('#7d3f9f')}, glow);
  vec3 c = mix(low, band, smoothstep(.0, .17, h));
  c = mix(c, mid, smoothstep(.10, .38, h));
  c = mix(c, ${v('#2a2580')}, smoothstep(.30, .62, h));
  c = mix(c, ${v('#141450')}, smoothstep(.55, 1., h));
  return c;
}`;

ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vFogW;
#endif`;
ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vec4 fogW = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    fogW = instanceMatrix * fogW;
  #endif
  vFogW = (modelMatrix * fogW).xyz;
#endif`;
ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
  varying vec3 vFogW;
  vec3 airColor(vec3 dir) {
    float s = pow(max(dot(dir, ${d(GLOW)}), 0.), 2.5);
    vec3 c = mix(${v('#7b6cc4')}, ${v('#ff9f7d')}, s);
    return mix(c, ${v('#c78fc4')}, .35 * smoothstep(.0, .3, dir.y));
  }
#endif`;
ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  vec3 fogRay = vFogW - cameraPosition; float fogDist = length(fogRay); vec3 fogDir = fogRay / fogDist;
  float fogAmt = 1. - exp(-pow(max(fogDist - fogNear, 0.) / fogFar, 1.25));
  fogAmt = max(fogAmt, smoothstep(-4., -34., vFogW.y) * .8);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(fogDir), clamp(fogAmt, 0., .94));
#endif`;
