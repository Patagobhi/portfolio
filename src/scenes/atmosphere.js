// One place for the light and air of the world. Overrides Three's fog chunks so every material shares the same haze:
// cool lavender away from the sun, peach toward it, thicker in the valleys.
import { Color, ShaderChunk, Vector3 } from 'three';

/** The sun as it stands in the sky: low, ahead and to the left of where he arrives. */
export const DISC = new Vector3(-0.4226, Math.tan((15.5 * Math.PI) / 180), -0.9063).normalize();
/** The light it sends: the same side, a little steeper, so that shadows stay readable. */
export const SUN = new Vector3(-0.4226, Math.tan((26 * Math.PI) / 180), -0.9063).normalize();
export const GLOW = DISC;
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

/** The whole sky: gradient, sun, and the clouds computed by tools/sky/bake.mjs (r = sunlight in the cloud, g = light from above, b = free way to the sun, a = cover). `tap` reads them at (around, up). */
export const fullSkyGLSL = (tap) => /* glsl */ `
${tap}
vec4 cloudAt(vec3 d, float drift) { float el = degrees(asin(clamp(d.y, -1., 1.))); return tapClouds(vec2(atan(d.x, -d.z) / 6.2831853 + .5 + drift, 1. - sqrt(clamp((el + .5) / 90.5, 0., 1.)))); }
vec3 sunAir(float s0) { return vec3(1., .50, .20) * (pow(s0, 5.) * .30 + pow(s0, 24.) * .34) + vec3(1., .66, .34) * (pow(s0, 180.) * .85 + pow(s0, 1400.) * 1.6); }
vec3 cloudLight(float lit, float open, float cover, float s, float warm) { // one recipe for the sky, the banks and the sea
  float s0 = max(s, 0.), w = .5 + .5 * s; vec3 sunC = mix(vec3(.94, .43, .45), vec3(1.75, .82, .34), w * w * w), shade = mix(vec3(.115, .055, .27), vec3(.40, .22, .60), open * open);
  vec3 c = shade * .80 + sunC * lit * lit * mix(mix(.30, 1.06, open * open) * (.55 + .45 * lit), 1., smoothstep(.25, .75, w)) * mix(1., .62, pow(s0, 6.)) + vec3(.55, .13, .20) * (1. - open) * .20 * (.3 + w) * warm;                                 // the haze below glows back on their undersides
  return c + sunC * pow(lit, 5.) * (pow(s0, 30.) * 2.2 + pow(s0, 5.) * .8); }                                         // thin edges before the sun catch fire
vec3 fullSky(vec3 d, float drift) {
  float s = dot(d, ${d(DISC)}), s0 = max(s, 0.), el = max(d.y, 0.); vec3 c = skyColor(d); vec4 q = cloudAt(d, drift); float a = smoothstep(.02, .96, q.a);
  float disc = smoothstep(${Math.cos((1.3 * Math.PI) / 180).toFixed(6)}, ${Math.cos((0.95 * Math.PI) / 180).toFixed(6)}, s);
  c += sunAir(s0); c = mix(c, vec3(9., 6.0, 3.0), disc);
  vec3 cl = cloudLight(q.r, q.g, a, s, 1.); cl = mix(cl, skyColor(normalize(vec3(d.x, .03, d.z))) + vec3(1., .5, .2) * pow(s0, 7.) * .25, exp(-el * 15.) * .78);      // far clouds sink into the haze
  c = mix(c, cl, a);
  float free = smoothstep(.38, .98, q.b), beam = (pow(s0, 3.) * .20 + pow(s0, 14.) * .34) * exp(-el * .9); c *= mix(1., .80 + .20 * free, clamp(beam * 3., 0., 1.)); c += vec3(1., .52, .24) * beam * (free - .30) * 1.15;      // beams through the gaps, shadow behind the clouds
  return max(c, 0.);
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
  uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; // fogColor carries the wind: where the cloud shadows are (rg) and how dark they fall (b - 1)
  varying vec3 vFogW;
  float shN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(0., 1., 57., 58.) + dot(i, vec2(1., 57.))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  float cloudShade(vec3 w) { if (fogColor.b <= 1.) return 1.; vec2 p = (w.xz + w.y * vec2(${(-SUN.x / SUN.y).toFixed(3)}, ${(-SUN.z / SUN.y).toFixed(3)})) * .021 + fogColor.rg; float n = shN(p) * .68 + shN(p * 2.3 + 7.) * .32; return 1. - smoothstep(.54, .78, n) * (fogColor.b - 1.); }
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

// The sun, and only the sun, is dimmed where a cloud passes over.
const sunShadow = 'vDirectionalShadowCoord[ i ] ) : 1.0;'; if (ShaderChunk.lights_fragment_begin.split(sunShadow).length !== 2) throw new Error('three changed its light loop');
ShaderChunk.lights_fragment_begin = ShaderChunk.lights_fragment_begin.replace(sunShadow, `${sunShadow}
		#ifdef USE_FOG
		directLight.color *= cloudShade( vFogW );
		#endif`);
