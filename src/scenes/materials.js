import { AdditiveBlending, Color, DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat, Vector4 } from 'three';
import { GLOW, sunGLSL } from './atmosphere.js';
import { groundGLSL } from './groundGLSL.js';
import { assets } from './assets.js';
import { roomGLSL, roomLight } from './room.js';
import { textures } from './surface.js';
import { noise3 } from '../world/math.js';

/** Uniforms shared by every material, so one write per frame drives the whole world. */
export const shared = {
  uTime: { value: 0 },
  uLamp: { value: 1 },
  uDetail: { value: null },
  uRoom: { value: [0.72, 0.52, 0.38, 0] }, // lamplight that reaches him in the workshop, and how far he is inside it (0..1)
  uPlayer: { value: [0, 0, 0] },
  uFocus: { value: 0 }, // distance from camera to character; foliage inside it dissolves so he is never hidden
};

/** 256px tiling texture: R wood grain, G stone mottling, B brush strokes, A the same mottling five times finer. Generated once, ~20 ms. */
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
    data[i] = 128 + grain * 105; data[i + 1] = 128 + mott * 130; data[i + 2] = 128 + brush * 120; data[i + 3] = 128 + (tile(x, y, 35, 13) * 0.6 + tile(x, y, 61, 14) * 0.3) * 130;
  }
  const t = new DataTexture(data, S, S, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  shared.uDetail.value = t;
  return t;
}

/** What the device can afford: 'pbr' (physically based, high and medium) or 'plain' (diffuse only, low). Set once before the world is built. */
export const look = { pbr: true };
/** Makes something once, and again when the graphics setting asks for the other kind of material. */
export const kept = (make) => { let it, pbr; return () => { if (!it || pbr !== look.pbr) { pbr = look.pbr; it = make(); } return it; }; };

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
const partF = (near, lo = .5, hi = 1.1) => `
        float ign = ${IGN}; if (ign >= vPart.x || ign < vPart.y) discard;${near ? `
        float vz = max(vViewPosition.z, .01), off = length(vViewPosition.xy) / vz, reach = mix(uFocus - .5, 1.4, smoothstep(${lo.toFixed(2)}, ${hi.toFixed(2)}, off));
        if (smoothstep(reach - .9, reach + .5, vz) < ign) discard; // nothing that grows may stand between the camera and him` : ''}`;

// The painted materials (tools/blender/34_world_surfaces.py): stone, wood, bark, slate, cloth, paint, iron, earth, brass, cliff rock, gravel, marble.
// Which one a triangle wears follows from its material number in sixteenths; the numbers are in tools/lib/kit.mjs. The choice is made per vertex, so a pixel only has to look it up.
const parsV = `attribute vec4 _light; varying vec4 vBaked; varying vec4 vTile; varying vec3 vWN; varying vec3 vWP; uniform float uTime;
  const int LAYER[17] = int[17](0, 9, 11, 10, 1, 2, 2, 8, 3, 3, 4, 7, -1, -1, 6, 5, 5);
  const vec2 TILES[12] = vec2[12](vec2(.5), vec2(.5, 1.), vec2(1.), vec2(1.), vec2(2.), vec2(1.), vec2(1.), vec2(.5), vec2(1.), vec2(.3), vec2(.5), vec2(.833)); // per metre
  vec4 tileOf(float k, vec2 metres, vec3 paint) {
    int lay = LAYER[int(min(k, 16.))]; if (lay == 6 && paint.r > paint.b * 1.25) lay = 8; // warm metal is brass, cold metal is iron
    return vec4(metres * TILES[max(lay, 0)], float(lay), k);
  }\n`;
