// What the objects on the entry screen are made of. The same tiling surfaces as in the world (surface.js) under ordinary lights, plus glass, crystal and water.
// Vertex colour: rgb = sqrt(albedo), a = shade. _light.a = material number. uv: metres, packed into 0..1. Modelled by tools/blender/60_entry.py.
import { BackSide, DoubleSide, FrontSide, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace, SRGBColorSpace, TextureLoader } from 'three';
import { asset } from '../systems/asset.js';
import { surfaceArray } from './surface.js';

const time = { value: 0 }, tiles = { value: null }; let sheet = null, asked = null;
export const flow = (t) => { time.value = t; };
/** Both pictures, once. The small surface sheet is enough here: nothing on this screen is larger than a hand. */
export const loadTreasure = () => (asked ??= Promise.all([surfaceArray(true).then((t) => { t.anisotropy = 4; tiles.value = t; }), new TextureLoader().loadAsync(asset('/textures/prints.webp')).then((t) => { t.colorSpace = SRGBColorSpace; t.flipY = false; t.anisotropy = 4; sheet = t; })]));
export const dropTreasure = () => { tiles.value?.dispose(); sheet?.dispose(); tiles.value = sheet = asked = null; };

const HEAD_V = 'attribute vec4 _light; varying float vId; varying vec2 vUvM;\n', BODY_V = '\nvId = _light.a; vUvM = vec2(uv.x, 1. - uv.y) * 64. - 16.;';
const SURFACE = `uniform mediump sampler2DArray uTiles; varying float vId; varying vec2 vUvM;
  void surface(float id, vec2 uv, out vec4 s, out float relief, out float metal) {
    float k = floor(id * 16. + .5); metal = 0.;
    if (k < 2.) { s = texture(uTiles, vec3(uv * .5, 0.)); relief = 1.; }
    else if (k < 4.5) { s = texture(uTiles, vec3(uv * vec2(.9, 1.8), 1.)); relief = 1.; }
    else if (k < 6.5) { s = texture(uTiles, vec3(uv, 2.)); relief = 1.; }
    else if (k < 9.5) { s = texture(uTiles, vec3(uv * 1.4, 3.)); relief = .9; }
    else if (k < 11.) { s = texture(uTiles, vec3(uv * 5., 4.)); relief = .8; }
    else if (k < 13.) { s = vec4(.5, .5, .5, .8); relief = 0.; }
    else if (k < 14.5) { s = texture(uTiles, vec3(uv * 2., 6.)); relief = .9; metal = .88; }
    else if (k < 15.5) { s = vec4(.5, .5, .5, .16); relief = 0.; }
    else { s = texture(uTiles, vec3(uv * 1.5, 5.)); s.a = mix(s.a, .46, .6); relief = .35; }
  }\n`;
const LEAN = `if (relief > 0.) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 u0 = dFdx(vUvM), u1 = dFdy(vUvM); vec3 N0 = normal, c1 = cross(q1, N0), c0 = cross(N0, q0), T = c1 * u0.x + c0 * u1.x, B_ = c1 * u0.y + c0 * u1.y;
  float dt = max(dot(T, T), dot(B_, B_)), sc = dt == 0. ? 0. : inversesqrt(dt); vec2 sl = (srf.rg - .5) * 2. * relief; normal = normalize(N0 * sqrt(max(.04, 1. - dot(sl, sl))) + (T * sl.x + B_ * sl.y) * sc * faceDirection); }`;
