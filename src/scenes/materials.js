import { AdditiveBlending, Color, DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat, Vector4 } from 'three';
import { GLOW, sunGLSL } from './atmosphere.js';
import { textures } from './surface.js';
import { noise3 } from '../world/math.js';

/** Uniforms shared by every material, so one write per frame drives the whole world. */
export const shared = {
  uTime: { value: 0 },
  uLamp: { value: 1 },
  uDetail: { value: null },
  uRoom: { value: [1, 0.72, 0.46, 0] }, // soft light inside a building, colour and strength; outside it is 0
  uPlayer: { value: [0, 0, 0] },
  uFocus: { value: 0 }, // distance from camera to character; foliage inside it dissolves so he is never hidden
};

/** 256px tiling texture: R wood grain, G stone mottling, B brush strokes. Generated once, ~15 ms. */
export function makeDetail() {
  const S = 256, data = new Uint8Array(S * S * 4);
  const tile = (x, y, f, z) => { // blend four shifted copies so the edges meet
    const u = x / S, v = y / S, n = (a, b) => noise3(a * f, b * f, z), s = (t) => t * t * (3 - 2 * t), U = s(u), V = s(v);
    return (n(u, v) * (1 - U) + n(u - 1, v) * U) * (1 - V) + (n(u, v - 1) * (1 - U) + n(u - 1, v - 1) * U) * V;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, warp = tile(x, y, 4, 1);
    const grain = Math.sin((y / S) * Math.PI * 2 * 13 + warp * 5) * 0.5 + tile(x, y, 46, 9) * 0.5;
    const mott = tile(x, y, 7, 3) * 0.6 + tile(x, y, 19, 5) * 0.4 + tile(x, y, 44, 6) * 0.25;
    const brush = tile(x * 0.999, y, 11, 21) * 0.5 + Math.sin((x / S) * Math.PI * 2 * 9 + warp * 6) * 0.28;
    data[i] = 128 + grain * 105; data[i + 1] = 128 + mott * 130; data[i + 2] = 128 + brush * 120; data[i + 3] = 255;
  }
  const t = new DataTexture(data, S, S, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  shared.uDetail.value = t;
  return t;
}

/** What the device can afford: 'pbr' (physically based, high and medium) or 'plain' (diffuse only, low). Set once before the world is built. */
export const look = { pbr: true };

const IGN = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))';
// ---- pieces of shader shared by everything that grows ----------------------------------------------------------------------------
// Distance levels never switch: near and far version stand in the same place at the same size, and while one dissolves the other fills exactly the pixels it leaves.
// uFade = (appears from, fully there, starts to go, gone), in metres from the camera to the foot of the plant.
const rootV = (sway) => `
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz; float rootS = length(instanceMatrix[1].xyz);
        #else
          vec3 root = modelMatrix[3].xyz; float rootS = 1.;
        #endif
        float rd = distance(root.xz, cameraPosition.xz); vPart = vec2(smoothstep(uFade.x, uFade.y, rd), smoothstep(uFade.z, uFade.w, rd));
        float lift = max(transformed.y - .5, 0.);
        float w1 = sin(uTime * 1.1 + root.x * .35 + root.z * .22), w2 = sin(uTime * 2.7 + transformed.x * 1.7 + transformed.y * 1.3 + root.x);
        transformed.xz += vec2(.75, .5) * (w1 * .020 * lift + w2 * .010 * min(lift, 1.5)) * float(${sway.toFixed(2)});`;
const partF = (near) => `
        float ign = ${IGN}; if (ign >= vPart.x || ign < vPart.y) discard;${near ? `
        float vz = max(vViewPosition.z, .01), off = length(vViewPosition.xy) / vz, reach = mix(uFocus - .5, 1.4, smoothstep(.5, 1.1, off));
        if (smoothstep(reach - .9, reach + .5, vz) < ign) discard; // nothing that grows may stand between the camera and him` : ''}`;

