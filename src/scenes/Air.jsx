// What moves in the air: leaves coming off the autumn trees, fireflies over the flowers, gold dust in the sun, and a few birds round the tower.
// Everything is placed by the GPU from a seed and the clock: three draw calls, nothing to do per frame.
import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial, PlaneGeometry } from 'three';
import { shared } from './materials.js';
import { assets } from './assets.js';
import { rng } from '../world/math.js';
import { byId } from '../data/locations.js';
import { useSettings } from '../systems/settings.js';

const LEAF = { crimson: ['#c22e52', '#ff6a6a'], magenta: ['#a93a86', '#ff8bc6'], ember: ['#d5562f', '#ffb04e'] };
const cards = (count, base) => { const g = new InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.instanceCount = count; return g; };
const fade = 'float air = smoothstep(95., 20., distance(w, cameraPosition));';

function leaves(count) {
  const r = rng(610), trees = Object.entries(LEAF).flatMap(([type, tones]) => { const a = assets.ground.instances[type] ?? [], out = []; for (let i = 0; i < a.length; i += 5) out.push([a[i], a[i + 1], a[i + 2], a[i + 4], tones]); return out; });
  const g = cards(count, new PlaneGeometry(0.15, 0.1, 2, 1)), at = [], tone = [], seed = [], c = new Color(), d = new Color();
  for (let i = 0; i < count; i++) { const [x, y, z, s, tones] = trees[i % trees.length], a = r() * 6.283, q = Math.sqrt(r()) * 1.7 * s; at.push(x + Math.cos(a) * q, y, z + Math.sin(a) * q, s * r.range(2.6, 4.2)); c.set(tones[0]).lerp(d.set(tones[1]), r()); tone.push(c.r, c.g, c.b); seed.push(r(), r(), r()); }
  g.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aTone', new InstancedBufferAttribute(new Float32Array(tone), 3)); g.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(seed), 3));
  return [g, new ShaderMaterial({ side: DoubleSide, uniforms: { uTime: shared.uTime },
    vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec3 aTone, aSeed; uniform float uTime; varying vec3 vC; varying vec2 vU;
      mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1, 0, 0, 0, c, s, 0, -s, c); } mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }
      void main() {
        float life = 9. + aSeed.x * 8., t = fract(uTime / life + aSeed.y), fall = min(t / .72, 1.), rest = step(.72, t), T = fall * life * .72, ph = aSeed.z * 6.283;
        float gust = .7 + .5 * sin(uTime * .21 + aAt.x * .05), flutter = 1. - rest;
        vec3 p = position; p.y += abs(p.x) * .35; float spin = mix(T * (1.6 + aSeed.x * 2.) + ph, ph, rest);
        p = ry(spin) * rx(mix(sin(T * 2.3 + ph) * 1.1 + .5, 1.5708, smoothstep(.93, 1., fall))) * p * smoothstep(0., .04, t) * smoothstep(1., .93, t);
        vec3 w = aAt.xyz + vec3(T * .34 * gust + sin(T * 1.5 + ph) * .38, aAt.w * (1. - fall) + .05, T * .2 * gust + cos(T * 1.2 + ph) * .34); ${fade}
        vU = uv; vC = aTone * (.62 + .5 * abs(sin(spin + T * flutter))) * mix(.75, 1., 1. - rest); gl_Position = projectionMatrix * viewMatrix * vec4(w + p * step(.02, air) * smoothstep(1.2, 2.6, distance(w, cameraPosition)), 1.); }`,
    fragmentShader: /* glsl */ `varying vec3 vC; varying vec2 vU;
      void main() { vec2 p = vU * 2. - 1.; float x = p.x * .5 + .5, half_ = x < .1 ? .07 : pow(sin(3.1416 * pow((x - .1) / .9, .72)), .8) * (.86 + .14 * abs(sin(x * 21.))); if (abs(p.y) > half_) discard; // stalk, belly, point and a toothed rim
        float vein = smoothstep(.07, .0, abs(p.y)) + .5 * smoothstep(.16, .0, abs(fract(x * 5. - abs(p.y) * 1.3) - .5)) * step(.1, x); gl_FragColor = vec4(vC * (1. - .22 * vein) * (.82 + .3 * abs(p.y)), 1.); }` })];
}

/** kind 0: a firefly with a home among the flowers. kind 1: dust that travels with the camera. */
function motes(count) {
  const r = rng(88), homes = ['daisyA', 'lupinA', 'lupinB', 'bellsA', 'mushrooms', 'bushTeal'].flatMap((t) => { const a = assets.ground.instances[t] ?? [], out = []; for (let i = 0; i < a.length; i += 5) out.push([a[i], a[i + 1], a[i + 2]]); return out; });
  const p = [], s = []; for (let i = 0; i < count; i++) { const dust = i % 5 > 2; if (dust) p.push(r() * 30, r() * 9, r() * 30); else { const h = homes[Math.floor(r() * homes.length)]; p.push(h[0], h[1] + r.range(0.35, 1.5), h[2]); } s.push(r(), r(), r(), dust ? 1 : 0); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('aSeed', new Float32BufferAttribute(s, 4));
  return [g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime },
    vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uTime; varying vec3 vC;
      void main() { vec3 w = position; float t = uTime, ph = aSeed.x * 6.283, a; vec3 c; float size;
        if (aSeed.w < .5) { w += vec3(sin(t * (.23 + aSeed.y * .2) + ph) * 1.5 + sin(t * .9 + ph * 3.) * .22, sin(t * .5 + ph * 2.) * .4, cos(t * (.19 + aSeed.z * .2) + ph) * 1.5); a = pow(max(0., sin(t * (.7 + aSeed.y * .8) + ph)), 3.); c = mix(vec3(1., .78, .28), vec3(.45, 1., .72), step(.72, aSeed.z)) * 1.7; size = .15; }
        else { w += vec3(t * .22, sin(t * .3 + ph) * .5 + t * .03, t * .1); w = mod(w - cameraPosition, vec3(30., 9., 30.)) - vec3(15., 4., 15.); a = .34 * smoothstep(15., 8., length(w)) * smoothstep(1., 2.5, length(w)) * (.55 + .45 * sin(t * 1.3 + ph)); w += cameraPosition; c = vec3(1., .72, .42); size = .035; }
        vec4 mv = viewMatrix * vec4(w, 1.); vC = c * a * smoothstep(70., 25., -mv.z); gl_PointSize = clamp(size * projectionMatrix[1][1] * 520. / max(.1, -mv.z), 1.5, 26.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (smoothstep(1., 0., d) * .35 + smoothstep(.36, .12, d)), 1.); }' })];
}

function birds(count) {
  const r = rng(12), g = cards(count, new BufferGeometry()), T = byId.tower; // body, two inner wings, two outer wings
  g.setAttribute('position', new Float32BufferAttribute([0, 0, .42, -.09, 0, -.1, .09, 0, -.1, -.09, 0, -.1, 0, .02, -.46, .09, 0, -.1, 0, 0, .16, .62, 0, .06, 0, 0, -.14, .62, 0, .06, 1.24, 0, -.2, .5, 0, -.12, 0, 0, .16, 0, 0, -.14, -.62, 0, .06, -.62, 0, .06, -.5, 0, -.12, -1.24, 0, -.2], 3));
  const s = []; for (let i = 0; i < count; i++) s.push(i < 6 ? 0.03 * i : 0.4 + r() * 0.5, r.range(15, 24) + (i < 6 ? 0 : 14), r.range(24, 30) + (i < 6 ? 0 : 6), r()); g.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(s), 4));
  return [g, new ShaderMaterial({ side: DoubleSide, uniforms: { uTime: shared.uTime },
    vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uTime; varying float vL;
      void main() { float a = aSeed.x * 6.283 + uTime * 3.2 / aSeed.y, beat = smoothstep(-.35, .3, sin(uTime * .5 + aSeed.w * 9.)), f = sin(uTime * (8. + aSeed.w * 2.) + aSeed.w * 20.) * mix(.08, .62, beat) + .14; vec3 p = position; float o = abs(p.x); p.y += o * f + max(0., o - .55) * f * .6; p.x *= 1. - .12 * abs(f);
        p.xy = mat2(.94, .34, -.34, .94) * p.xy; vec3 fwd = vec3(-sin(a), 0., cos(a)), side = vec3(cos(a), 0., sin(a)); vec3 w = vec3(${T.x.toFixed(1)}, aSeed.z + sin(uTime * .2 + aSeed.w * 6.) * 1.6, ${T.z.toFixed(1)}) + side * (aSeed.y + sin(uTime * .13 + aSeed.w * 6.) * 2.5); vL = .5 + .5 * f; gl_Position = projectionMatrix * viewMatrix * vec4(w + (side * p.x + vec3(0., 1., 0.) * p.y + fwd * p.z) * 1.05, 1.); }`,
    fragmentShader: 'varying float vL; void main() { gl_FragColor = vec4(mix(vec3(.13, .08, .24), vec3(.62, .30, .36), vL * .6), 1.); }' })];
}

export default function Air({ amount }) {
  const lean = useSettings((s) => s.lean), n = Math.round(amount * (lean ? 0.3 : 1));
  const set = useMemo(() => ({ leaves: leaves(Math.round(n * 2.6)), motes: motes(Math.round(n * 1.3)), birds: birds(9) }), [n]);
  useEffect(() => () => Object.values(set).forEach(([g, m]) => { g.dispose(); m.dispose(); }), [set]);
  return <group name="air"><mesh geometry={set.leaves[0]} material={set.leaves[1]} frustumCulled={false} /><mesh geometry={set.birds[0]} material={set.birds[1]} frustumCulled={false} /><points geometry={set.motes[0]} material={set.motes[1]} frustumCulled={false} renderOrder={3} /></group>;
}
