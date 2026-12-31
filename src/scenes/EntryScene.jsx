// The controller and everything floating around it. Modelled in Blender (tools/blender/05_entry_objects.py).
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Color, NeutralToneMapping, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { asset } from '../systems/asset.js';

// x and y are fractions of the visible half-width and half-height at that depth, so the ring of objects fits any screen.
// Below the copy and behind the name stay clear. `tall` is the position on portrait screens (null hides it).
const THINGS = [
  { n: 'cartridge', at: [-0.80, 0.66, 0.6], tall: [-0.76, 0.43, -0.5], s: 0.62, r: [0.25, 0.5, 0.24], spin: 0.16 },
  { n: 'world', at: [0.79, 0.58, 0.2], tall: [0.74, 0.44, -0.5], s: 0.78, r: [0.32, -0.4, -0.06], spin: 0.26 },
  { n: 'hero', at: [-0.63, -0.60, 1.0], tall: [-0.80, -0.54, 0], s: 0.68, r: [0.05, 0.5, -0.14], spin: 0 },
  { n: 'gear', at: [0.92, -0.18, 0.4], tall: [0.86, 0.06, -1], s: 0.66, r: [0.3, -0.55, 0], spin: 0, roll: 0.4 },
  { n: 'button', at: [-0.88, -0.22, 0.8], tall: [-0.86, 0.06, -1], s: 0.62, r: [-0.2, 0.62, 0.2], spin: 0 },
  { n: 'cube', at: [0.60, -0.66, 1.1], tall: [0.80, -0.55, 0], s: 0.62, r: [0.5, 0.6, 0.1], spin: 0.5 },
  { n: 'star8', at: [0.36, 0.80, -0.6], tall: null, s: 0.62, r: [0.1, -0.5, 0.2], spin: 0.55 },
  { n: 'heart', at: [-0.36, 0.84, -1.2], tall: null, s: 0.66, r: [0.1, 0.5, -0.16], spin: 0.4 },
  { n: 'dpad', at: [0.86, -0.72, -0.8], tall: null, s: 0.66, r: [-0.4, -0.5, 0.4], spin: 0.2 },
  { n: 'coin', at: [-0.88, -0.74, -0.6], tall: null, s: 0.66, r: [0.1, 0, 0.12], spin: 1.1 },
  { n: 'star8', at: [-0.58, 0.40, -4.5], tall: null, s: 0.5, r: [0, 0.6, 0.4], spin: 0.4 }, { n: 'coin', at: [0.55, 0.36, -5], tall: null, s: 0.6, r: [0.2, 0, 0.3], spin: 0.9 },
  { n: 'cube', at: [-0.30, -0.42, -6], tall: null, s: 0.6, r: [0.3, 0.2, 0.5], spin: 0.4 }, { n: 'heart', at: [0.40, -0.42, -6.5], tall: null, s: 0.7, r: [0, -0.4, 0.3], spin: 0.3 },
];
const ease = (t) => t * t * (3 - 2 * t);

function Thing({ node, d, i, control, still }) {
  const ref = useRef(), { camera, size } = useThree(), object = useMemo(() => node.clone(), [node]);
  useFrame(({ clock }) => {
    const tall = size.height > size.width, at = tall ? d.tall : d.at, g = ref.current; g.visible = !!at; if (!at) return;
    const t = still ? i : clock.elapsedTime, hh = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - at[2]), hw = hh * camera.aspect, f = control.fly, near = 1 / (1 + Math.max(0, -at[2]) * 0.22), a = Math.atan2(at[1], at[0]);
    const inn = ease(Math.min(1, Math.max(0, (control.in * 1.7 - i * 0.05)))), out = f * f * (5 + (i % 4) * 2.2), q = 1.35 - inn * 0.35;
    g.position.set(at[0] * hw * q + control.sx * 0.34 * near + Math.cos(a) * out, at[1] * hh * q - control.sy * 0.24 * near + Math.sin(t * (0.5 + (i % 5) * 0.09) + i * 1.9) * 0.12 + Math.sin(a) * out, at[2] + f * f * 5.5);
    g.rotation.set(d.r[0] + Math.sin(t * 0.43 + i) * 0.14 + control.sy * 0.1 + f * 3, d.r[1] + t * (d.spin ?? 0) + Math.sin(t * 0.37 + i * 2) * 0.16 + control.sx * 0.14 + f * 4, d.r[2] + t * (d.roll ?? 0) + Math.sin(t * 0.31 + i) * 0.08); g.scale.setScalar(d.s * inn * (tall ? 0.62 : 1));
  });
  return <group ref={ref}><primitive object={object} /></group>;
}

