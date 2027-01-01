// The controller and everything floating around it. Modelled in Blender (tools/blender/07_controller.py, 08_floating.py and 60_entry.py).
import { Suspense, use, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Box3, CanvasTexture, Euler, Group, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, Quaternion, Raycaster, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { asset } from '../systems/asset.js';
import { calm } from '../systems/settings.js';
import { HOVER } from '../data/entry.js';
import { dropTreasure, flow, loadTreasure, treasureMaterials } from './treasure.js';

// x and y are fractions of the visible half-width and half-height at that depth, so the objects keep their places on any screen.
// The band of the name, the controller and the copy stay clear. `tall` is the corner of the free space on portrait screens: side, 0 top or 1 bottom, depth (null hides it).
// Each one stands for something in the world; the label says what.
const THINGS = [
  { n: 'cartridge', at: [-0.80, 0.08, 0.3], tall: [-1, 0, -0.6], s: 0.86, r: [0.10, 0.42, 0.12], name: 'Cartridge', what: 'Games in the Project Arcade' },
  { n: 'world', at: [0.79, 0.02, 0.2], tall: [1, 0, -0.6], edge: 0.47, s: 0.92, r: [0.34, -0.45, -0.04], name: 'Floating cottage', what: 'The island you are about to explore' },
  { n: 'handheld', at: [0.52, -0.42, -0.4], tall: null, s: 0.72, r: [0.02, -0.46, -0.16], name: 'Pocket console', what: 'The gameplay reel' },
  { n: 'potion', at: [-0.52, -0.34, -0.4], tall: null, s: 0.80, r: [0.12, 0.3, 0.16], name: 'Glowing brew', what: 'The Sky Climb at the Prototype Laboratory' },
  { n: 'chest', at: [-0.79, -0.64, 0.3], tall: [-1, 1, 0], s: 0.92, r: [0.30, 0.52, 0.04], name: 'Treasure chest', what: 'Honours in the Achievement Hall' },
  { n: 'crystal', at: [0.82, -0.68, 0.3], tall: [1, 1, 0], s: 0.92, r: [0.12, -0.3, -0.10], name: 'Sky crystal', what: 'Found on the climb above the island' },
  { n: 'star', at: [0.55, 0.20, -1.6], tall: null, s: 0.72, r: [0.06, -0.42, 0.10], name: 'Star', what: 'Skills in the Developer Studio' },
  { n: 'heart', at: [-0.54, 0.22, -1.6], tall: null, s: 0.66, r: [0.06, 0.44, -0.12], name: 'Heart', what: 'About me, by the fountain' },
  { n: 'moon', at: [0.53, -0.86, -1.2], tall: null, s: 0.62, r: [0.02, -0.4, 0.14], name: 'Night light', what: 'The lamp of the Contact Tower' },
  { n: 'coin', at: [-0.52, -0.86, -1.2], tall: null, s: 0.72, r: [0.08, 0.5, 0.10], name: 'Coin', what: 'One ride on the Ferris wheel' },
];
// A treasure is made of parts called <name>_<material>. Clear things are drawn after solid ones, from the inside out.
const PART = /_(solid|glow|print|gem|brew|water|glass)$/, ORDER = { solid: 0, glow: 0, print: 0, gem: 1, brew: 1, water: 2, glass: 3 };
const ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const RING = [[0, 0], [1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]];
/** The one object the pointer is really on: a ray against the meshes themselves, then a small ring of rays HOVER.distance pixels around it. The nearest to the camera wins. Touch: a tap holds the focus for a while. */
function useFocus(control) {
  const f = useMemo(() => ({ on: null, list: [], x: -9, y: -9, until: 0, ray: new Raycaster(), p: new Vector2(-9, -9), o: new Vector2(), v: new Vector3() }), []);
  useEffect(() => {
    const at = (e) => { f.x = e.clientX; f.y = e.clientY; f.blocked = !!e.target.closest?.('button, a'); }, move = (e) => { if (e.pointerType !== 'touch') { at(e); f.until = Infinity; } };
    const down = (e) => { if (e.pointerType === 'touch') { at(e); f.until = performance.now() + 2600; } }, out = () => { f.until = 0; };
    window.addEventListener('pointermove', move, { passive: true }); window.addEventListener('pointerdown', down, { passive: true }); document.documentElement.addEventListener('pointerleave', out);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', down); document.documentElement.removeEventListener('pointerleave', out); };
  }, [f]);
  useFrame(({ camera, size }) => {
    const live = performance.now() < f.until && !f.blocked && control.fly === 0 && control.in > 0.9; let best = null, near = 1e9;
    if (live) {
      f.p.set((f.x / size.width) * 2 - 1, 1 - (f.y / size.height) * 2); f.ray.setFromCamera(f.p, camera); const px = (2 * Math.tan((camera.fov * Math.PI) / 360)) / size.height;
      const close = f.list.filter((t) => { const g = t.ref.current; if (!g?.visible) return false; const c = f.v.setFromMatrixPosition(g.matrixWorld); return f.ray.ray.distanceToPoint(c) < t.radius * 1.25 * g.scale.x + (HOVER.distance + HOVER.release) * px * camera.position.distanceTo(c); });
      const hit = (t, x, y) => { f.ray.setFromCamera(f.o.set(f.p.x + (x * 2) / size.width, f.p.y + (y * 2) / size.height), camera); const h = f.ray.intersectObject(t.ref.current, true); return h.length ? h[0].distance : 1e9; };
      for (const [x, y] of RING) { for (const t of close) { const d = hit(t, x * HOVER.distance, y * HOVER.distance); if (d < near) { best = t; near = d; } } if (best || !close.length || !HOVER.distance) break; } // right under the pointer first
      if (!best && close.includes(f.on) && RING.some(([x, y]) => hit(f.on, x * (HOVER.distance + HOVER.release), y * (HOVER.distance + HOVER.release)) < 1e9)) best = f.on;
    }
    if (best !== f.on) { f.on = best; const el = control.label; if (el) { el.classList.toggle('is-on', !!best?.d.name); if (best?.d.name) { const b = document.createElement('b'); b.textContent = best.d.name; el.replaceChildren(b, best.d.what); } } document.body.style.cursor = best ? 'pointer' : ''; }
    if (best && control.label) { const c = f.v.setFromMatrixPosition(best.ref.current.matrixWorld), r = best.radius * best.ref.current.scale.x; c.y -= r * 0.8; c.project(camera); const el = control.label, x = clamp((c.x + 1) / 2 * size.width - el.offsetWidth / 2, 12, size.width - el.offsetWidth - 12), y = clamp((1 - c.y) / 2 * size.height + 8, 12, size.height - el.offsetHeight - 12); el.style.transform = `translate(${x}px, ${y}px)`; }
  });
  useEffect(() => () => { document.body.style.cursor = ''; }, []);
  return f;
}
const reach = (o) => { const b = new Box3().setFromObject(o), s = b.getSize(new Vector3()); return Math.max(s.x, s.y) * 0.56; };

/** Idle: a slow float and a few degrees of sway, no glow. Under the pointer: it grows a little, turns to the pointer and lights up. */
function Thing({ node, d, i, control, still, focus }) {
  const ref = useRef(), { camera, size } = useThree();
  const [object, mats, self] = useMemo(() => {
    const object = new Group(), mats = [], seen = new Map();
    for (const piece of node) {
      const kind = PART.exec(piece.name)?.[1], o = piece.clone();
      if (kind) treasureMaterials(kind).forEach((m, k) => { const mesh = k ? o.clone() : o; mesh.material = m; mesh.renderOrder = ORDER[kind] * 2 + k; if (k) mesh.raycast = () => {}; if (m.emissive && kind !== 'glass') { m.emissive.set('#ffffff'); m.emissiveIntensity = 0; mats.push([m, 0, HOVER.light]); } object.add(mesh); });
      else { o.traverse((c) => { if (!c.isMesh) return; const name = c.material.name; if (!seen.has(name)) { const m = c.material.clone(); m.envMapIntensity = 1.1; if (m.emissiveIntensity * m.emissive.getHex() === 0) { m.emissive = m.color.clone(); m.emissiveIntensity = 0; } seen.set(name, m); mats.push([m, m.emissiveIntensity, HOVER.light]); } c.material = seen.get(name); }); object.add(o); }
    }
    return [object, mats, { d, radius: reach(object), h: 0, tx: 0, ty: 0 }];
  }, [node, d]);
  useEffect(() => { self.ref = ref; focus.list.push(self); return () => { focus.list.splice(focus.list.indexOf(self), 1); }; }, [self, focus]);
  useFrame(({ clock }, dt) => {
    const tall = size.height > size.width, spot = tall ? d.tall : size.height < 560 && d.at[1] < -0.8 ? null : d.at, g = ref.current; g.visible = !!spot; if (!spot) return;
    const t = still ? i : clock.elapsedTime, hh = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - spot[2]), hw = hh * camera.aspect, [b0, b1] = control.band, at = tall ? [spot[0] * (1 - (d.edge ?? 0.38) / hw), 1 - 2 * (spot[1] ? b1 - (b1 - b0) * 0.13 : b0 + (b1 - b0) * 0.17), spot[2]] : spot, f = control.fly, near = 1 / (1 + Math.max(0, -at[2]) * 0.22), a = Math.atan2(at[1], at[0]), k = 1 - Math.exp(-7 * Math.min(dt, 0.05)), on = focus.on === self;
    self.h += ((on ? 1 : 0) - self.h) * k; if (on) { const r = self.radius * g.scale.x, c = g.position; const px = (focus.p.x * hw - c.x) / r, py = (focus.p.y * hh - c.y) / r; self.tx += (clamp(px, -1, 1) - self.tx) * k; self.ty += (clamp(py, -1, 1) - self.ty) * k; } else { self.tx -= self.tx * k; self.ty -= self.ty * k; }
    const h = self.h, calmer = 1 - h * 0.85, inn = ease(clamp(control.in * 1.7 - i * 0.05, 0, 1)), out = f * f * (5 + (i % 4) * 2.2), q = 1.35 - inn * 0.35;
    g.position.set(at[0] * hw * q + control.sx * 0.12 * near + Math.cos(a) * out, at[1] * hh * q - control.sy * 0.14 * near + Math.sin(t * (0.5 + (i % 5) * 0.07) + i * 1.9) * 0.07 + Math.sin(a) * out, at[2] + f * f * 5.5 + h * 0.12);
    g.rotation.set(d.r[0] + Math.sin(t * 0.43 + i) * 0.08 * calmer - self.ty * HOVER.tilt * 0.7 + f * 3, d.r[1] * (1 - h * 0.35) + Math.sin(t * 0.29 + i * 2) * 0.22 * calmer + self.tx * HOVER.tilt + f * 4, d.r[2] * (1 - h * 0.5) + Math.sin(t * 0.31 + i) * 0.05 * calmer);
    const wide = clamp(camera.aspect / 1.75, 0.62, 1); g.scale.setScalar(d.s * inn * (tall ? 0.56 : wide) * (1 + h * HOVER.scale)); for (const [m, base, up] of mats) m.emissiveIntensity = base * (1 + h * 0.35) + up * h;
  });
  return <group ref={ref}><primitive object={object} /></group>;
}