const parsF = `varying vec4 vBaked; varying vec4 vTile; varying vec3 vWN; varying vec3 vWP; uniform mediump sampler2DArray uSkin; uniform mediump sampler2DArray uLean; uniform sampler2D uDetail; uniform float uLamp; uniform float uTime; uniform float uRim; uniform vec4 uRoom;
  vec3 skyIn(vec3 d) { float w = pow(max(dot(d, vec3(${GLOW.x.toFixed(3)}, ${GLOW.y.toFixed(3)}, ${GLOW.z.toFixed(3)})), 0.), 6.); return mix(mix(vec3(.10, .09, .20), vec3(.42, .25, .55), smoothstep(-.25, .15, d.y)), vec3(.16, .13, .42), smoothstep(.1, .8, d.y)) + w * vec3(1.5, .72, .34); }
  // A room at dusk as a smooth thing in it sees it: boards below, a dim vault above, warm walls with four lit windows, all brighter the more lamplight falls on the spot
  vec3 hallIn(vec3 d, float lamp, float rough) {
    vec3 c = mix(mix(vec3(.15, .08, .055), vec3(.30, .165, .135), smoothstep(-.35, .15, d.y)), vec3(.10, .075, .15), smoothstep(.45, .95, d.y)); float a = 2. * abs(d.x * d.z) / (dot(d.xz, d.xz) + .001), s = .04 + rough * .6;
    return (c + vec3(2.3, 1.25, .62) * smoothstep(.72 - s, .72 + s, a) * smoothstep(-s, s, d.y) * smoothstep(.62 + s, .62 - s, d.y) * (1. - rough * .7)) * (.35 + 1.5 * min(lamp, 1.6)); }\n`;
// The slope picture leans the surface. The frame comes from how the picture lies on the screen, so no tangents have to be stored.
export const reliefF = (at = 'vDet') => `
        if (relief > 0.) {
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 u0 = dFdx(${at}), u1 = dFdy(${at});
          vec3 N0 = normal, c1 = cross(q1, N0), c0 = cross(N0, q0), T = c1 * u0.x + c0 * u1.x, B_ = c1 * u0.y + c0 * u1.y; float dt = max(dot(T, T), dot(B_, B_)), sc = dt == 0. ? 0. : inversesqrt(dt);
          vec2 sl = (srf.rg - .5) * 2. * relief; normal = normalize(N0 * sqrt(max(.04, 1. - dot(sl, sl))) + (T * sl.x + B_ * sl.y) * sc * faceDirection);
        }`;

/**
 * The surface used by all architecture, props, rocks and bark.
 * Vertex colour: rgb = sqrt(albedo), a = ambient occlusion. _light: rgb = sqrt(lamp / 4), a = material number (see LAYER). uv: metres, packed.
 * copies: one of several (copies.js): iLight = its lamp light and openness, as factors, iLean = the side that light comes from.
 * paint: drawn several times, each in a colour of its own: iPaint, a factor for the parts that are marked in _sway.
 * rock: what is stone is a cliff, not masonry. indoor: smooth things mirror a lit room, not the sky.
 * room: 'map' (light from the two pictures in `light`, on their own uv set) or 'vertex' (light in _light: a also holds the sunlight). See room.js.
 */
