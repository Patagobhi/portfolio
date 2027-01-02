import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, MeshLambertMaterial, Vector3 } from 'three';
import { pal } from '../world/palette.js';
import { rng } from '../world/math.js';
import { player } from '../systems/runtime.js';
import { groundGLSL } from './groundGLSL.js';
import { shared } from './materials.js';
import { assets } from './assets.js';
import { ORDER } from './order.js';

const v = (hex) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

/** One draw call of grass that wraps around the camera. Heights and density come from the ground maps on the GPU. */
export default function Grass({ count, patch }) {
  const camera = useThree((s) => s.camera);
  const { geometry, material, uCenter } = useMemo(() => {
    const r = rng(5), pos = [], tip = [], nor = [], idx = [];
    for (let b = 0; b < 4; b++) { // four broad blades to a tuft
      const a = (b / 4) * 6.283 + r() * 1.2, dx = Math.cos(a), dz = Math.sin(a), ox = r.range(-0.13, 0.13), oz = r.range(-0.13, 0.13), w = r.range(0.036, 0.056), h = r.range(0.7, 1.15), lean = r.range(0.1, 0.3), q = pos.length / 3;
      for (const [t, k] of [[0, 1], [0.5, 0.86]]) for (const s of [-1, 1]) { pos.push(ox + dx * w * k * s - dz * lean * t * t, h * t, oz + dz * w * k * s + dx * lean * t * t); tip.push(t); nor.push(-dz * 0.35, 1, dx * 0.35); }
      pos.push(ox - dz * lean, h, oz + dx * lean); tip.push(1); nor.push(-dz * 0.35, 1, dx * 0.35);
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4);
    }
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aTip', new BufferAttribute(new Float32Array(tip), 1)); g.setIndex(idx);
    const off = new Float32Array(count * 4), n = Math.ceil(Math.sqrt(count));
    for (let i = 0; i < count; i++) off.set([((i % n) + r()) / n, (Math.floor(i / n) + r()) / n, r(), r()], i * 4);
    g.setAttribute('aOff', new InstancedBufferAttribute(off, 4)); g.instanceCount = count;
    const uC = { value: new Vector3() }, m = new MeshLambertMaterial({ side: DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uSurf: { value: assets.ground.surfaceTex }, uLampMap: { value: assets.ground.lightTex }, uHeight: { value: assets.ground.heightTex }, uTime: shared.uTime, uLamp: shared.uLamp, uPlayer: shared.uPlayer, uCenter: uC, uDetail: shared.uDetail });
      s.vertexShader = `attribute vec4 aOff; attribute float aTip; uniform sampler2D uHeight; uniform sampler2D uDetail; uniform vec3 uCenter; uniform vec3 uPlayer; uniform float uTime; uniform float uLamp;
        varying float vTip; varying vec3 vG; varying vec3 vLamp; varying float vShade;\n${groundGLSL}\n` + s.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(normal);')
        .replace('#include <begin_vertex>', `
          const float P = ${patch.toFixed(1)};
          vec2 gp = aOff.xy * P; gp += floor((uCenter.xz - gp) / P + .5) * P;
          vec4 sf = texture2D(uSurf, mapUV(gp));
          float far = length(gp - cameraPosition.xz), edge = max(abs(gp.x - uCenter.x), abs(gp.y - uCenter.z)) / (P * .5);
          float size = (.27 + .31 * aOff.z) * (.75 + .5 * sf.a) * smoothstep(.12, .75, sf.b) * smoothstep(1., .78, edge);
          float a = aOff.w * 6.283, ca = cos(a), sa = sin(a);
          vec3 q = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
          q.xz *= 1. + far * .034; q *= vec3(1.15, 1., 1.15) * size;
          float gust = texture2D(uDetail, gp * .012 + vec2(uTime * .021, uTime * .013)).g;
          float sway = sin(uTime * 1.9 + gp.x * .6 + gp.y * .4 + aOff.z * 3.) * .05 + (gust - .42) * .85;
          float t2 = aTip * aTip;
          q.xz += vec2(.85, .5) * sway * t2 * size * 1.3;
          vec2 away = gp - uPlayer.xz; float pd = length(away);
          float push = smoothstep(1.05, .15, pd) * step(abs(uPlayer.y - texture2D(uHeight, mapUV(gp)).r), 1.);
          q.xz += away / max(pd, .05) * push * t2 * .42; q.y *= 1. - push * .55 * aTip;
          vec3 transformed = vec3(gp.x, texture2D(uHeight, mapUV(gp)).r - .03, gp.y) + q;
          vTip = aTip; vShade = sf.g; vec2 dn = gp * .045;
          vG = turf(gp, sf.a, texture2D(uDetail, dn).g * .6 + .4 * aOff.z); vLamp = lampAt(gp);
          vG *= .85 + .3 * aOff.w; vG = mix(vG, vG * vec3(.9, 1.1, 1.3), smoothstep(.45, .75, gust) * .6);`);
      s.fragmentShader = `varying float vTip; varying vec3 vG; varying vec3 vLamp; varying float vShade; uniform float uLamp;\n` + s.fragmentShader
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <color_fragment>', `diffuseColor.rgb = mix(vG * .52, mix(vG, ${v(pal.grassTip)}, .5) * 1.12, smoothstep(.05, 1., vTip));`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vLamp * diffuseColor.rgb * uLamp * (.5 + vTip) * 1.05;')
        .replace('#include <aomap_fragment>', 'float ao = vShade * mix(.55, 1., vTip); reflectedLight.indirectDiffuse *= mix(vec3(.22, .16, .36), vec3(1.), ao); reflectedLight.directDiffuse *= mix(.4, 1., ao);');
    };
    m.customProgramCacheKey = () => `grass-${patch}`;
    return { geometry: g, material: m, uCenter: uC };
  }, [count, patch]);

  const dir = useMemo(() => new Vector3(), []);
  useFrame(() => {
    camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
    uCenter.value.copy(camera.position).addScaledVector(dir, patch * 0.4);
    shared.uPlayer.value = [player.x, player.y, player.z];
  });
  return <mesh name="grass" geometry={geometry} material={material} frustumCulled={false} renderOrder={ORDER.grass} receiveShadow />;
}