// What shines through a clear body must not fade with it: the highlight itself is opaque.
const CLEAR = `float shine = max(reflectedLight.directSpecular.g + reflectedLight.indirectSpecular.g, 0.); diffuseColor.a = clamp(diffuseColor.a + shine * .9, 0., 1.);\n#include <opaque_fragment>`;
const patch = (m, key, fn, vertex) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTiles: tiles, uTime: time }); s.vertexShader = HEAD_V + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${BODY_V}${vertex ?? ''}`); s.fragmentShader = fn(s.fragmentShader); }; m.customProgramCacheKey = () => key; m.userData.lit = true; return m; };
const colour = (f, more = '') => f.replace('#include <color_fragment>', `float shade = vColor.a; diffuseColor.rgb = vColor.rgb * vColor.rgb; ${more}`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;');

/** The materials for one part of an object. Crystal and glass are drawn twice, far side first, so you look into them. */
export function treasureMaterials(part) {
  const V = { vertexColors: true };
  if (part === 'glow') return [new MeshBasicMaterial({ color: '#ffe0a0' })];
  if (part === 'print') { const m = new MeshStandardMaterial({ map: sheet, roughness: 0.3, envMapIntensity: 0.7 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2(uv.x, 1. - uv.y) * 64. - 16.;'); }; m.customProgramCacheKey = () => 'print'; return [m]; }
  if (part === 'gem') {
    const inside = patch(new MeshStandardMaterial({ ...V, side: BackSide, roughness: 0.12, envMapIntensity: 1.1 }), 'gem-in', (f) => colour(f, 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .98, .96), .20) * vec3(1.02, 1.20, 1.10);'));
    const outside = patch(new MeshPhysicalMaterial({ ...V, side: FrontSide, roughness: 0.07, ior: 1.7, envMapIntensity: 1.25, transparent: true }), 'gem-out', (f) => colour(f, 'float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.90, 1.06, .98), vec3(.78, 1., .98), rim * .45); diffuseColor.a = .50 + .35 * rim;').replace('#include <opaque_fragment>', CLEAR));
    return [inside, outside];
  }
  if (part === 'glass') {
    const shell = (side, k) => patch(new MeshPhysicalMaterial({ ...V, side, roughness: 0.03, envMapIntensity: 1.5, transparent: true, depthWrite: false }), `glass${k}`, (f) => colour(f, `float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.4); diffuseColor.rgb = mix(vec3(.90, .98, 1.), vec3(.44, .66, .76), rim); diffuseColor.a = ${k} + .62 * rim;`).replace('#include <opaque_fragment>', CLEAR));
    return [shell(BackSide, '.03'), shell(FrontSide, '.05')];
  }
  if (part === 'brew') return [patch(new MeshPhysicalMaterial({ ...V, roughness: 0.12, envMapIntensity: 0.9 }), 'brew', (f) => 'uniform float uTime;\n' + colour(f, 'float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, 1., .98), rim * .55);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * .30;'))];
  if (part === 'water') return [patch(new MeshPhysicalMaterial({ ...V, side: DoubleSide, roughness: 0.06, envMapIntensity: 1, transparent: true, depthWrite: false }), 'water', (f) => `uniform float uTime; varying vec2 vUvM; float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), w = fract(p); w = w*w*(3.-2.*w); return mix(mix(h2(i), h2(i+vec2(1,0)), w.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), w.x), w.y); }\n` + colour(f, 'float run = n2(vec2(vUvM.x * 26., vUvM.y * 3.2 - uTime * 2.4)) * .6 + n2(vec2(vUvM.x * 60., vUvM.y * 6. - uTime * 3.6)) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), smoothstep(.52, .86, run) * .75); diffuseColor.a = (.66 + .34 * smoothstep(.45, .8, run)) * smoothstep(0., .5, 6.9 + .5 * n2(vec2(vUvM.x * 30., 2.)) - vUvM.y);').replace('#include <opaque_fragment>', CLEAR))];
  return [patch(new MeshStandardMaterial({ ...V, roughness: 1, metalness: 0 }), 'surface', (f) => SURFACE + colour(f, 'vec4 srf; float relief, metal; surface(vId, vUvM, srf, relief, metal); diffuseColor.rgb *= mix(1., srf.b * 2., relief > 0. ? .85 : 0.);')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(srf.a, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;').replace('#include <normal_fragment_maps>', LEAN)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= shade; reflectedLight.directDiffuse *= mix(.45, 1., shade); reflectedLight.indirectSpecular *= mix(shade * shade, 1., .12); reflectedLight.directSpecular *= shade;'))];
}
