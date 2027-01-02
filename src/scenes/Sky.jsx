import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { DISC, fullSkyGLSL, skyGLSL } from './atmosphere.js';
import { shared } from './materials.js';
import { textures } from './surface.js';
import { rng } from '../world/math.js';
import { ORDER } from './order.js';

// Every cloud here was computed as a real volume (tools/sky). The browser only mixes light into the finished pictures, so the sky costs the same on every machine.
export const tiles = (name, of, n) => /* glsl */ `uniform sampler2D ${name}; float ${of}(float k, vec2 p) { return texture2D(${name}, vec2(p.x, (k + clamp(p.y, .002, .998)) / ${n}.)).r; }`;
export const skyPack = skyGLSL + fullSkyGLSL(`${tiles('uClouds', 'skyTile', 4)} vec4 tapClouds(vec2 p) { return vec4(skyTile(0., p), skyTile(1., p), skyTile(2., p), skyTile(3., p)); }`);
export const grain = 'float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }';
export const disc = `vec3(${DISC.toArray().map((v) => v.toFixed(4)).join(', ')})`;
const sway = 'float drift(float t) { return .0036 * sin(t * .0105); }'; // the far clouds move about as fast as they do outdoors

function Dome() {
  const ref = useRef(), camera = useThree((s) => s.camera);
  const mat = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { uTime: shared.uTime, uClouds: textures.clouds },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform float uTime; ${skyPack} ${grain} ${sway}
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main() {
        vec3 d = normalize(vD), c = fullSky(d, drift(uTime));
        if (d.y > .34) { vec2 sp = d.xz / (d.y + .35) * 60.; float st = step(.985, h21(floor(sp))) * smoothstep(.35, 0., length(fract(sp) - .5)); c += st * smoothstep(.35, .8, d.y) * (1. - cloudAt(d, drift(uTime)).a) * (.5 + .5 * sin(uTime + h21(floor(sp)) * 90.)) * .7; }
        gl_FragColor = vec4(c * (1. + grain(gl_FragCoord.xy) * .018), 1.);
      }`,
  }), []);
  useFrame(() => ref.current.position.copy(camera.position));
  return <mesh name="dome" ref={ref} material={mat} frustumCulled={false} renderOrder={ORDER.sky}><sphereGeometry args={[700, 40, 24]} /></mesh>;
}

/** The world floats on this: a relief of billows with its own light and shade, close rings fine, far rings coarse. */
function CloudSea({ detail }) {
  const mesh = useMemo(() => {
    const around = Math.round(150 * detail), rings = Math.round(56 * detail), pos = [], index = [];
    for (let j = 0; j <= rings; j++) { const r = 8 + 690 * (j / rings) ** 1.9; for (let i = 0; i <= around; i++) { const a = (i / around) * 6.28318 + (j % 2) * (3.14159 / around); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index);
    return { g, mat: new ShaderMaterial({
      uniforms: { uTime: shared.uTime, uSea: textures.sea, uClouds: textures.clouds }, transparent: true,
      vertexShader: /* glsl */ `varying vec3 vW; varying vec2 vP; varying float vH; uniform float uTime; ${tiles('uSea', 'seaTile', 3)}
        float tile(float k, vec2 p) { return seaTile(k, vec2(p.x, fract(p.y))); }
        void main() { vec3 p = position; vP = (p.xz + vec2(uTime * .55, uTime * .16)) / 430.; float r = length(p.xz), a = tile(0., vP), b = tile(0., vP * .43 + .31); vH = a; p.y += (a - .5) * 28. + (b - .5) * 13. * smoothstep(50., 180., r) - r * r * .000012; vW = (modelMatrix * vec4(p, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vW; varying vec2 vP; varying float vH; uniform float uTime; ${skyPack} ${tiles('uSea', 'seaTile', 3)} ${grain}
        float tile(float k, vec2 p) { return seaTile(k, vec2(p.x, fract(p.y))); }
        void main() {
          vec3 ray = vW - cameraPosition; float dist = length(ray); vec3 d = ray / dist; float s = dot(d, ${disc}), h = tile(0., vP), lit = tile(1., vP), open = tile(2., vP), b = tile(1., vP * .43 + .31);
          lit = clamp(lit * mix(.74, 1.1, b), 0., 1.); open = clamp(open * mix(.62, 1.1, h), 0., 1.);
          vec3 c = cloudLight(lit * .96, open * .92, .55, s, .6), far = skyColor(normalize(vec3(d.x, .018, d.z))) + sunAir(max(dot(normalize(vec3(d.x, .03, d.z)), ${disc}), 0.)) * .8;
          c = mix(c, far, 1. - exp(-pow(dist / 290., 1.7)));
          gl_FragColor = vec4(c * (1. + grain(gl_FragCoord.xy) * .018), smoothstep(690., 560., length(vW.xz)));
        }`,
    }) };
  }, [detail]);
  return <mesh name="sea" geometry={mesh.g} material={mesh.mat} position-y={-33} renderOrder={-5} frustumCulled={false} />;
}

/** Banks that drift round the island between it and the far sky. Each picture holds the light from five sides; the shader weighs them by where the sun stands from there. */
function Banks({ count }) {
  const mesh = useMemo(() => {
    const r = rng(31), g = new PlaneGeometry(1, 1), seed = new Float32Array(count * 2);
    const mat = new ShaderMaterial({
      uniforms: { uTime: shared.uTime, uBanks: textures.banks, uClouds: textures.clouds }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `attribute vec2 aSeed; varying vec2 vU; varying vec3 vD; varying vec3 vL; varying float vK; uniform float uTime;
        void main() { vec3 c = instanceMatrix[3].xyz; float a = uTime * .0011 * (.6 + aSeed.x); c.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * c.xz; c.y += sin(uTime * .05 + aSeed.x * 40.) * .8;
          vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); vec3 to = normalize(c - cameraPosition), side = normalize(cross(to, vec3(0., 1., 0.))), up = cross(side, to);
          float flip = fract(aSeed.x * 7.3) < .5 ? -1. : 1.; vec3 w = c + side * position.x * s.x + up * (position.y + .32) * s.y; vU = vec2(position.x * flip + .5, .5 - position.y); vK = aSeed.y; vD = w - cameraPosition; vL = vec3(dot(${disc}, side) * flip, dot(${disc}, up), -dot(${disc}, to));
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); vec4 near = projectionMatrix * viewMatrix * vec4(w - to * 34., 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`,              // drawn as if a little nearer, so a slope behind never cuts a flat edge into it
      fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vD; varying vec3 vL; varying float vK; uniform float uTime; ${skyPack} ${tiles('uBanks', 'bankTile', 6)} ${grain}
        void main() { vec2 p = (vec2(mod(floor(vK + .5), 4.), floor((vK + .5) / 4.)) + clamp(vU, .004, .996)) / vec2(4., 2.); float a = bankTile(5., p); if (a < .01) discard; vec3 w = vL * vL;
          float side = vL.x > 0. ? bankTile(1., p) : bankTile(0., p), top = bankTile(2., p), depth = vL.z > 0. ? bankTile(3., p) : bankTile(4., p), lit = side * w.x + top * w.y + depth * w.z; vec3 d = normalize(vD); float dist = length(vD), s = dot(d, ${disc});
          vec3 c = cloudLight(lit, top, a, s, .8), far = skyColor(normalize(vec3(d.x, .03, d.z))) + sunAir(max(s, 0.)) * .5; c = mix(c, far, 1. - exp(-pow(dist / 260., 1.6)));
          a = smoothstep(.02, .9, a) * smoothstep(0., .22, 1. - vU.y); gl_FragColor = vec4(c * (1. + grain(gl_FragCoord.xy) * .018), a * .96); }`,
    });
    const m = new InstancedMesh(g, mat, count), q = new Matrix4(), p = new Vector3();
    for (let i = 0; i < count; i++) { const a = (i / count) * 6.283 + r() * 0.35, d = r.range(118, 196), w = r.range(70, 150) * (d / 220); seed[i * 2] = r(); seed[i * 2 + 1] = Math.floor(r() * 8); p.set(Math.cos(a) * d, r.range(-36, -24), Math.sin(a) * d); q.makeScale(w, w * 0.5, 1).setPosition(p); m.setMatrixAt(i, q); }
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 2)); m.frustumCulled = false; m.renderOrder = -4;
    return m;
  }, [count]);
  return <primitive name="puffs" object={mesh} />;
}

export default function Sky({ clouds, pbr = true }) {
  return <><Dome /><CloudSea detail={pbr ? 1 : 0.7} /><Banks count={clouds} /></>;
}
