// The Prototype Laboratory's working exhibits: a lever-driven machine, a moving platform, a sentry and a physics pit.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CircleGeometry, Color, DoubleSide, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { model } from '../scenes/assets.js';
import { dress } from '../scenes/Place.jsx';
import { places } from '../world/generated/index.js';
import { byId } from '../data/locations.js';
import { player, world } from '../systems/runtime.js';
import { lab } from '../systems/interactions.js';
import { cameraBlocked } from '../systems/collision.js';
import { emit } from '../systems/audio.js';
import { clamp, damp, dampAngle, rng } from '../world/math.js';

const A = places.lab.anchors, YAW = byId.lab.yaw, C = Math.cos(YAW), S = Math.sin(YAW);
const part = (n) => dress(model('lab', n));
const near = () => Math.hypot(player.x - byId.lab.x, player.z - byId.lab.z) < 45;

function Machine() {
  const big = useRef(), small = useRef(), lever = useRef(), v = useRef(0), a = useRef(0.6);
  const m = useMemo(() => ({ big: part('gearBig'), small: part('gearSmall'), lever: part('lever') }), []);
  useFrame((_, dt) => {
    v.current = damp(v.current, lab.on ? 1.5 : 0.12, 1.8, dt); a.current = damp(a.current, lab.on ? -0.7 : 0.7, 9, dt);
    big.current.rotation.z += v.current * dt; small.current.rotation.z -= v.current * dt * (14 / 9); lever.current.rotation.x = a.current;
  }, -3);
  const [x, y, z] = A.gears.p;
  return (
    <>
      <group position={[x, y, z]} rotation-y={YAW}><group ref={big}><primitive object={m.big} /></group><group position={[1.72, -0.95, 0]}><group ref={small}><primitive object={m.small} /></group></group></group>
      <group position={A.lever.p} rotation-y={YAW}><group ref={lever}><primitive object={m.lever} /></group></group>
    </>
  );
}

function Platform() {
  const g = useRef(), object = useMemo(() => part('platform'), []), [x, y, z] = A.platform.p, t = useRef(0);
  const mover = useMemo(() => ({ x, y: y + 0.08, z, dx: 0, dz: 0, contains(px, pz) { const dx = px - this.x, dz = pz - this.z; return Math.abs(dx * C - dz * S) < 1.02 && Math.abs(dx * S + dz * C) < 1.02; } }), [x, y, z]);
  useEffect(() => { world.movers.push(mover); return () => { world.movers.splice(world.movers.indexOf(mover), 1); }; }, [mover]);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * (lab.on ? 1.35 : 0.8); const s = Math.sin(t.current) * 1.5, nx = x + S * s, nz = z + C * s;
    mover.dx = nx - mover.x; mover.dz = nz - mover.z; mover.x = nx; mover.z = nz; g.current.position.set(nx, y, nz);
  }, -3);
  return <group ref={g} position={[x, y, z]} rotation-y={YAW}><primitive object={object} /></group>;
}