const parsV = `attribute vec4 _light; varying vec4 vBaked; varying vec2 vDet; varying vec3 vWN; varying vec3 vWP; uniform float uTime;\n`;
const parsF = `varying vec4 vBaked; varying vec2 vDet; varying vec3 vWN; varying vec3 vWP; uniform mediump sampler2DArray uSurf; uniform sampler2D uDetail; uniform float uLamp; uniform float uTime; uniform float uRim; uniform vec4 uRoom;
  // id (sixteenths) -> layer, metres per tile, relief, metal
  void surface(float id, vec2 uv, out vec4 s, out float relief, out float metal) {
    float k = floor(id * 16. + .5); metal = 0.;
    if (k < 2.) { s = texture(uSurf, vec3(uv * .5, 0.)); relief = 1.; }
    else if (k < 4.5) { s = texture(uSurf, vec3(uv * vec2(.5, 1.), 1.)); relief = .9; }
    else if (k < 6.5) { s = texture(uSurf, vec3(uv, 2.)); relief = 1.; }
    else if (k < 9.5) { s = texture(uSurf, vec3(uv, 3.)); relief = .9; }
    else if (k < 11.) { s = texture(uSurf, vec3(uv * 2., 4.)); relief = .8; }
    else if (k < 13.) { s = vec4(.5, .5, .5, .82); relief = 0.; }
    else if (k < 15.) { s = texture(uSurf, vec3(uv, 6.)); relief = .8; metal = .75; }
    else { s = texture(uSurf, vec3(uv, 5.)); relief = .7; }
  }
  vec3 skyIn(vec3 d) { float w = pow(max(dot(d, vec3(${GLOW.x.toFixed(3)}, ${GLOW.y.toFixed(3)}, ${GLOW.z.toFixed(3)})), 0.), 6.); return mix(mix(vec3(.10, .09, .20), vec3(.42, .25, .55), smoothstep(-.25, .15, d.y)), vec3(.16, .13, .42), smoothstep(.1, .8, d.y)) + w * vec3(1.5, .72, .34); }\n`;
// The slope picture leans the surface. The frame comes from how the picture lies on the screen, so no tangents have to be stored.
const reliefF = `
        if (relief > 0.) {
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 u0 = dFdx(vDet), u1 = dFdy(vDet);
          vec3 N0 = normal, c1 = cross(q1, N0), c0 = cross(N0, q0), T = c1 * u0.x + c0 * u1.x, B_ = c1 * u0.y + c0 * u1.y; float dt = max(dot(T, T), dot(B_, B_)), sc = dt == 0. ? 0. : inversesqrt(dt);
          vec2 sl = (srf.rg - .5) * 2. * relief; normal = normalize(N0 * sqrt(max(.04, 1. - dot(sl, sl))) + (T * sl.x + B_ * sl.y) * sc * faceDirection);
        }`;

/**
 * The surface used by all architecture, props, rocks and bark.
 * Vertex colour: rgb = sqrt(albedo), a = ambient occlusion. _light: rgb = sqrt(lamp / 4), a = material number (see surface()). uv: metres, packed.
 * lightMap: baked sunlight, sky and bounce for a room, on its own uv set.
 */
