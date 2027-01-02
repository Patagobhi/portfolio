// The Sunset Wheel: rotor, ten cabins that hang level from their pivots, and the lights that run round the rim.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Sphere, SphereGeometry, Vector3 } from 'three';
import { flatten, model } from '../scenes/assets.js';
import { mats, whole } from '../scenes/Place.jsx';
import { moving } from '../scenes/shadows.js';
import { shared, solidMaterial } from '../scenes/materials.js';
import { WHEEL } from '../data/wheel.js';
import { byId } from '../data/locations.js';
import { player } from '../systems/runtime.js';
import { wrist } from '../player/body.js';
import { carry, ride, turn } from './ride.js';

const { n: N, R, hub, rim, floor, seat, bar } = WHEEL, L = byId.wheel, TAU = Math.PI * 2;
/** Bulbs on both rims. The chase runs in the shader, so it costs one draw call and no CPU. */
function bulbs() {
  const M = 40, m = new MeshBasicMaterial({ color: '#ffffff' }), o = new Object3D(), mesh = new InstancedMesh(new SphereGeometry(0.075, 8, 6), m, M * 2);
  m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = 'varying float vI;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvI = float(gl_InstanceID);'); s.fragmentShader = 'varying float vI; uniform float uTime;\n' + s.fragmentShader.replace('#include <color_fragment>', `float a = mod(vI, ${M}.), w = .5 + .5 * sin(a * .628318 - uTime * 1.6); vec3 c = mix(vec3(1., .62, .22), mix(vec3(.25, .85, .9), vec3(1., .35, .7), step(1., mod(a, 2.))), step(3., mod(a, 4.))); diffuseColor.rgb = c * (.7 + 1.9 * w * w);`); };
  for (let i = 0; i < M * 2; i++) { const a = ((i % M) / M) * TAU + TAU / M / 2, z = i < M ? 1 : -1; o.position.set(Math.cos(a) * R, Math.sin(a) * R, z * (rim + 0.12)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); } return mesh;
}
/** All ten cabins in one go: one model, ten places that move, and a colour for each. */
function cabins() {
  const out = [], base = new Color(WHEEL.primer), root = (e, k) => Math.sqrt(new Color(WHEEL.paint[e % WHEEL.paint.length])[k] / base[k]); // vertex colours are square roots, so this factor is one too
  model('wheel', 'cabin').traverse((o) => {
    if (!o.isMesh) return; const glows = o.material.name === 'glow', m = new InstancedMesh(flatten(o), glows ? mats().glow : solidMaterial({ paint: true }), N); m.name = 'cabins';
    if (!glows) m.geometry.setAttribute('iPaint', new InstancedBufferAttribute(Float32Array.from({ length: N * 3 }, (_, i) => root(Math.floor(i / 3), 'rgb'[i % 3])), 3));
    m.instanceMatrix.setUsage(DynamicDrawUsage); m.castShadow = !glows; m.receiveShadow = !glows; m.boundingSphere = new Sphere(new Vector3(0, hub, 0), R + 3); out.push(m);
  });
  return out;
}
export default function Wheel() {
  const place = useRef(), rotor = useRef(), parts = useMemo(() => ({ rotor: whole('wheel', 'rotor'), cabins: cabins(), hang: Array.from({ length: N }, () => new Matrix4()), bulbs: bulbs() }), []);
  const s = useMemo(() => ({ sway: Array(N).fill(0), sv: Array(N).fill(0), v: 0, at: new Matrix4(), seat: new Vector3(), hands: [new Vector3(), new Vector3()], hold: [1, -1].map((m) => wrist([bar.x, floor + bar.y, bar.z], bar.r, [-0.06, -0.36, 0.93], m)) }), []);
  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05), t = clock.elapsedTime; turn(dt); const acc = dt ? (ride.v - s.v) / dt : 0; s.v = ride.v; rotor.current.rotation.z = ride.angle;
    parts.hang.forEach((m, i) => { // a pendulum: the pivot's acceleration and the breeze push it, gravity brings it back
      const a = ride.angle + (i / N) * TAU; s.sv[i] += (-s.sway[i] * 9 - s.sv[i] * 1.5 + acc * Math.sin(a) * R * 0.55 + Math.sin(t * 0.9 + i * 1.7) * 0.07 + (ride.mode === 'board' && i === ride.cabin && ride.t < 0.9 && ride.t > 0.5 ? 0.9 : 0)) * dt; s.sway[i] += s.sv[i] * dt; m.makeRotationZ(s.sway[i]).setPosition(Math.cos(a) * R, hub + Math.sin(a) * R, 0); for (const c of parts.cabins) c.setMatrixAt(i, m);
    });
    for (const c of parts.cabins) c.instanceMatrix.needsUpdate = true;
    if (ride.mode !== 'idle' && ride.mode !== 'call') { place.current.updateWorldMatrix(true, false); const g = s.at.multiplyMatrices(place.current.matrixWorld, parts.hang[ride.cabin]); s.seat.set(0, floor, seat).applyMatrix4(g); s.hold.forEach((v, i) => s.hands[i].copy(v).applyMatrix4(g)); carry(dt, s.seat, s.hands, s.sway[ride.cabin]); }
    const far = Math.hypot(player.x - L.x, player.z - L.z) > 75; parts.bulbs.visible = !far;
  }, -3);
  return (
    <group userData={moving} ref={place} position={[L.x, L.y, L.z]} rotation-y={L.yaw}>
      <group ref={rotor} position-y={hub}><primitive object={parts.rotor} /><primitive object={parts.bulbs} /></group>
      {parts.cabins.map((o, i) => <primitive key={i} object={o} />)}
    </group>
  );
}