/** The skin of the controller, worked out from the position on the model, so there is no picture to download. Grips: rows of small raised pads, laid on from three sides. Shell: the fine orange peel of moulded plastic. */
function skin(m, grip) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vOn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vOn;
      float pad(vec2 p) { vec2 g = vec2(p.x, p.y * 1.1547), a = mod(g, vec2(1., 2.)) - vec2(.5, 1.), b = mod(g + vec2(.5, 1.), vec2(1., 2.)) - vec2(.5, 1.); a.y *= .866; b.y *= .866; return 1. - smoothstep(.10, .24, min(dot(a, a), dot(b, b))); }
      float gh(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float gn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { ${grip ? `vec3 p = vAt * 33., w = pow(abs(normalize(vOn)), vec3(9.)); w /= w.x + w.y + w.z; float near = 1. - smoothstep(.24, .66, length(fwidth(p))), h = (pad(p.zy) * w.x + pad(p.xz) * w.y + pad(p.xy) * w.z) * near;`
    : 'vec3 p = vAt * 95.; float near = 1. - smoothstep(.5, 1.4, length(fwidth(p))), h = gn(p) * near;'}
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float det = dot(px, a); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * a + dFdy(h) * b) * ${grip ? '.0060' : '.0009'});${grip ? ' diffuseColor.rgb *= mix(1., .86 + .18 * h, near);' : ''} }`);
  };
  m.customProgramCacheKey = () => (grip ? 'pads' : 'peel'); return m;
}

/** The soft shadow the controller drops on the paper sky: one small painted picture, no shadow map. */
function softShadow() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 8; i++) r.addColorStop(i / 8, `rgba(52,40,110,${(0.5 + 0.5 * Math.cos((i / 8) * Math.PI)) ** 1.6})`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c);
}

/** The sculpted controller, turned a little so its depth shows. Touch it and it wakes up: it leans to the pointer, the sticks follow, the buttons ripple. */
function Controller({ nodes, control, still, focus }) {
  const ref = useRef(), glow = useRef(), shade = useRef(), { size, camera } = useThree(), soft = useMemo(softShadow, []);
  const { root, part, rest } = useMemo(() => {
    const root = new Group(), part = {}, rest = {};
    for (const n of PARTS) { const o = nodes[n]; if (!o) continue; root.add(o); part[n] = o; rest[n] = { p: o.position.clone(), q: o.quaternion.clone(), up: new Vector3(0, 0, 1).applyQuaternion(o.quaternion) }; }
    root.traverse((o) => { if (!o.isMesh) return; const m = o.material, name = m.name.replace('C_', ''); if (name === 'gloss' || name === 'bumper') o.material = new MeshPhysicalMaterial({ color: m.color, roughness: m.roughness, clearcoat: 1, clearcoatRoughness: name === 'gloss' ? 0.1 : 0.3 }); if (name === 'shell') o.material = skin(new MeshPhysicalMaterial({ color: m.color, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.42, envMapIntensity: 0.9 }), false); if (name === 'grip') o.material = skin(new MeshStandardMaterial({ color: m.color, roughness: 0.62, envMapIntensity: 0.9 }), true); });
    return { root, part, rest };
  }, [nodes]);
  const self = useMemo(() => ({ d: {}, radius: 1.75, ref }), []); useEffect(() => { focus.list.push(self); return () => { focus.list.splice(focus.list.indexOf(self), 1); }; }, [self, focus]);
  const q = useMemo(() => new Quaternion(), []), e3 = useMemo(() => new Euler(), []);
  useFrame(({ clock }, dt) => {
    const t = still ? 0 : clock.elapsedTime, f = control.fly, e = ease(f), tall = size.height > size.width, hh = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z, inn = ease(Math.min(1, control.in * 1.25)), g = ref.current;
    const h = (control.hover += ((f || focus.on === self ? 1 : 0) - control.hover) * (1 - Math.exp(-6 * Math.min(dt, 0.05))));
    const [b0, b1] = control.band, room = (b1 - b0) * 2 * hh, fit = Math.min(2, (tall ? room * 0.8 : Math.min(hh * 1.152, room * 0.97)) / 2.5, (hh * camera.aspect * (tall ? 1.64 : 0.95)) / 3.4), cy = 1 - 2 * (tall ? (b0 + b1) / 2 : b0 + (fit * 2.5) / (4 * hh)); // hangs in the free space between the name and the copy
    g.scale.setScalar(fit * (0.6 + 0.4 * inn) * (1 + h * 0.03) * (1 + e * 0.9));
    g.position.set(control.sx * 0.10, hh * cy + Math.sin(t * 0.8) * 0.05 - control.sy * 0.06 - (1 - inn) * 0.7 + e * hh * 0.12, f * 1.2 + h * 0.12 + Math.max(0, f - 0.35) ** 2 * 27); // ends behind the camera
    g.rotation.set(-0.17 + Math.sin(t * 0.53) * 0.04 + control.sy * h * 0.30 + e * 0.46, (-0.34 + Math.sin(t * 0.34) * 0.10 * (1 - h * 0.8) + control.sx * (0.10 + h * 0.50)) * (1 - e) + (1 - inn) * -1.6 + e * Math.PI * 2, (0.10 + Math.sin(t * 0.41) * 0.02) * (1 - e));
    for (const [n, k] of [['stickL', 0], ['stickR', 2.1]]) if (part[n]) part[n].quaternion.copy(rest[n].q).multiply(q.setFromEuler(e3.set(control.sy * 0.36 * h, control.sx * 0.36 * h, 0)));
    for (let i = 0; i < 4; i++) { const n = `btn${i}`, press = Math.max(0, Math.sin(t * 2.6 - i * 0.9)) ** 14 * h; if (part[n]) part[n].position.copy(rest[n].p).addScaledVector(rest[n].up, -0.045 * press); }
    for (const [n, k] of [['trigL', 0], ['trigR', 1.6]]) if (part[n]) part[n].position.copy(rest[n].p).setY(rest[n].p.y - Math.max(0, Math.sin(t * 1.3 + k)) ** 10 * 0.035 * h);
    glow.current.intensity = 0.8 + h * 3 + e * 20;
    shade.current.position.set(g.position.x * 0.4 + 0.16, g.position.y - 0.5 * fit, -1.6); shade.current.scale.set(5.4 * fit * (1 + h * 0.06), 3.7 * fit * (1 + h * 0.06), 1); shade.current.material.opacity = 0.34 * inn * (1 - e) * (1 - h * 0.15); // the higher it floats, the softer it falls
  });
  return <><mesh ref={shade} renderOrder={-1}><planeGeometry /><meshBasicMaterial map={soft} transparent depthWrite={false} toneMapped={false} fog={false} opacity={0} /></mesh><group ref={ref}><primitive object={root} /><pointLight ref={glow} position={[0, 0.5, 1.7]} color="#ffe2b0" distance={6} /></group></>;
}
const PARTS = ['controller', 'dpad', 'btn0', 'btn1', 'btn2', 'btn3', 'stickL', 'stickR', 'trigL', 'trigR'];

function Stage({ control, onReady }) {
  use(loadTreasure()); const gltf = useLoader(GLTFLoader, asset('/models/entry.glb'), (l) => l.setMeshoptDecoder(MeshoptDecoder)), still = useMemo(() => calm(), []), key = useRef(), focus = useFocus(control);
  // Work from a copy: mounting an object takes it out of the loaded (and cached) scene.
  const nodes = useMemo(() => Object.fromEntries(gltf.scene.children.map((c) => [c.name, c.clone()])), [gltf]);
  const pieces = useMemo(() => Object.fromEntries(THINGS.map(({ n }) => [n, gltf.scene.children.filter((c) => c.name === n || (PART.test(c.name) && c.name.replace(PART, '') === n))])), [gltf]);
  const all = useRef(), { gl, scene, camera: eye } = useThree();
  // Nothing is drawn until every shader is ready. The browser prepares them on the side, so the name and the buttons stay responsive meanwhile.
  useEffect(() => { let live = true; (async () => { const g = all.current; g.visible = true; const done = gl.compileAsync(scene, eye); g.visible = false; await done;
    for (const p of [...gl.info.programs]) { if (!live) return; p.getUniforms(); await new Promise((r) => setTimeout(r, 16)); } // the driver finishes each one on first use: one per frame instead of all in the first
    if (!live) return; g.visible = true; requestAnimationFrame(onReady); })(); return () => { live = false; }; }, [onReady, gl, scene, eye]);
  useEffect(() => dropTreasure, []);
  useFrame(({ camera, clock }, dt) => {
    const k = 1 - Math.exp(-3.2 * Math.min(dt, 0.05)), t = still ? 0 : clock.elapsedTime; flow(t); control.sx += (control.mx - control.sx) * k; control.sy += (control.my - control.sy) * k;
    camera.position.x = Math.sin(t * 0.21) * 0.10 + control.sx * 0.14; camera.position.y = Math.cos(t * 0.17) * 0.1 - control.sy * 0.12; camera.lookAt(0, 0, 0);
    key.current.position.set(4 + Math.sin(t * 0.5) * 3, 5, 6 + Math.cos(t * 0.4) * 1.5); key.current.intensity = 2.1 + Math.sin(t * 0.7) * 0.4;
  });
  return (
    <>
      <fog attach="fog" args={['#f7f9ff', 12.5, 24]} />
      <directionalLight ref={key} color="#fff0dc" /><directionalLight position={[-6, -2, 4]} intensity={0.9} color="#7fa2ff" /><ambientLight intensity={0.12} />
      <Environment resolution={128} frames={1} environmentIntensity={0.62}><color attach="background" args={['#dfe3ff']} /><Lightformer intensity={5} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[9, 5, 1]} /><Lightformer intensity={2.4} color="#ffd9c2" position={[6, 1, 3]} rotation-y={-1.2} scale={[4, 6, 1]} /><Lightformer intensity={2.2} color="#c4d4ff" position={[-6, 0, 3]} rotation-y={1.2} scale={[4, 6, 1]} /><Lightformer intensity={0.8} color="#5a4fb0" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[10, 8, 1]} /></Environment>
      <group ref={all} visible={false}><Controller nodes={nodes} control={control} still={still} focus={focus} />
      {THINGS.map((d, i) => <Thing key={i} i={i} d={d} node={pieces[d.n]} control={control} still={still} focus={focus} />)}</group>
    </>
  );
}
export default function EntryScene({ control, onReady }) {
  return <Canvas className="entry__stage" flat={false} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }} dpr={[1, 1.75]} camera={{ fov: 34, position: [0, 0, 9.5], near: 0.1, far: 60 }}><Suspense fallback={null}><Stage control={control} onReady={onReady} /></Suspense></Canvas>;
}