export function solidMaterial({ sway = 0, doubleSide = false, rim = 0.5, tint = null, fill = 0, fade = null, lying = false, rock = false, indoor = false, copies = false, paint = false, room = null, light = null } = {}) {
  const pbr = look.pbr, grow = !!fade, opts = { vertexColors: true, side: doubleSide ? DoubleSide : FrontSide };
  const m = pbr ? new MeshStandardMaterial({ ...opts, roughness: 1, metalness: 0 }) : new MeshLambertMaterial(opts);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp, uDetail: shared.uDetail, uSkin: textures.skin, uLean: textures.lean, uRim: { value: rim }, uFocus: shared.uFocus, uRoom: shared.uRoom, uFade: { value: fade }, uPlayer: shared.uPlayer, uBaked: { value: light?.[0] }, uSunny: { value: light?.[1] } });
    s.vertexShader = (copies ? 'attribute vec4 iLight; attribute vec3 iLean;\n' : '') + (paint ? 'attribute vec3 iPaint; attribute float _sway;\n' : '') + (grow ? 'uniform vec4 uFade; varying vec2 vPart;\n' : '') + (room === 'map' ? 'attribute vec2 uv1; varying vec2 vLm;\n' : '') + parsV + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${grow ? rootV(sway) : ''}${room === 'map' ? 'vLm = uv1;' : ''}
        vBaked = _light; vTile = tileOf(${room ? 'floor(_light.a * 17. + .03)' : rock ? 'max(1., floor(_light.a * 16. + .5))' : 'floor(_light.a * 16. + .5)'}, uv * 64. - 16., color.rgb);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif${copies ? `
        vBaked.rgb *= sqrt(max(iLight.rgb * max(0., 1. + dot(iLean, normalize(wn0))), 0.)); vColor.a = min(1., vColor.a * iLight.a);` : ''}${paint ? '\n        vColor.rgb *= mix(vec3(1.), iPaint, _sway);' : ''}
        vWP = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
    s.fragmentShader = (grow ? 'varying vec2 vPart; uniform float uFocus;\n' : '') + (room ? `varying vec2 vLm; uniform sampler2D uBaked; uniform sampler2D uSunny; uniform vec3 uPlayer;${roomGLSL}` : '') + parsF + s.fragmentShader
      .replace('#include <color_fragment>', `${grow ? partF(!lying, .14, .36) : ''}
        float on = step(-.5, vTile.z), lay = max(floor(vTile.z + .5), 0.), metal = 0., relief = on; vec4 skin = mix(vec4(.5, .5, .5, .82), texture(uSkin, vec3(vTile.xy, lay)), on);${rock ? `
        float mossy = smoothstep(.02, .14, vColor.g - vColor.r) * .8; skin = mix(skin, vec4(.5, .5, .5, .94), mossy); relief = on * (1. - mossy);                       // turf and moss lie over the cracks` : ''}
        vec3 alb = vColor.rgb * vColor.rgb * skin.rgb * skin.rgb * 4.;
        if (lay == 6. || lay == 8.) { metal = (1. - .85 * smoothstep(.46, .80, skin.a)) * .82; alb = mix(alb, alb * 1.35 + .05, metal); } // where metal is rough it is rust or patina
        // slow painterly drift of hue across big surfaces, which also hides the repeat of the tiles
        vec4 slow = texture2D(uDetail, vWP.xz * .021 + vWP.y * .017); float drift = slow.g, patchy = slow.a;
        alb = mix(alb, alb * vec3(1.12, .93, 1.1), (drift - .5) * 1.2) * (.86 + .28 * patchy);
        diffuseColor.rgb *= alb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp((skin.a * (1.08 - .2 * (patchy - .5)) + .14 * (1. - vColor.a)) * (abs(vTile.w - 15.) < .5 ? .55 : 1.), .08, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', pbr ? `vec4 srf = texture(uLean, vec3(vTile.xy, lay)).rgrg;${reliefF('vTile.xy')}` : '')
      .replace('#include <emissivemap_fragment>', `
        vec3 wg = normalize(vWN), wv = normalize(cameraPosition - vWP), wn = ${pbr ? 'inverseTransformDirection(normal, viewMatrix)' : 'wg'}; float facing = clamp(dot(wv, wn), 0., 1.);${room ? '' : `
        vec3 lampLight = vBaked.rgb * vBaked.rgb * 4.;
        totalEmissiveRadiance += lampLight * diffuseColor.rgb * uLamp * 1.25 * (1. - .7 * metal)${pbr ? ' * clamp(1. + 1.15 * dot(wn - wg, vec3(.36, .80, .48)), .45, 1.7)' : ''}; // lamps hang above, so that is the side on which a bump is bright`}`)
      .replace('#include <lights_fragment_maps>', pbr && !room ? `radiance += ${indoor ? 'hallIn(reflect(-wv, wn), dot(lampLight, vec3(.4, .45, .15)) * uLamp, material.roughness) * (1. + metal * .9)' : 'skyIn(reflect(-wv, wn)) * (1. + metal) + lampLight * uLamp * .35'};` : '')
      .replace('#include <aomap_fragment>', `
        float ao = vColor.a;
        ${room ? `${room === 'map' ? 'vec3 lm = texture2D(uBaked, vLm).rgb; float sm = texture2D(uSunny, vLm).r;' : 'vec3 lm = vBaked.rgb; float mq = vBaked.a * 17. + .03, sm = clamp((fract(mq) - .03) * 1.0714, 0., 1.);'} lm *= lm * 6.4;
        ${roomLight('diffuseColor.rgb', pbr)}` : `
        reflectedLight.indirectDiffuse *= mix(vec3(.20, .12, .34), vec3(1.), ao);
        reflectedLight.directDiffuse *= mix(.45, 1., ao);`}${fill ? `
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.95, .62, .56) * float(${fill.toFixed(2)}) * (.55 + .45 * facing);` : ''}
        ${pbr && !room ? 'reflectedLight.indirectSpecular *= mix(ao * ao, 1., .08); reflectedLight.directSpecular *= ao;' : ''}`)
      .replace('#include <opaque_fragment>', `
        float fr = pow(1. - facing, 3.);
        ${room ? 'outgoingLight += fr * uRim * lm * .35;' : ''} outgoingLight += float(${room ? '0.' : '1.'}) * fr * ao * uRim * mix(vec3(.10, .12, .34), vec3(.62, .26, .16), smoothstep(-.4, .8, dot(wn, vec3(-.55, .35, -.6)))) * (.35 + diffuseColor.rgb);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `solid-${pbr}-${grow}-${lying}-${sway}-${rim}-${fill}-${rock}-${indoor}-${copies}-${paint}-${room}`;
  if (tint) m.color = new Color(tint);
  return m;
}

/** Leaves, needles, fronds and petals: cards cut from the leaf picture, lit as one round crown, with the sun shining through them. */
/** indoor: light comes from the bake, stored in _light. */
export function leafMaterial({ sway = 1, fade = new Vector4(-2, -1, 1e5, 1e6), a2c = false, indoor = false } = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, map: textures.leaf.value, alphaTest: 0.42 }); m.alphaToCoverage = a2c;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp, uFocus: shared.uFocus, uFade: { value: fade }, uRoom: shared.uRoom, uPlayer: shared.uPlayer });
    s.vertexShader = (indoor ? 'attribute vec4 _light; varying vec4 vBaked;\n' : '') + 'uniform vec4 uFade; varying vec2 vPart; varying vec3 vWP; varying vec3 vWN; uniform float uTime;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${rootV(sway)}${indoor ? 'vBaked = _light;' : ''}
        float ph = dot(floor(position * 2.3), vec3(1.7, 2.9, 4.1)); transformed += normal * sin(uTime * (2.2 + fract(ph) * 1.6) + ph) * .016 * float(${sway.toFixed(2)}) * (.5 + .5 * w1);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
    s.fragmentShader = (indoor ? `varying vec4 vBaked; uniform vec3 uPlayer;${roomGLSL}` : '') + 'varying vec2 vPart; varying vec3 vWP; varying vec3 vWN; uniform float uFocus; uniform float uTime; uniform float uLamp; uniform vec4 uRoom;\n' + s.fragmentShader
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
        ${indoor ? `vec3 lm = vBaked.rgb * vBaked.rgb * 6.4; float sm = clamp(fract(vBaked.a * 17. + .03) * 1.0714 - .03, 0., 1.);
        reflectedLight.indirectDiffuse = alb * (lm * 3. + vec3(.23, .24, .15)) * mix(.30, 1.15, ao); reflectedLight.directDiffuse = alb * RSUNC * (sm * 2.8 + .78 * max(0., dot(wn, RSUNW)) * smoothstep(.35, 1., ao));` : 'reflectedLight.indirectDiffuse += alb * vec3(1.25, .74, .42) * through * ao;'}`);
  };
  m.customProgramCacheKey = () => `leaf-${sway}-${indoor}`;
  return m;
}

