// What the inside of the contact tower is made of: nine painted materials (tools/blender/33_tower_surfaces.py), each with its own colour, relief, roughness and metal.
// The lamps of this room stand still, so their light is baked into the models; the shader lets the relief lean into it and mirrors the room itself in whatever is smooth.
import { Color, MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { glowMaterial, look, reliefF, shared } from './materials.js';
import { textures } from './surface.js';
import { places } from '../world/generated/index.js';

const pars = /* glsl */ `
  varying vec4 vBaked; varying vec2 vDet; varying vec3 vWN; varying vec3 vWP; uniform mediump sampler2DArray uSkin; uniform mediump sampler2DArray uLean; uniform float uLamp; uniform vec3 uHub;
  // material number (sixteenths, see T in tools/models/tower-inside.mjs) -> layer: brick, oak, tile, brass, iron, leather, wool, marble, paint
  const int LAYER[17] = int[17](7, 0, 1, 2, 8, 3, 4, 5, 5, 6, 7, 8, -1, -1, -1, -1, 8);
  const vec2 TILES[9] = vec2[9](vec2(1., 1.45), vec2(1., 1.25), vec2(1.667, 1.35), vec2(2., 1.15), vec2(2., 1.5), vec2(5., 1.9), vec2(2.5, 2.), vec2(.833, 1.3), vec2(1., 1.35)); // tiles per metre, gain
  /** What somebody at p sees of this room when he looks along d: walls, floor and vault, the portholes, the lanterns and the lens, all softer the rougher the mirror. */
  vec3 roomIn(vec3 p, vec3 d, float rough) {
    float a = dot(d.xz, d.xz) + 1e-4, b = dot(p.xz, d.xz), t = (-b + sqrt(max(b * b - a * (dot(p.xz, p.xz) - 29.), 0.))) / a, v = d.y < 0. ? -p.y / min(d.y, -1e-3) : (4.25 - p.y) / max(d.y, 1e-3);
    vec3 h = p + d * min(t, v), c; float soft = .05 + rough * 1.5;
    if (v < t) c = d.y < 0. ? mix(vec3(.20, .11, .06), vec3(.10, .12, .24), smoothstep(2.7, 2.3, length(h.xz))) : mix(vec3(.05, .06, .15), vec3(.75, .42, .18), smoothstep(2.3, 1.8, length(h.xz)));
    else {
      c = mix(vec3(.19, .10, .055), vec3(.34, .17, .12), smoothstep(1.2 - soft, 1.2 + soft, h.y)) * (.55 + .2 * h.y); float an = mod(atan(h.x, h.z) + .3927, .7854) - .3927, r = length(vec2(an * 5.3, h.y - 2.66));
      c = mix(c, vec3(1.35, .78, .52), smoothstep(.48 + soft, .48 - min(soft, .46), r) / (1. + soft * 2.));
    }
    for (int i = 0; i < 5; i++) { vec3 e = (i == 4 ? vec3(0., 1.52, 0.) : vec3(i < 2 ? 1.91 : -1.91, 2.98, (i & 1) == 0 ? 1.91 : -1.91)) - p; float s = max(dot(e, d), 0.), w = (i == 4 ? .12 : .018) + soft * soft * (.06 + .09 * s); vec3 o = e - d * s; c += (i == 4 ? vec3(.55, 1.5, 1.65) * .12 : vec3(3.4, 1.9, .85) * .06) * exp(-dot(o, o) / w) / (w + .012) * (i == 4 ? .8 : .5) * step(.001, s); }
    return c;
  }\n`;

let hub = null;
function make() {
  const pbr = look.pbr, m = pbr ? new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }) : new MeshLambertMaterial({ vertexColors: true }); hub ??= { value: places.tower.anchors.room.p };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSkin: textures.towerSkin, uLean: textures.towerLean, uLamp: shared.uLamp, uHub: hub });
    s.vertexShader = 'attribute vec4 _light; varying vec4 vBaked; varying vec2 vDet; varying vec3 vWN; varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBaked = _light; vDet = uv * 64. - 16.;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; mat3 im0 = mat3(instanceMatrix); wn0 = im0 * (wn0 / vec3(dot(im0[0], im0[0]), dot(im0[1], im0[1]), dot(im0[2], im0[2])));
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
    s.fragmentShader = pars + s.fragmentShader
      .replace('#include <color_fragment>', `
        int mid = int(vBaked.a * 16. + .5), lay = LAYER[mid]; vec2 til = TILES[max(lay, 0)]; vec4 skin = texture(uSkin, vec3(vDet * til.x, float(max(lay, 0)))); vec4 srf = vec4(.5, .5, 0., skin.a); float relief = 0., metal = 0., own = 0.; vec3 alb = vColor.rgb * vColor.rgb;
        if (lay >= 0) { alb *= pow(skin.rgb, vec3(2.2)) * til.y; relief = 1.; srf.rg = texture(uLean, vec3(vDet * til.x, float(lay))).rg; if (lay == 3 || lay == 4) metal = 1. - .85 * smoothstep(.46, .80, skin.a); }
        else { srf.a = mid == 13 ? .17 : mid == 15 ? .06 : .78; own = mid == 13 ? .42 : mid == 15 ? .55 : 0.; } // enamel and glass: smooth, and bright enough to keep their colour
        diffuseColor.rgb *= alb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(srf.a, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;').replace('#include <normal_fragment_maps>', pbr ? reliefF() : '')
      .replace('#include <aomap_fragment>', `
        float ao = vColor.a; vec3 wg = normalize(vWN), wv = normalize(cameraPosition - vWP), wn = ${pbr ? 'inverseTransformDirection(normal, viewMatrix)' : 'wg'}, p = vWP - uHub; float nv = clamp(dot(wv, wn), 0., 1.);
        // the nearest lantern and the lens decide from where the baked light falls on a bump
        vec3 l0 = vec3(0., 1.52, 0.) - p, l1 = vec3(1.91 * clamp(p.x * 1.4, -1., 1.), 3.02, 1.91 * clamp(p.z * 1.4, -1., 1.)) - p; vec2 q = vec2(dot(l0, l0), dot(l1, l1)), w = vec2(.5, 1.) / (.6 + q); l0 *= inversesqrt(q.x); l1 *= inversesqrt(q.y);
        float even = dot(w, max(vec2(dot(wg, l0), dot(wg, l1)) * .75 + .25, .08)), lean = dot(w, max(vec2(dot(wn, l0), dot(wn, l1)) * .75 + .25, 0.));
        vec3 lamp = vBaked.rgb * vBaked.rgb * 4. * uLamp * clamp(lean / even, .15, 1.9);
        reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * mix(vec3(.22, .14, .34), vec3(1.), ao) * .5 + diffuseColor.rgb * (1. - metal) * lamp * (own > 0. ? .55 : 1.3);
        reflectedLight.directDiffuse *= .22 * ao;
        totalEmissiveRadiance += diffuseColor.rgb * own * (mid == 15 ? .5 + 2.4 * pow(1. - nv, 2.5) : 1.) * uLamp;${pbr ? `
        reflectedLight.directSpecular = vec3(0.); // no lamp outside reaches the mirrors in here
         float r = material.roughness; vec4 e = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a4 = min(e.x * e.x, exp2(-9.28 * nv)) * e.x + e.y; vec2 ab = vec2(-1.04, 1.04) * a4 + e.zw;
        reflectedLight.indirectSpecular = roomIn(p, reflect(-wv, wn), r) * (mix(vec3(.04), alb, metal) * ab.x + ab.y) * mix(.25, 1., ao) * uLamp;` : ''}`)
      .replace('#include <opaque_fragment>', `outgoingLight += pow(1. - nv, 3.) * ao * .3 * vec3(.55, .32, .26) * (.2 + diffuseColor.rgb);\n #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `tower-${pbr}`; return m;
}
const kept = {};
/** One material per way of drawing (`kind`: single, many, tinted), so each can be prepared ahead of time. */
export const towerMaterial = (kind, glow) => (kept[`${kind}-${glow}-${look.pbr}`] ??= glow ? glowMaterial({ boost: 1.5 }) : make());
/** Tints multiply the stored colours, which are square roots. */
export const tintOf = (hex) => { const c = new Color(hex); return c.setRGB(Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b)); };
