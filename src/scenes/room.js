// Light inside the workshop. The room was lit in Blender (tools/blender/31_workshop_light.py): one picture holds lamps, sky and everything that bounces,
// a second one only the sun that falls through the west windows. The sun part stays separate so that he can step into it and throw a shadow.
// The same window is written down here as a formula, for him, the dust and the shafts of light.
import { Vector3 } from 'three';
import { byId } from '../data/locations.js';

const L = new Vector3(-0.86, 0.34, 0.32).normalize(), at = byId.studio, c = Math.cos(at.yaw), s = Math.sin(at.yaw), f = (v) => v.toFixed(5);
export const ROOM = { x: 4.93, z: 4.13, floor: 0.25, sun: L, win: { z0: -1.35, z1: 3.45, y0: 0.98, y1: 3.16 } };
const SUN_W = [L.x * c + L.z * s, L.y, -L.x * s + L.z * c];

export const roomGLSL = `
  const vec3 RSUN = vec3(${L.toArray().map(f)}), RSUNW = vec3(${SUN_W.map(f)}), RSUNC = vec3(1., .70, .42);
  vec3 toRoom(vec3 p) { p -= vec3(${f(at.x)}, ${f(at.y + ROOM.floor)}, ${f(at.z)}); return vec3(p.x * ${f(c)} - p.z * ${f(s)}, p.y, p.x * ${f(s)} + p.z * ${f(c)}); }
  // How much sun reaches a point of the room through the three bays of glass and their bars
  float windowSun(vec3 p) {
    float t = (-4.98 - p.x) / RSUN.x; if (t < 0.) return 0.; vec3 q = p + RSUN * t; float e = .012 + t * .011, z = (q.z + 1.35) / 1.6, a = abs(fract(z) - .5) * 1.6, y = (q.y - .98) / 2.18 * 3., b = abs(fract(y) - .5) / 3. * 2.18;
    return step(0., z) * step(z, 3.) * smoothstep(.66 + e, .66 - e, a) * smoothstep(.025 - e, .025 + e, a) * smoothstep(1.03 - e, 1.03 + e, q.y) * smoothstep(3.10 + e, 3.10 - e, q.y) * mix(1., smoothstep(.345 + e, .345 - e, b), step(.9, y) * step(y, 2.1));
  }
  // His shadow: the nearest distance between the ray to the sun and his upright axis
  float manShadow(vec3 p, vec3 foot) {
    vec3 d = RSUNW, w = p - (foot + vec3(0., .30, 0.)); float b = d.y, dw = dot(d, w), den = 1. - b * b, h = clamp((w.y - b * dw) / max(den, 1e-3), 0., 1.05), t = max(0., h * b - dw); float k = length(w + d * t - vec3(0., h, 0.));
    return mix(1., smoothstep(.16, .36 + t * .03, k), step(.02, t));
  }
  float manContact(vec3 p, vec3 n, vec3 foot) { vec3 d = p - foot; return 1. - .62 * exp(-dot(d.xz, d.xz) * 7.) * smoothstep(.5, 0., abs(d.y)) * max(0., n.y); }
`;
/** For materials whose light comes from the bake. \`lm\`: lamps and bounce, \`sm\`: sun, already weighted with the angle of the surface. */
export const roomLight = (albedo, gloss) => `
        vec3 gn = normalize(vWN); float turn = clamp(dot(wn, RSUNW) / max(dot(gn, RSUNW), .22), 0., 1.7), sunny = sm * turn * manShadow(vWP, uPlayer);
        reflectedLight.directDiffuse = ${albedo} * RSUNC * sunny * 1.8; reflectedLight.directSpecular = vec3(0.);
        float lmL = dot(lm, vec3(.35, .5, .15)); lm *= .50 + .80 * lmL / (lmL + .42);                     // corners a little deeper, lit places as they are
        reflectedLight.indirectDiffuse = ${albedo} * lm * manContact(vWP, gn, uPlayer) * (1. + .8 * dot(wn - gn, normalize(vec3(-.5, .7, .2))));
        ${gloss ? `float gl = 1. - material.roughness, fre = pow(1. - facing, 5.); vec3 rr = reflect(-wv, wn), hv = normalize(wv + RSUNW);
        vec3 rl = vec3(dot(rr.xz, vec2(${f(c)}, ${f(-s)})), rr.y, dot(rr.xz, vec2(${f(s)}, ${f(c)}))); // what a smooth surface mirrors: the bright window wall, the lamps' warm dark elsewhere
        vec3 env = lm * .55 + vec3(1.5, 1.02, .66) * smoothstep(.55, .95, -rl.x) * smoothstep(-.1, .25, rl.y) * .55;
        reflectedLight.indirectSpecular = env * mix(vec3(.04), alb, metal) * (1. + metal * 2.) * (gl * gl * 2.2 + fre * gl * 5.);
        reflectedLight.directSpecular = RSUNC * sunny * pow(max(dot(wn, hv), 0.), mix(12., 160., gl * gl)) * gl * gl * mix(.5, 2.5, metal);` : ''}`;
