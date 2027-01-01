import { AdditiveBlending, Color, DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat } from 'three';
import './atmosphere.js';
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

const parsV = `attribute vec4 _light; varying vec4 vBaked; varying vec2 vDet; varying vec3 vWN; varying vec3 vWP; uniform float uTime;\n`;
const parsF = `varying vec4 vBaked; varying vec2 vDet; varying vec3 vWN; varying vec3 vWP; uniform sampler2D uDetail; uniform float uLamp; uniform float uTime; uniform float uRim;\n`;

/**
 * Painted, baked-lit surface used by all architecture, props and the character.
 * Vertex colour: rgb = sqrt(albedo), a = ambient occlusion. _light: rgb = sqrt(lamp / 4), a = material id.
 */
export function solidMaterial({ sway = 0, doubleSide = false, rim = 0.5, tint = null, fill = 0 } = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: doubleSide ? DoubleSide : FrontSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uLamp: shared.uLamp, uDetail: shared.uDetail, uRim: { value: rim }, uFocus: shared.uFocus });
    s.vertexShader = parsV + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${sway ? `
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz;
        #else
          vec3 root = modelMatrix[3].xyz;
        #endif
        float lift = max(transformed.y - .5, 0.);
        float w1 = sin(uTime * 1.1 + root.x * .35 + root.z * .22), w2 = sin(uTime * 2.7 + transformed.x * 1.7 + transformed.y * 1.3 + root.x);
        transformed.xz += vec2(.75, .5) * (w1 * .028 * lift + w2 * .013 * min(lift, 1.5)) * float(${sway.toFixed(2)});` : ''}
        vBaked = _light; vDet = uv * 64. - 16.;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
    s.fragmentShader = parsF + (sway ? 'uniform float uFocus;\n' : '') + s.fragmentShader
      .replace('#include <color_fragment>', `${sway ? `
        float vz = max(vViewPosition.z, .01), off = length(vViewPosition.xy) / vz, reach = mix(uFocus - .5, 1.4, smoothstep(.5, 1.1, off));
        if (smoothstep(reach - .9, reach + .5, vz) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;` : ''}
        vec3 alb = vColor.rgb * vColor.rgb; float id = vBaked.a, det;
        if (id < .12) { vec3 a = texture2D(uDetail, vDet * .31).rgb, b = texture2D(uDetail, vDet * 1.1 + .3).rgb; det = .58 + .52 * a.g + .32 * b.g; }
        else if (id < .37) det = .55 + .9 * texture2D(uDetail, vDet * vec2(.09, .75)).r;
        else if (id < .62) { vec3 a = texture2D(uDetail, vDet * vec2(.9, .35)).rgb; det = .62 + .5 * a.b + .26 * a.g; }
        else if (id < .87) det = 1.;
        else det = .93 + .14 * texture2D(uDetail, vDet * .5).g;
        // slow painterly drift of hue across big surfaces
        float drift = texture2D(uDetail, vWP.xz * .021 + vWP.y * .017).g;
        alb *= det; alb = mix(alb, alb * vec3(1.12, .93, 1.1), (drift - .5) * 1.2);
        diffuseColor.rgb *= alb;`)
      .replace('#include <emissivemap_fragment>', `
        vec3 lampLight = vBaked.rgb * vBaked.rgb * 4.;
        totalEmissiveRadiance += lampLight * diffuseColor.rgb * uLamp * 1.25;`)
      .replace('#include <aomap_fragment>', `
        float ao = vColor.a;
        reflectedLight.indirectDiffuse *= mix(vec3(.20, .12, .34), vec3(1.), ao);
        reflectedLight.directDiffuse *= mix(.45, 1., ao);${fill ? `
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.95, .62, .56) * float(${fill.toFixed(2)}) * (.55 + .45 * clamp(dot(normalize(vWN), normalize(cameraPosition - vWP)), 0., 1.)); // a warm bounce, so his face reads against the sunset` : ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 vdir = normalize(cameraPosition - vWP); float fr = pow(1. - clamp(dot(vdir, normalize(vWN)), 0., 1.), 3.);
        outgoingLight += fr * ao * uRim * mix(vec3(.10, .12, .34), vec3(.62, .26, .16), smoothstep(-.4, .8, dot(normalize(vWN), vec3(-.55, .35, -.6)))) * (.35 + diffuseColor.rgb);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `solid-${sway}-${rim}-${fill}`;
  if (tint) m.color = new Color(tint);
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