/**
 * Wild flowers. One picture holds every petal and leaf: r = brightness, g = towards cream, b = towards a deeper tone, a = shape.
 * Their leaves borrow the colour of the grass they stand in, they sway in the same gusts as the blades around them, and every plant has its own tint.
 */
export function flowerMaterial({ fade = new Vector4(-2, -1, 1e5, 1e6), a2c = false } = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, map: textures.flower.value, alphaTest: 0.4 }); m.alphaToCoverage = a2c;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp, uFocus: shared.uFocus, uFade: { value: fade }, uPlayer: shared.uPlayer, uDetail: shared.uDetail, uSurf: { value: assets.ground.surfaceTex }, uLampMap: { value: assets.ground.lightTex } });
    s.vertexShader = `attribute vec4 _light; uniform vec4 uFade; uniform vec3 uPlayer; uniform sampler2D uDetail; uniform float uTime; varying vec2 vPart; varying vec3 vWP; varying vec3 vWN; varying vec3 vTurf; varying vec3 vLamp; varying vec4 vOwn;\n${groundGLSL}\n` + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${rootV(0)}
        vec2 gp = root.xz; vec3 own = fract(sin(vec3(dot(gp, vec2(12.99, 78.23)), dot(gp, vec2(39.35, 11.14)), dot(gp, vec2(73.16, 52.24)))) * 43758.55);
        float gust = texture2D(uDetail, gp * .012 + vec2(uTime * .021, uTime * .013)).g, hh = max(transformed.y, 0.) * rootS;
        vec2 push = vec2(.85, .5) * (sin(uTime * 1.9 + gp.x * .6 + gp.y * .4 + own.x * 3.) * .05 + (gust - .42) * .85 + sin(uTime * (3.1 + own.y) + own.z * 6.283) * .035) * hh * hh * 1.9;
        vec2 away = gp - uPlayer.xz; float pd = length(away), step1 = smoothstep(.85, .15, pd) * step(abs(uPlayer.y - root.y), 1.); push += away / max(pd, .05) * step1 * hh * hh * 1.5;
        transformed.y *= 1. - step1 * .42;
        #ifdef USE_INSTANCING
          transformed += transpose(mat3(instanceMatrix)) * vec3(push.x, 0., push.y) / (rootS * rootS);
        #endif
        vec4 sf = texture2D(uSurf, mapUV(gp)); vTurf = turf(gp, sf.a, texture2D(uDetail, gp * .045).g * .6 + .4 * own.x); vLamp = lampAt(gp); vOwn = vec4(own, step(.9, _light.a)); vTurf *= mix(.5, 1.25, clamp(hh * 2.6, 0., 1.));`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
    s.fragmentShader = 'varying vec2 vPart; varying vec3 vWP; varying vec3 vWN; varying vec3 vTurf; varying vec3 vLamp; varying vec4 vOwn; uniform float uFocus; uniform float uTime; uniform float uLamp;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `${partF(true)}
        vec4 pf = texture2D(map, vMapUv); vec2 px = fwidth(vMapUv) * vec2(textureSize(map, 0)); float mip = max(0., log2(max(px.x, px.y)));
        diffuseColor.a = pf.a * (1. + mip * .30); float petal = step(.5, vOwn.w);
        vec3 base = vColor.rgb * vColor.rgb, warm = mix(vec3(.86, .88, 1.10), vec3(1.10, 1.03, .88), vOwn.x);                 // a cooler or a warmer plant
        base = mix(mix(base, vTurf, .55), mix(base * warm * (.84 + .30 * vOwn.y), vec3(1., .90, .78), .16 * vOwn.z * vOwn.z), petal);
        vec3 alb = mix(mix(base, base * base, pf.b * mix(.5, 1., petal)), vec3(1., .92, .76), pf.g * .9) * pf.r * 1.18;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = alb;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vLamp * alb * uLamp * .8;')
      .replace('#include <aomap_fragment>', `
        float ao = vColor.a; vec3 wn = normalize(vWN), wv = normalize(cameraPosition - vWP);
        reflectedLight.indirectDiffuse *= mix(vec3(.22, .16, .36), vec3(1.), ao); reflectedLight.directDiffuse *= mix(.4, 1., ao);
        float through = pow(max(dot(-wv, ${sunGLSL}), 0.), 3.) * .7 + .16 * max(0., dot(-wn, ${sunGLSL}) + .35);                // petals let the low sun through
        reflectedLight.indirectDiffuse += alb * mix(vec3(.9, .74, .42), vec3(1.25, .92, .74), petal) * through * ao;`);
  };
  m.customProgramCacheKey = () => 'flower';
  return m;
}