const FOV = 0.55, RANGE = 4.6;
function Sentry() {
  const g = useRef(), object = useMemo(() => part('sentry'), []), [x, y, z] = A.sentry.p, R = A.sentry.radius;
  const s = useRef({ state: 'patrol', x, z, yaw: 0, i: 0, wait: 0 });
  const cone = useMemo(() => { const geo = new CircleGeometry(RANGE, 20, Math.PI / 2 - FOV, FOV * 2); geo.rotateX(Math.PI / 2); return { geo, mat: new MeshBasicMaterial({ color: '#5fe0c4', transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }) }; }, []);
  useEffect(() => () => { cone.geo.dispose(); cone.mat.dispose(); }, [cone]);
  const tint = useMemo(() => ({ patrol: new Color('#5fe0c4'), chase: new Color('#ff4a3c'), return: new Color('#ffc46b') }), []);
  useFrame((_, raw) => {
    if (!near()) return;
    const dt = Math.min(raw, 0.05), q = s.current, dx = player.x - q.x, dz = player.z - q.z, d = Math.hypot(dx, dz), ang = Math.atan2(dx, dz), off = Math.abs(((ang - q.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    let sees = d < RANGE && (off < FOV || (q.state === 'chase' && off < 1.4)) && Math.abs(player.y - y) < 1.6;
    if (sees) for (let i = 1; i < 6; i++) if (cameraBlocked(q.x + (dx * i) / 6, y + 0.75, q.z + (dz * i) / 6)) { sees = false; break; } // walls break line of sight
    let tx = q.x, tz = q.z, v = 0;
    if (sees) { if (q.state !== 'chase') emit('switch'); q.state = 'chase'; q.wait = 1.1; } else if (q.state === 'chase' && (q.wait -= dt) <= 0) q.state = 'return';
    if (q.state === 'chase') { if (d > 1.25) { tx = player.x; tz = player.z; } v = 2.1; q.yaw = dampAngle(q.yaw, ang, 7, dt); } else {
      const a = q.i * 1.2566 * 2; tx = q.state === 'return' ? x : x + Math.cos(a) * R * 0.62; tz = q.state === 'return' ? z : z + Math.sin(a) * R * 0.62; v = 0.95;
      if (Math.hypot(tx - q.x, tz - q.z) < 0.15) { if (q.state === 'return') q.state = 'patrol'; else if ((q.wait -= dt) <= 0) { q.i++; q.wait = 0.9; } v = 0; } else q.yaw = dampAngle(q.yaw, Math.atan2(tx - q.x, tz - q.z), 4, dt);
    }
    const l = Math.hypot(tx - q.x, tz - q.z); if (l > 0.05 && v) { q.x += ((tx - q.x) / l) * v * dt; q.z += ((tz - q.z) / l) * v * dt; }
    const ox = q.x - x, oz = q.z - z, o = Math.hypot(ox, oz); if (o > R) { q.x = x + (ox / o) * R; q.z = z + (oz / o) * R; }     // leashed to its yard
    g.current.position.set(q.x, y + Math.sin((world.time ?? 0) * 2.4) * 0.04, q.z); g.current.rotation.y = q.yaw; cone.mat.color.lerp(tint[q.state], 1 - Math.exp(-8 * dt));
  }, -3);
  return <group ref={g} position={[x, y, z]}><primitive object={object} /><mesh geometry={cone.geo} material={cone.mat} position-y={0.06} /></group>;
}

const N = 16;
function Pit() {
  const [x, y, z] = A.balls.p, H = A.balls.half - 0.1;
  const { mesh, b } = useMemo(() => {
    const r = rng(5), mesh = new InstancedMesh(new IcosahedronGeometry(1, 2), new MeshLambertMaterial(), N), cols = ['#ff8a3c', '#ffc46b', '#2fc4bd', '#c2508f', '#7d5fd0'];
    const b = Array.from({ length: N }, (_, i) => { mesh.setColorAt(i, new Color(cols[i % 5])); return { p: new Vector3(r.range(-H + 0.5, H - 0.5), 1 + i * 0.34, r.range(-H + 0.5, H - 0.5)), v: new Vector3(), r: r.range(0.24, 0.42), q: new Quaternion() }; });
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return { mesh, b };
  }, [H]);
  useEffect(() => () => { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }, [mesh]);
  const tmp = useMemo(() => ({ m: new Matrix4(), s: new Vector3(), n: new Vector3(), ax: new Vector3(), q: new Quaternion() }), []);
  useFrame((_, raw) => {
    if (!near()) return;
    const h = Math.min(raw, 0.04) / 2, dx = player.x - x, dz = player.z - z, px = dx * C - dz * S, pz = dx * S + dz * C, py = player.y - y, pvx = player.vx * C - player.vz * S, pvz = player.vx * S + player.vz * C;
    for (let k = 0; k < 2; k++) {
      for (const o of b) {
        o.v.y -= 14 * h; o.p.addScaledVector(o.v, h);
        if (o.p.y < o.r) { o.p.y = o.r; if (o.v.y < 0) o.v.y *= -0.55; const f = Math.exp(-0.9 * h); o.v.x *= f; o.v.z *= f; }
        for (const a of ['x', 'z']) { const L = H - o.r; if (Math.abs(o.p[a]) > L) { o.p[a] = Math.sign(o.p[a]) * L; o.v[a] *= -0.7; } }
        const ex = o.p.x - px, ez = o.p.z - pz, e = Math.hypot(ex, ez), R = o.r + 0.36; // the player pushes, and is not pushed back
        if (e < R && py < o.p.y + o.r && py + 1.6 > o.p.y - o.r) { const nx = ex / (e || 1), nz = ez / (e || 1); o.p.x = px + nx * R; o.p.z = pz + nz * R; const along = (pvx - o.v.x) * nx + (pvz - o.v.z) * nz; if (along > 0) { o.v.x += nx * along * 1.5; o.v.z += nz * along * 1.5; o.v.y += along * 0.42; } }
      }
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const p = b[i], q = b[j], n = tmp.n.subVectors(q.p, p.p), d = n.length(), R = p.r + q.r; if (d >= R || d < 1e-5) continue;
        n.divideScalar(d); const mi = 1 / p.r ** 3, mj = 1 / q.r ** 3, w = mi + mj; p.p.addScaledVector(n, (-(R - d) * mi) / w); q.p.addScaledVector(n, ((R - d) * mj) / w);
        const rel = (q.v.x - p.v.x) * n.x + (q.v.y - p.v.y) * n.y + (q.v.z - p.v.z) * n.z; if (rel < 0) { const J = (-1.6 * rel) / w; p.v.addScaledVector(n, -J * mi); q.v.addScaledVector(n, J * mj); }
      }
    }
    b.forEach((o, i) => { const sp = Math.hypot(o.v.x, o.v.z); if (sp > 0.02) { tmp.ax.set(o.v.z / sp, 0, -o.v.x / sp); o.q.premultiply(tmp.q.setFromAxisAngle(tmp.ax, (sp * h * 2) / o.r)); } mesh.setMatrixAt(i, tmp.m.compose(o.p, o.q, tmp.s.setScalar(clamp(o.r, 0.1, 1)))); });
    mesh.instanceMatrix.needsUpdate = true;
  }, -1);
  return <group position={[x, y, z]} rotation-y={YAW}><primitive object={mesh} /></group>;
}

export default function Lab() { return <><Machine /><Platform /><Sentry /><Pit /></>; }
