import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, InstancedBufferAttribute, PlaneGeometry, ShaderMaterial, InstancedMesh, Matrix4, Vector3 } from 'three';
import { skyGLSL, GLOW } from './atmosphere.js';
import { shared } from './materials.js';
import { rng } from '../world/math.js';

const noiseGLSL = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ns(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;

function Dome() {
  const ref = useRef(), camera = useThree((s) => s.camera);
  const mat = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { uTime: shared.uTime },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform float uTime; ${skyGLSL} ${noiseGLSL}
      void main() {
        vec3 d = normalize(vD); vec3 c = skyColor(d);
        float s = max(dot(d, normalize(vec3(${GLOW.toArray().join(',')}))), 0.);
        c += vec3(1., .55, .25) * (pow(s, 6.) * .28 + pow(s, 60.) * .5);
        // long painted cloud banks, lit from below by the sunset
        vec2 q = vec2(atan(d.x, -d.z) * 2.2, d.y * 7.5);
        float drift = uTime * .004, n = fbm(q * vec2(1., 1.5) + vec2(drift, 0.)), n2 = fbm(q * vec2(1.05, 1.5) + vec2(drift, -.16));
        float band = smoothstep(.02, .10, d.y) * smoothstep(.62, .22, d.y);
        float cl = smoothstep(.50, .74, n) * band, lit = clamp((n - n2) * 5. + .45, 0., 1.);
        vec3 cc = mix(vec3(.30, .13, .42), mix(vec3(.95, .42, .48), vec3(1., .66, .38), s), lit);
        c = mix(c, cc, cl * .82);
        vec2 sp = d.xz / (abs(d.y) + .35) * 60.; float st = step(.985, h21(floor(sp))) * smoothstep(.35, 0., length(fract(sp) - .5));
        c += st * smoothstep(.35, .8, d.y) * (1. - cl) * (.5 + .5 * sin(uTime + h21(floor(sp)) * 90.)) * .8;
        gl_FragColor = vec4(c, 1.);
      }`,
  }), []);
  useFrame(() => ref.current.position.copy(camera.position));
  return <mesh name="dome" ref={ref} material={mat} frustumCulled={false} renderOrder={-10}><sphereGeometry args={[700, 40, 24]} /></mesh>;
}

/** The world floats on this. */
function CloudSea() {
  const mat = useMemo(() => new ShaderMaterial({
    uniforms: { uTime: shared.uTime }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `varying vec3 vW; uniform float uTime; ${skyGLSL} ${noiseGLSL}
      void main() {
        vec2 p = vW.xz * .012 + uTime * .006; float a = fbm(p), n = fbm(p * 2. + a * 1.7), e = fbm(p * 2. + a * 1.7 + vec2(-.12, -.07));
        vec3 ray = vW - cameraPosition; float dist = length(ray); vec3 d = ray / dist;
        float lit = clamp((n - e) * 4.5 + .5, 0., 1.);
        vec3 c = mix(vec3(.27, .17, .52), vec3(1., .60, .52), lit * .75 + n * .25); c = mix(c, vec3(1., .80, .62), smoothstep(.62, .95, n) * .5);
        c = mix(c, skyColor(vec3(d.x, .012, d.z)), smoothstep(120., 520., dist));
        gl_FragColor = vec4(c, smoothstep(690., 560., dist));
      }`,
  }), []);
  return <mesh name="sea" material={mat} position-y={-32} rotation-x={-Math.PI / 2} renderOrder={-5}><circleGeometry args={[690, 64]} /></mesh>;
}

function Puffs({ count }) {
  const mesh = useMemo(() => {
    const r = rng(31), g = new PlaneGeometry(1, 1), seed = new Float32Array(count);
    const mat = new ShaderMaterial({
      uniforms: { uTime: shared.uTime }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `attribute float aSeed; varying vec2 vU; varying float vS; varying vec3 vD; uniform float uTime;
        void main() { vU = uv; vS = aSeed; vec3 c = instanceMatrix[3].xyz; float a = uTime * .0025 * (1. + aSeed); c.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * c.xz;
          vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += position.xy * s; vD = c - cameraPosition; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `varying vec2 vU; varying float vS; varying vec3 vD; uniform float uTime; ${skyGLSL} ${noiseGLSL}
        void main() { vec2 p = vU - .5; float n = fbm(vU * vec2(4.2, 2.6) + vS * 40. + uTime * .012), m = fbm(vU * vec2(4.2, 2.6) + vS * 40. + uTime * .012 + vec2(.10, -.13));
          float a = smoothstep(.5, .08, length(p * vec2(1., 1.25)) + (.5 - n) * .55); a *= smoothstep(0., .3, vU.y);
          float lit = clamp((n - m) * 3.6 + .42 + p.y * .9, 0., 1.); float s = max(dot(normalize(vD), normalize(vec3(${GLOW.toArray().join(',')}))), 0.);
          vec3 c = mix(vec3(.42, .27, .66), mix(vec3(1., .67, .68), vec3(1., .74, .50), s), lit); c = mix(c, skyColor(normalize(vec3(vD.x, 8., vD.z))), .28);
          gl_FragColor = vec4(c, a * .82); }`,
    });
    const m = new InstancedMesh(g, mat, count), q = new Matrix4(), p = new Vector3();
    for (let i = 0; i < count; i++) { const a = (i / count) * 6.283 + r() * 0.3, d = r.range(95, 215), w = r.range(40, 95); seed[i] = r(); p.set(Math.cos(a) * d, r.range(-24, 6) + (i % 4 === 0 ? 26 : 0), Math.sin(a) * d); q.makeScale(w, w * r.range(0.34, 0.5), 1).setPosition(p); m.setMatrixAt(i, q); }
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 1)); m.frustumCulled = false; m.renderOrder = 2;
    return m;
  }, [count]);
  return <primitive name="puffs" object={mesh} />;
}

export default function Sky({ clouds }) {
  return <><Dome /><CloudSea /><Puffs count={clouds} /></>;
}