/** The player: painted colour, fabric relief and roughness from his own pictures, a warm bounce so his face reads against the sunset, and a bright edge. */
export function heroMaterial(src) {
  const m = new MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, aoMap: src.aoMap ?? src.roughnessMap, metalness: 0, roughness: 1, envMapIntensity: 0 });
  m.normalScale.copy(src.normalScale); for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
  m.onBeforeCompile = (s) => {
    s.uniforms.uRoom = shared.uRoom;
    s.vertexShader = 'varying vec3 vHW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vHW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `uniform vec4 uRoom; varying vec3 vHW;${roomGLSL}` + s.fragmentShader.replace('#include <aomap_fragment>', `
        float ao = texture2D(aoMap, vAoMapUv).r; vec3 wn = inverseTransformDirection(normal, viewMatrix), wv = inverseTransformDirection(normalize(vViewPosition), viewMatrix); float facing = clamp(dot(wn, wv), 0., 1.);
        reflectedLight.indirectDiffuse *= mix(vec3(.26, .16, .34), vec3(1.), ao);
        reflectedLight.directDiffuse *= mix(.55, 1., ao);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.95, .64, .56) * .34 * (.55 + .45 * facing) * ao;
        if (uRoom.a > 0.) { // in the workshop: the sun of its windows instead of the one outside, lamplight instead of the sky
          vec3 rp = toRoom(vHW); float lit = windowSun(rp) * max(0., dot(wn, RSUNW)); vec3 west = vec3(-${Math.cos(0.62).toFixed(4)}, 0., ${Math.sin(0.62).toFixed(4)});
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, diffuseColor.rgb * RSUNC * lit * 2.1 * mix(.6, 1., ao), uRoom.a); reflectedLight.directSpecular *= 1. - uRoom.a;
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, diffuseColor.rgb * (uRoom.rgb * (.60 + .30 * wn.y) + vec3(.62, .46, .32) * max(0., dot(wn, west) * .6 + .4) * smoothstep(5., -4., rp.x)) * ao, uRoom.a);
        }`)
      .replace('#include <opaque_fragment>', `
        float fr = pow(1. - facing, 3.5);
        outgoingLight += fr * ao * mix(vec3(.10, .12, .34), vec3(.95, .42, .22), smoothstep(-.3, .8, dot(wn, vec3(-.55, .35, -.6)))) * (.25 + diffuseColor.rgb);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hero-room';
  return m;
}