export function solidMaterial({ sway = 0, doubleSide = false, rim = 0.5, tint = null, fill = 0, fade = null, lightMap = null } = {}) {
  const pbr = look.pbr, grow = !!fade, opts = { vertexColors: true, side: doubleSide ? DoubleSide : FrontSide };
  const m = pbr ? new MeshStandardMaterial({ ...opts, roughness: 1, metalness: 0 }) : new MeshLambertMaterial(opts);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp, uDetail: shared.uDetail, uSurf: textures.surfaces, uRim: { value: rim }, uFocus: shared.uFocus, uRoom: shared.uRoom, uFade: { value: fade }, uBaked: { value: lightMap } });
    s.vertexShader = (grow ? 'uniform vec4 uFade; varying vec2 vPart;\n' : '') + (lightMap ? 'attribute vec2 uv1; varying vec2 vLm;\n' : '') + parsV + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${grow ? rootV(sway) : ''}${lightMap ? 'vLm = uv1;' : ''}
        vBaked = _light; vDet = uv * 64. - 16.;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
    s.fragmentShader = (grow ? 'varying vec2 vPart; uniform float uFocus;\n' : '') + (lightMap ? 'varying vec2 vLm; uniform sampler2D uBaked;\n' : '') + parsF + s.fragmentShader
      .replace('#include <color_fragment>', `${grow ? partF(true) : ''}
        vec4 srf; float relief, metal; surface(vBaked.a, vDet, srf, relief, metal);
        vec3 alb = vColor.rgb * vColor.rgb * (.30 + 1.42 * srf.b);
        // slow painterly drift of hue across big surfaces, which also hides the repeat of the tiles
        float drift = texture2D(uDetail, vWP.xz * .021 + vWP.y * .017).g, patchy = texture2D(uDetail, vWP.zx * .11 + vWP.y * .09).g;
        alb = mix(alb, alb * vec3(1.12, .93, 1.1), (drift - .5) * 1.2) * (.86 + .28 * patchy);
        diffuseColor.rgb *= alb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(srf.a * (1.08 - .2 * (patchy - .5)), .12, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal * .55;')
      .replace('#include <normal_fragment_maps>', pbr ? reliefF : '')
      .replace('#include <emissivemap_fragment>', `
        vec3 lampLight = vBaked.rgb * vBaked.rgb * 4.;
        totalEmissiveRadiance += lampLight * diffuseColor.rgb * uLamp * 1.25;`)
      .replace('#include <aomap_fragment>', `
        float ao = vColor.a; vec3 wv = normalize(cameraPosition - vWP), wn = ${pbr ? 'inverseTransformDirection(normal, viewMatrix)' : 'normalize(vWN)'}; float facing = clamp(dot(wv, wn), 0., 1.);
        ${lightMap ? `vec3 lm = texture2D(uBaked, vLm).rgb; lm *= lm * 4.; vec3 gn = normalize(vWN);
        reflectedLight.directDiffuse *= 0.; reflectedLight.indirectDiffuse = diffuseColor.rgb * lm * (1. + .9 * dot(wn - gn, normalize(vec3(-.5, .6, .35))));` : `
        reflectedLight.indirectDiffuse *= mix(vec3(.20, .12, .34), vec3(1.), ao);
        reflectedLight.directDiffuse *= mix(.45, 1., ao);`}${fill ? `
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.95, .62, .56) * float(${fill.toFixed(2)}) * (.55 + .45 * facing);` : ''}
        ${pbr ? `float gloss = 1. - material.roughness, fre = pow(1. - facing, 5.); // the sky mirrored in whatever is smooth enough to show it
        reflectedLight.indirectSpecular += skyIn(reflect(-wv, wn)) * mix(vec3(.04), alb, metal) * (1. + metal * 1.6) * (gloss * gloss * 1.5 + fre * gloss * 6.) * ao;` : ''}`)
      .replace('#include <opaque_fragment>', `
        float fr = pow(1. - facing, 3.);
        outgoingLight += fr * ao * uRim * mix(vec3(.10, .12, .34), vec3(.62, .26, .16), smoothstep(-.4, .8, dot(wn, vec3(-.55, .35, -.6)))) * (.35 + diffuseColor.rgb);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `solid-${pbr}-${grow}-${sway}-${rim}-${fill}-${!!lightMap}`;
  if (tint) m.color = new Color(tint);
  return m;
}

