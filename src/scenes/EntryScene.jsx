// The controller and everything floating around it. Modelled in Blender (tools/blender/05_entry_objects.py and 07_controller.py).
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Color, Euler, Group, MeshPhysicalMaterial, NeutralToneMapping, Object3D, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { asset } from '../systems/asset.js';
import { calm } from '../systems/settings.js';

// x and y are fractions of the visible half-width and half-height at that depth, so the ring of objects fits any screen.
// Below the copy and behind the name stay clear. `tall` is the position on portrait screens (null hides it).
const THINGS = [
  { n: 'cartridge', at: [-0.80, 0.66, 0.6], tall: [-0.76, 0.43, -0.5], s: 0.62, r: [0.25, 0.5, 0.24], spin: 0.16 },
  { n: 'world', at: [0.79, 0.62, 0.2], tall: [0.74, 0.44, -0.5], s: 0.74, r: [0.32, -0.4, -0.06], spin: 0.26 },
  { n: 'hero', at: [-0.63, -0.62, 1.0], tall: [-0.80, -0.54, 0], s: 0.66, r: [0.05, 0.5, -0.14], spin: 0 },
  { n: 'planet', at: [0.90, -0.24, 0.4], tall: [0.84, 0.06, -1], s: 0.78, r: [0.25, 0, -0.2], spin: 0.22 },
  { n: 'button', at: [-0.89, -0.26, 0.8], tall: [-0.86, 0.06, -1], s: 0.60, r: [-0.2, 0.62, 0.2], spin: 0 },
  { n: 'cube', at: [0.60, -0.68, 1.1], tall: [0.80, -0.55, 0], s: 0.60, r: [0.5, 0.6, 0.1], spin: 0.5 },
  { n: 'star8', at: [0.37, 0.80, -0.6], tall: null, s: 0.56, r: [0.1, -0.5, 0.2], spin: 0.55 },
  { n: 'heart', at: [-0.37, 0.83, -1.2], tall: null, s: 0.62, r: [0.1, 0.5, -0.16], spin: 0.4 },
  { n: 'coin', at: [-0.90, -0.78, -0.6], tall: null, s: 0.62, r: [0.1, 0, 0.12], spin: 1.1 },
  { n: 'shard', at: [0.90, -0.76, -0.6], tall: [0.50, 0.60, -1], s: 0.70, r: [0.2, 0, -0.4], spin: 0.5 }, { n: 'shard', at: [-0.50, -0.26, -2.6], tall: [-0.52, -0.42, -1.6], s: 0.52, r: [0.5, 0, 0.7], spin: 0.7 }, { n: 'shard', at: [0.47, 0.24, -3], tall: null, s: 0.42, r: [-0.3, 0, 0.3], spin: -0.6 },
  { n: 'star8', at: [-0.58, 0.44, -4.5], tall: null, s: 0.42, r: [0, 0.6, 0.4], spin: 0.4 }, { n: 'cube', at: [0.36, -0.44, -5.5], tall: null, s: 0.5, r: [0.3, 0.2, 0.5], spin: 0.4 },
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

/** The sculpted controller. Come close and it wakes up: it leans to you, the sticks follow the pointer, the lights rise, the buttons ripple. */
function Controller({ nodes, control, still }) {
  const ref = useRef(), glow = useRef(), { size, camera } = useThree();
  const { root, part, rest, leds, buttons } = useMemo(() => {
    const root = new Group(), part = {}, rest = {}, leds = [], buttons = [];
    for (const n of PARTS) { const o = nodes[n]; if (!o) continue; root.add(o); part[n] = o; rest[n] = { p: o.position.clone(), q: o.quaternion.clone(), up: new Vector3(0, 0, 1).applyQuaternion(o.quaternion) }; }
    root.traverse((o) => { if (!o.isMesh) return; const m = o.material, name = m.name.replace('C_', ''); if (['shell', 'cream', 'amber', 'coral', 'cyan', 'magenta'].includes(name)) { o.material = new MeshPhysicalMaterial({ color: m.color, roughness: name === 'shell' ? 0.42 : 0.3, clearcoat: name === 'shell' ? 0.75 : 1, clearcoatRoughness: 0.16, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity }); if (/^(amber|coral|cyan|magenta)$/.test(name)) buttons.push(o.material); } else if (name === 'led' || name === 'lamp') { o.material = m.clone(); leds.push([o.material, m.emissiveIntensity]); } });
    return { root, part, rest, leds, buttons };
  }, [nodes]);
  const q = useMemo(() => new Quaternion(), []), e3 = useMemo(() => new Euler(), []);
  useFrame(({ clock }, dt) => {
    const t = still ? 0 : clock.elapsedTime, f = control.fly, e = ease(f), tall = size.height > size.width, hh = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z, inn = ease(Math.min(1, control.in * 1.25)), g = ref.current;
    const cy = tall ? 0.18 : 0.11, near = Math.max(0, 1 - Math.hypot((control.mx - 0) * camera.aspect, control.my + cy) / 0.95), h = (control.hover += ((f ? 1 : near ** 0.7) - control.hover) * (1 - Math.exp(-5 * dt)));
    const fit = Math.min(0.98, (hh * camera.aspect * (tall ? 1.36 : 0.58)) / 3.4); g.scale.setScalar(fit * (0.6 + 0.4 * inn) * (1 + h * 0.035) * (1 + e * 1.1 + Math.max(0, f - 0.55) ** 2 * 26));
    g.position.set(control.sx * 0.16, hh * cy + 0.12 + Math.sin(t * 0.8) * 0.08 - control.sy * 0.1 - (1 - inn) * 0.7 - e * hh * 0.1, f * 1.2 + h * 0.18);
    g.rotation.set(-0.30 + Math.sin(t * 0.53) * 0.06 + control.sy * (0.16 + h * 0.22) + e * 0.34, (-0.30 + Math.sin(t * 0.34) * 0.24 * (1 - h * 0.7) + control.sx * (0.34 + h * 0.4)) * (1 - e) + (1 - inn) * -1.6 + e * Math.PI * 2, (0.08 * (1 - e) + Math.sin(t * 0.41) * 0.04) * (1 - h * 0.6));
    for (const [n, k] of [['stickL', 0], ['stickR', 2.1]]) if (part[n]) part[n].quaternion.copy(rest[n].q).multiply(q.setFromEuler(e3.set((control.sy * 0.36 + Math.sin(t * 0.9 + k) * 0.06) * (0.35 + h), (control.sx * 0.36 + Math.cos(t * 0.7 + k) * 0.06) * (0.35 + h), 0)));
    for (let i = 0; i < 4; i++) { const n = `btn${i}`, press = Math.max(0, Math.sin(t * 2.6 - i * 0.9)) ** 14 * (0.35 + h * 0.65); if (part[n]) part[n].position.copy(rest[n].p).addScaledVector(rest[n].up, -0.045 * press); }
    for (const [n, k] of [['trigL', 0], ['trigR', 1.6]]) if (part[n]) part[n].position.copy(rest[n].p).setY(rest[n].p.y - Math.max(0, Math.sin(t * 1.3 + k)) ** 10 * 0.035 * h);
    const beat = 0.72 + 0.28 * Math.sin(t * 1.9); for (const [m, base] of leds) m.emissiveIntensity = base * (0.45 + 0.3 * beat + h * 0.75 + e * 2); for (const m of buttons) m.emissiveIntensity = 0.16 + h * 0.3 + e;
    glow.current.intensity = 1.5 + h * 9 + e * 20;
  });
  return <group ref={ref}><primitive object={root} /><pointLight ref={glow} position={[0, 0.5, 1.7]} color="#ffe2b0" distance={6} /></group>;
}
const PARTS = ['controller', 'ledL', 'ledR', 'players', 'dpad', 'btn0', 'btn1', 'btn2', 'btn3', 'stickL', 'stickR', 'trigL', 'trigR'];

const COLORS = ['#ffb52e', '#ff8a45', '#35d6e6', '#f05fb8', '#1f9c93', '#ffd98a', '#ffffff', '#ffffff'];
/** Loose pixels: one instanced mesh, drifting upward. */
function Pixels({ control, still, n = 80 }) {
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
  const gltf = useLoader(GLTFLoader, asset('/models/entry.glb'), (l) => l.setMeshoptDecoder(MeshoptDecoder)), still = useMemo(() => calm(), []), key = useRef();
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
      <fog attach="fog" args={['#fbf6ee', 9.8, 19]} />
      <directionalLight ref={key} color="#fff0dc" /><directionalLight position={[-6, -2, 4]} intensity={0.9} color="#a9b8ff" /><ambientLight intensity={0.55} />
      <Environment resolution={128} frames={1}><color attach="background" args={['#dfe3ff']} /><Lightformer intensity={5} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[9, 5, 1]} /><Lightformer intensity={2.4} color="#ffd9c2" position={[6, 1, 3]} rotation-y={-1.2} scale={[4, 6, 1]} /><Lightformer intensity={2.2} color="#c4d4ff" position={[-6, 0, 3]} rotation-y={1.2} scale={[4, 6, 1]} /><Lightformer intensity={0.8} color="#5a4fb0" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[10, 8, 1]} /></Environment>
      <Controller nodes={nodes} control={control} still={still} />
      {THINGS.map((d, i) => <Thing key={i} i={i} d={d} node={nodes[d.n]} control={control} still={still} />)}
      <Pixels control={control} still={still} />
    </>
  );
}
export default function EntryScene({ control, onReady }) {
  return <Canvas className="entry__stage" flat={false} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }} dpr={[1, 1.75]} camera={{ fov: 34, position: [0, 0, 9.5], near: 0.1, far: 60 }}><Suspense fallback={null}><Stage control={control} onReady={onReady} /></Suspense></Canvas>;
}
