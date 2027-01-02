// The inside of the Developer Studio: modelled, painted and lit in Blender (tools/blender/30_workshop.py, 31_workshop_light.py), brought to life here.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, MeshBasicMaterial, ShaderMaterial, Vector3 } from 'three';
import { glowMaterial, kept, leafMaterial, shared, solidMaterial } from './materials.js';
import { depthFirst } from './first.js';
import { model } from './assets.js';
import { ROOM, roomGLSL } from './room.js';
import { textures } from './surface.js';
import { workshopPicture } from './workshopScreens.js';
import { byId } from '../data/locations.js';
import { player } from '../systems/runtime.js';
import { roomReady } from '../systems/later.js';

const at = byId.studio, C = Math.cos(at.yaw), S = Math.sin(at.yaw);
/** Where he is, measured from the middle of the room. */
const inRoom = () => { const x = player.x - at.x, z = player.z - at.z; return [x * C - z * S, player.y - at.y - ROOM.floor, x * S + z * C]; };

/** Sheets of lit air between the window and the floor: in each bay some stand upright and some lie flat, so from any side a few of them face you. */
function shaftGeometry(n) {
  const { win, sun, x } = ROOM, pos = [], nor = [], along = [], idx = [], T = 8.6, bay = (win.z1 - win.z0) / 3;
  const sheet = (a, b, nv) => { const k = pos.length / 3; for (const [p, t] of [[a, 0], [b, 0], [b, T], [a, T]]) { pos.push(-x - sun.x * t + 0.02, p[0] - sun.y * t, p[1] - sun.z * t); nor.push(...nv); along.push(t); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const up = new Vector3().crossVectors(sun, new Vector3(0, 1, 0)).normalize().toArray(), flat = new Vector3().crossVectors(sun, new Vector3(0, 0, 1)).normalize().toArray();
  for (let b = 0; b < 3; b++) for (let i = 0; i < n; i++) { const z = win.z0 + (b + 0.07 + (0.86 * (i + 0.5)) / n) * bay; sheet([win.y0 + 0.05, z], [win.y1 - 0.06, z], up); }
  for (let i = 0; i < n + 2; i++) { const y = win.y0 + 0.08 + ((win.y1 - win.y0 - 0.2) * (i + 0.5)) / (n + 2); sheet([y, win.z0], [y, win.z1], flat); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aT', new BufferAttribute(new Float32Array(along), 1)); g.setIndex(idx); return g;
}
const shaftMaterial = (n) => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: shared.uTime }, fog: false,
  vertexShader: 'attribute float aT; varying float vT; varying vec3 vW; varying vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vT = aT; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying float vT; varying vec3 vW; varying vec3 vN; uniform float uTime; ${roomGLSL}
    void main() { vec3 p = toRoom(vW); vec3 v = normalize(cameraPosition - vW); float face = abs(dot(normalize(vN), v)), near = smoothstep(.3, 1.6, distance(cameraPosition, vW));
      float smoke = .72 + .28 * sin(p.x * 1.7 + p.y * 2.3 - uTime * .22 + sin(p.z * 2.1 + uTime * .13) * 1.4);
      float a = windowSun(p) * face * face * near * smoke * exp(-vT * .17) * smoothstep(0., .25, p.y) * ${(0.33 / n).toFixed(4)};
      gl_FragColor = vec4(vec3(1., .68, .38) * a, 1.); }`,
});
function dustGeometry(n) { const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = -4.7 + ((i * 0.754877) % 1) * 7; p[i * 3 + 1] = 0.1 + ((i * 0.569840) % 1) * 3; p[i * 3 + 2] = -3.2 + ((i * 0.362) % 1) * 6.6; } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); return g; }
const dustMaterial = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime }, fog: false,
  vertexShader: `uniform float uTime; varying float vA; ${roomGLSL} void main() { vec3 p = position; float k = dot(p, vec3(7.1, 3.3, 5.7)); p += vec3(sin(uTime * .13 + k), sin(uTime * .17 + k * 1.3) * .6, cos(uTime * .11 + k * .7)) * .35; vec4 v = viewMatrix * modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(13. / -v.z, 1.2, 5.); vA = windowSun(p) * (.35 + .65 * fract(k)) * smoothstep(.4, 1.2, -v.z); }`,
  fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .78, .5) * smoothstep(.5, .1, d) * vA * .8, 1.); }',
});

let kit = null, glass = null; const painted = {};
const picture = (id, small) => (painted[id] ??= workshopPicture(id, small));
/** The screens and the banner, painted one at a time, for a world that is already running. */
export const PICTURES = ['engine', 'code', 'ui', 'banner'].map((id) => (small) => picture(id, small).material.map);
/** The panes come before the room: until it is in, they are all there is to see. */
const panes = () => { if (!glass) { glass = { o: model('panes', 'room_pane'), m: new MeshBasicMaterial({ color: new Color(1.25, 0.62, 0.24), transparent: true, opacity: 0.05, depthWrite: false }) }; glass.o.removeFromParent(); glass.o.traverse((o) => { if (o.isMesh) o.material = glass.m; }); } return glass; };
const surfaces = kept(() => ({ baked: solidMaterial({ room: 'map', light: [textures.roomLight.value, textures.roomSun.value] }), solid: solidMaterial({ room: 'vertex' }) }));
/** Materials are made once; the room can leave the scene and come back. */
function build(small) {
  if (kit) { const was = { ...kit.M }; Object.assign(kit.M, surfaces()); kit.root.traverse((o) => { for (const k of ['baked', 'solid']) if (o.material === was[k]) o.material = kit.M[k]; }); return kit; } const pictures = [];
  const M = { ...surfaces(), leaf: leafMaterial({ sway: 0.35, indoor: true }), glow: glowMaterial({ boost: 1.5, near: true, cut: true }), lamp: glowMaterial({ boost: 1.7, near: true, cut: true }) };
  const root = model('workshop', 'room_baked').parent, head = model('workshop', 'robotHead');
  root.traverse((o) => { if (!o.isMesh) return; const n = o.material.name; if (n.startsWith('picture_')) { const p = picture(n.slice(8), small); o.material = p.material; o.renderOrder = 2; p.mesh = o; pictures.push(p); } else o.material = M[n] ?? M.solid; o.castShadow = false; o.receiveShadow = false; });
  depthFirst('studio', root); kit = { root, head, pictures, M }; if (import.meta.env.DEV) window.__workshop = kit; return kit;
}

export default function Workshop({ small }) {
  const k = useMemo(() => build(small), [small]), shafts = useMemo(() => [shaftGeometry(small ? 3 : 5), shaftMaterial(small ? 3 : 5), dustGeometry(small ? 60 : 170), dustMaterial()], [small]), last = useRef({}), eyes = useMemo(() => { let e; k.head.traverse((o) => { if (o.isMesh && o.material === k.M.glow) e = o; }); return e && { o: e, y: e.position.y, s: e.scale.y }; }, [k]), rest = useMemo(() => k.head.rotation.y, [k]);
  useEffect(() => () => shafts.forEach((s) => s.dispose()), [shafts]);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, here = player.room === 'studio'; if (!here && Math.hypot(player.x - at.x, player.z - at.z) > 24) return;
    let due = null, most = 1; for (const p of k.pictures) { const late = p.draw ? (t - (last.current[p.id] ?? 0)) / p.rate : 0; if (late > most) { most = late; due = p; } }
    if (due) { last.current[due.id] = t; due.draw(t); } // one screen per frame: sending its picture to the graphics card is the slow part
    const [x, , z] = inRoom(), dx = x - k.head.position.x, dz = z - k.head.position.z, near = Math.hypot(dx, dz) < 5.5, turn = near ? Math.atan2(dx, dz) - 0.384 : Math.sin(t * 0.4) * 0.5, goal = 0.384 + Math.max(-0.95, Math.min(0.95, turn));
    k.head.rotation.y += (goal - k.head.rotation.y) * Math.min(1, dt * 3.2); k.head.rotation.z = Math.sin(t * 0.9) * 0.03; k.head.rotation.x = Math.sin(t * 0.63) * 0.035;
    if (eyes) { const b = t % 4.3, s = b < 0.16 ? Math.max(0.08, Math.abs(b - 0.08) / 0.08) : 1; eyes.o.scale.y = eyes.s * s; }
  });
  void rest;
  return (
    <group position={[0, ROOM.floor, 0]}>
      <primitive object={k.root} />
      <mesh geometry={shafts[0]} material={shafts[1]} renderOrder={20} frustumCulled={false} />
      <points geometry={shafts[2]} material={shafts[3]} renderOrder={21} frustumCulled={false} />
    </group>
  );
}

/** Seen from far away the windows are warm panes; coming closer they clear, and the room behind them appears. */
export function WorkshopPanes({ far }) {
  const k = useMemo(panes, []), clear = useRef(roomReady('studio') ? 1 : 0);
  useFrame(({ camera }, dt) => {
    if (roomReady('studio')) clear.current = Math.min(1, clear.current + dt * 1.2);
    const d = Math.hypot(camera.position.x - at.x, camera.position.z - at.z), s = Math.min(1, Math.max(0, (d - far + 9) / 8)), a = player.room === 'studio' ? 0.0 : 1 - 0.96 * clear.current * (1 - s * s * (3 - 2 * s)); k.m.opacity = a; k.m.transparent = a < 0.995; k.o.visible = a > 0;
  });
  return <group position={[0, ROOM.floor, 0]}><primitive object={k.o} /></group>;
}
/** His light follows him in and out. */
export const roomPresence = (dt) => { const u = shared.uRoom.value, goal = player.room === 'studio' ? 1 : 0; u[3] += (goal - u[3]) * Math.min(1, dt * 6); if (Math.abs(goal - u[3]) < 0.01) u[3] = goal; };