/** Leaves, needles, fronds and petals: cards cut from the leaf picture, lit as one round crown, with the sun shining through them. */
export function leafMaterial({ sway = 1, fade = new Vector4(-2, -1, 1e5, 1e6), a2c = false, indoor = false } = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, map: textures.leaf.value, alphaTest: 0.42 }); m.alphaToCoverage = a2c;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp, uFocus: shared.uFocus, uFade: { value: fade }, uRoom: shared.uRoom });
    s.vertexShader = 'uniform vec4 uFade; varying vec2 vPart; varying vec3 vWP; varying vec3 vWN; uniform float uTime;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${rootV(sway)}
        float ph = dot(floor(position * 2.3), vec3(1.7, 2.9, 4.1)); transformed += normal * sin(uTime * (2.2 + fract(ph) * 1.6) + ph) * .016 * float(${sway.toFixed(2)}) * (.5 + .5 * w1);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
    s.fragmentShader = 'varying vec2 vPart; varying vec3 vWP; varying vec3 vWN; uniform float uFocus; uniform float uTime; uniform float uLamp; uniform vec4 uRoom;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `${partF(true)}
        vec4 lf = texture2D(map, vMapUv); vec2 px = fwidth(vMapUv) * vec2(textureSize(map, 0)); float mip = max(0., log2(max(px.x, px.y)));
        diffuseColor.a = lf.a * (1. + mip * .32);                                   // small copies of the picture lose coverage; give it back, or trees would thin out with distance
        vec3 alb = vColor.rgb * vColor.rgb * (.10 + 1.25 * lf.r * lf.r + .2 * lf.r);`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = alb;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
      .replace('#include <aomap_fragment>', `
        float ao = vColor.a; vec3 wn = normalize(vWN), wv = normalize(cameraPosition - vWP);
        reflectedLight.indirectDiffuse *= mix(vec3(.22, .15, .36), vec3(1.), ao); reflectedLight.directDiffuse *= mix(.45, 1., ao);
        float through = pow(max(dot(-wv, ${sunGLSL}), 0.), 3.) * .8 + .10 * max(0., dot(-wn, ${sunGLSL}) + .35);
        ${indoor ? 'reflectedLight.indirectDiffuse += diffuseColor.rgb * uRoom.rgb * uRoom.a * (.7 + .3 * wn.y) * ao;' : 'reflectedLight.indirectDiffuse += alb * vec3(1.25, .74, .42) * through * ao;'}`);
  };
  m.customProgramCacheKey = () => `leaf-${sway}-${indoor}`;
  return m;
}

/** The player: painted colour, fabric relief and roughness from his own pictures, a warm bounce so his face reads against the sunset, and a bright edge. */
export function heroMaterial(src) {
  const m = new MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, aoMap: src.aoMap ?? src.roughnessMap, metalness: 0, roughness: 1, envMapIntensity: 0 });
  m.normalScale.copy(src.normalScale); for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
  m.onBeforeCompile = (s) => {
    s.uniforms.uRoom = shared.uRoom;
    s.fragmentShader = 'uniform vec4 uRoom;\n' + s.fragmentShader.replace('#include <aomap_fragment>', `
        float ao = texture2D(aoMap, vAoMapUv).r; vec3 wn = inverseTransformDirection(normal, viewMatrix), wv = inverseTransformDirection(normalize(vViewPosition), viewMatrix); float facing = clamp(dot(wn, wv), 0., 1.);
        reflectedLight.indirectDiffuse *= mix(vec3(.26, .16, .34), vec3(1.), ao);
        reflectedLight.directDiffuse *= mix(.55, 1., ao);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.95, .64, .56) * .34 * (.55 + .45 * facing) * ao;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uRoom.rgb * uRoom.a * (.62 + .38 * wn.y) * ao;`)
      .replace('#include <opaque_fragment>', `
        float fr = pow(1. - facing, 3.5);
        outgoingLight += fr * ao * mix(vec3(.10, .12, .34), vec3(.95, .42, .22), smoothstep(-.3, .8, dot(wn, vec3(-.55, .35, -.6)))) * (.25 + diffuseColor.rgb);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hero';
  return m;
}

/** Windows, lamps, neon. Values above 1 feed the bloom. */
export function glowMaterial({ boost = 1.9 } = {}) {
  const m = new MeshBasicMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp });
    s.vertexShader = 'varying vec3 vGW; varying vec2 vGU;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 gw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        gw = instanceMatrix * gw;
      #endif
      vGW = (modelMatrix * gw).xyz; vGU = uv * 64. - 16.;`);
    s.fragmentShader = 'varying vec3 vGW; varying vec2 vGU; uniform float uTime; uniform float uLamp;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 g = vColor.rgb * vColor.rgb;
      float id = fract(sin(dot(floor(vGW * .6), vec3(12.9, 78.2, 37.7))) * 43758.5);
      float fl = .93 + .07 * sin(uTime * (3. + id * 4.) + id * 40.);
      diffuseColor.rgb = (g * ${boost.toFixed(2)} + g.r * vec3(.32, .16, .02)) * fl * uLamp;`);
  };
  m.customProgramCacheKey = () => `glow-${boost}`;
  return m;
}
export { AdditiveBlending };