/** Windows, lamps, neon. Values above 1 feed the bloom. */
/** Lamps, screens and crystals. `near`: dissolves between the camera and him. `cut`: coloured stones get facets, lamp panes a hot middle. */
export function glowMaterial({ boost = 1.9, near = false, cut = false } = {}) {
  const m = new MeshBasicMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp, uFocus: shared.uFocus });
    s.vertexShader = 'varying vec3 vGW; varying vec2 vGU;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 gw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        gw = instanceMatrix * gw;
      #endif
      vGW = (modelMatrix * gw).xyz; vGU = uv * 64. - 16.;`).replace('void main() {', `varying vec3 vViewPosition; void main() {`).replace('#include <fog_vertex>', '#include <fog_vertex>\n vViewPosition = -mvPosition.xyz;');
    s.fragmentShader = 'varying vec3 vGW; varying vec2 vGU; varying vec3 vViewPosition; uniform float uTime; uniform float uLamp; uniform float uFocus;\n' + s.fragmentShader.replace('#include <color_fragment>', `${near ? `
      float ign = ${IGN}, vz = max(vViewPosition.z, .01), off = length(vViewPosition.xy) / vz, reach = mix(uFocus - .5, 1.4, smoothstep(.5, 1.1, off)); if (smoothstep(reach - .9, reach + .5, vz) < ign) discard;` : ''}
      vec3 g = vColor.rgb * vColor.rgb;
      float id = fract(sin(dot(floor(vGW * .6), vec3(12.9, 78.2, 37.7))) * 43758.5);
      float fl = .93 + .07 * sin(uTime * (3. + id * 4.) + id * 40.);
      diffuseColor.rgb = (g * ${boost.toFixed(2)} + g.r * vec3(.32, .16, .02)) * fl * uLamp;${cut ? `
      vec3 gv = normalize(cameraPosition - vGW), gn = normalize(cross(dFdx(vGW), dFdy(vGW))); gn *= sign(dot(gn, gv)); float gf = dot(gn, gv);
      if (g.b > g.r * 1.15) { float lit = .5 + .5 * dot(gn, normalize(vec3(-.6, .62, .5))), deep = pow(1. - gf, 2.); diffuseColor.rgb = g * (.22 + 1.5 * lit * lit) + mix(g, vec3(1.), .55) * (pow(lit, 9.) * 1.1 + deep * .5) + g * .35 * gf; }   // a cut stone: one face bright, the next deep
      else if (g.r > g.b * 1.6) diffuseColor.rgb = mix(vec3(1.25, .46, .10), vec3(2.1, 1.25, .48), pow(gf, 3.)) * fl * uLamp;` : ''}`);
  };
  m.customProgramCacheKey = () => `glow-${boost}-${near}-${cut}`;
  return m;
}
export { AdditiveBlending };