function Controller({ node, control, still }) {
  const ref = useRef(), { size, camera } = useThree();
  useFrame(({ clock }) => {
    const t = still ? 0 : clock.elapsedTime, f = control.fly, e = ease(f), tall = size.height > size.width, hh = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z, inn = ease(Math.min(1, control.in * 1.25)), g = ref.current;
    const fit = Math.min(0.94, (hh * camera.aspect * (tall ? 1.3 : 0.56)) / 3.3); g.scale.setScalar(fit * (0.6 + 0.4 * inn) * (1 + e * 1.1 + Math.max(0, f - 0.55) ** 2 * 26));
    g.position.set(control.sx * 0.16, hh * (tall ? 0.2 : 0.13) + Math.sin(t * 0.8) * 0.09 - control.sy * 0.1 - (1 - inn) * 0.7 - e * hh * 0.1, f * 1.2);
    g.rotation.set(-0.34 + Math.sin(t * 0.53) * 0.07 + control.sy * 0.16 + e * 0.34, (-0.42 + Math.sin(t * 0.34) * 0.3 + control.sx * 0.34) * (1 - e) + (1 - inn) * -1.6 + e * Math.PI * 2, 0.1 * (1 - e) + Math.sin(t * 0.41) * 0.04);
  });
  return <group ref={ref}><primitive object={node} /></group>;
}

const COLORS = ['#ffb52e', '#ff6f47', '#25c9e0', '#ff5fae', '#7f8cff', '#8fdc4a', '#ffffff', '#ffffff'];
/** Loose pixels: one instanced mesh, drifting upward. */
function Pixels({ control, still, n = 110 }) {
  const ref = useRef(), o = useMemo(() => new Object3D(), []), seeds = useMemo(() => Array.from({ length: n }, () => Array.from({ length: 6 }, Math.random)), [n]);
  useLayoutEffect(() => { const c = new Color(); seeds.forEach((s, i) => ref.current.setColorAt(i, c.set(COLORS[i % COLORS.length]))); ref.current.instanceColor.needsUpdate = true; }, [seeds]);
  useFrame(({ clock, camera }) => {
    const t = still ? 0 : clock.elapsedTime, f = control.fly, size = camera.aspect < 1 ? 0.5 : 1;
    seeds.forEach((s, i) => { const z = -6 + s[2] * 9, hh = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - z) * 1.1, x = (s[0] * 2 - 1) * hh * camera.aspect, y = (((s[1] + t * (0.006 + s[3] * 0.012)) % 1) * 2 - 1) * hh, k = 1 + f * f * (3 + s[4] * 4); o.position.set((x + Math.sin(t * 0.3 + s[4] * 9) * 0.18) * k + control.sx * 0.1 * (z + 7) * 0.3, y * k - control.sy * 0.08 * (z + 7) * 0.3, z + f * f * 6); o.rotation.set(t * 0.3 * s[3] + s[4] * 6, t * 0.4 * s[5] + s[3] * 6, 0); o.scale.setScalar((0.025 + s[5] ** 3 * 0.075) * control.in * size); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[null, null, n]} frustumCulled={false}><boxGeometry /><meshStandardMaterial roughness={0.35} /></instancedMesh>;
}

function Stage({ control, onReady }) {
  const gltf = useLoader(GLTFLoader, asset('/models/entry.glb'), (l) => l.setMeshoptDecoder(MeshoptDecoder)), still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []), key = useRef();
  // Work from a copy: mounting an object takes it out of the loaded (and cached) scene.
  const nodes = useMemo(() => Object.fromEntries(gltf.scene.children.map((c) => [c.name, c.clone()])), [gltf]);
  useEffect(() => { requestAnimationFrame(onReady); }, [onReady]);
  useFrame(({ camera, clock }, dt) => {
    const k = 1 - Math.exp(-3.2 * Math.min(dt, 0.05)), t = still ? 0 : clock.elapsedTime; control.sx += (control.mx - control.sx) * k; control.sy += (control.my - control.sy) * k;
    camera.position.x = Math.sin(t * 0.21) * 0.16 + control.sx * 0.2; camera.position.y = Math.cos(t * 0.17) * 0.1 - control.sy * 0.12; camera.lookAt(0, 0, 0);
    key.current.position.set(4 + Math.sin(t * 0.5) * 3, 5, 6 + Math.cos(t * 0.4) * 1.5); key.current.intensity = 2.1 + Math.sin(t * 0.7) * 0.4;
  });
  return (
    <>
      <fog attach="fog" args={['#f5f1ff', 9.5, 19]} />
      <directionalLight ref={key} color="#fff0dc" /><directionalLight position={[-6, -2, 4]} intensity={0.9} color="#a9b8ff" /><ambientLight intensity={0.55} />
      <Environment resolution={128} frames={1}><color attach="background" args={['#dfe3ff']} /><Lightformer intensity={5} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[9, 5, 1]} /><Lightformer intensity={2.4} color="#ffd9c2" position={[6, 1, 3]} rotation-y={-1.2} scale={[4, 6, 1]} /><Lightformer intensity={2.2} color="#c4d4ff" position={[-6, 0, 3]} rotation-y={1.2} scale={[4, 6, 1]} /><Lightformer intensity={0.8} color="#5a4fb0" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[10, 8, 1]} /></Environment>
      <Controller node={nodes.controller} control={control} still={still} />
      {THINGS.map((d, i) => <Thing key={i} i={i} d={d} node={nodes[d.n]} control={control} still={still} />)}
      <Pixels control={control} still={still} />
    </>
  );
}
export default function EntryScene({ control, onReady }) {
  return <Canvas className="entry__stage" flat={false} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }} dpr={[1, 1.75]} camera={{ fov: 34, position: [0, 0, 9.5], near: 0.1, far: 60 }}><Suspense fallback={null}><Stage control={control} onReady={onReady} /></Suspense></Canvas>;
}
