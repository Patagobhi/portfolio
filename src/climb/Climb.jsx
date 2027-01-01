// The Sky Climb in motion: platforms that travel and turn, the sweeping arm, crystals, checkpoint flags and the prize at the top.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BoxGeometry, Color, Group, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { model } from '../scenes/assets.js';
import { dress, Signs } from '../scenes/Place.jsx';
import { moving } from '../scenes/shadows.js';
import { places } from '../world/generated/index.js';
import { byId } from '../data/locations.js';
import { steps, place, YAW, moves } from '../data/climb.js';
import { player, world } from '../systems/runtime.js';
import { emit } from '../systems/audio.js';
import { useStore } from '../systems/store.js';
import { damp } from '../world/math.js';
import { checks, collect, run, top, track } from './run.js';

const L = byId.lab, part = (f, n) => dress(model(f, n)), TAU = Math.PI * 2;
/** What the game moves is a holder, never the model itself: packing keeps each model's centre in its own position, and writing over that draws it somewhere other than its collider. */
const held = (o) => new Group().add(o);
const near = (d) => Math.hypot(player.x - top[0], player.z - top[2]) < d;

/** The laboratory's own machine still turns behind the yard. */
function Gears() {
  const big = useRef(), small = useRef(), m = useMemo(() => ({ big: part('lab', 'gearBig'), small: part('lab', 'gearSmall') }), []), [x, y, z] = places.lab.anchors.gears.p;
  useFrame((_, dt) => { big.current.rotation.z += 0.32 * dt; small.current.rotation.z -= 0.32 * dt * (14 / 9); });
  return <group userData={moving} position={[x, y, z]} rotation-y={YAW}><group ref={big}><primitive object={m.big} /></group><group position={[1.72, -0.95, 0]}><group ref={small}><primitive object={m.small} /></group></group></group>;
}

/** Everything that moves is posed from one clock before the player moves, so standing on it is exact. */
function Movers() {
  const list = useMemo(() => steps.filter(moves).map((s) => {
    const [x, y, z] = place(s.x, s.y, s.z), yaw = YAW + s.ry, c = Math.cos(yaw), q = Math.sin(yaw), R = s.w / 2;
    const m = { s, x, y, z, bx: x, by: y, bz: z, yaw, spin: 0, dx: 0, dy: 0, dz: 0, reach: s.w, obj: held(part('climb', s.turn ? `gear${s.i}` : `${s.kind}${s.i}`)), contains: s.turn ? (px, pz) => Math.hypot(px - m.x, pz - m.z) < R : (px, pz) => { const dx = px - m.x, dz = pz - m.z; return Math.abs(dx * c - dz * q) < s.w / 2 + 0.06 && Math.abs(dx * q + dz * c) < s.d / 2 + 0.06; } };
    return m;
  }), []);
  useEffect(() => { world.movers.push(...list); return () => { world.movers = world.movers.filter((m) => !list.includes(m)); }; }, [list]);
  const t = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05); t.current += dt;
    for (const m of list) {
      const { s } = m; m.obj.visible = near(70);
      if (s.turn) { const a = s.turn * dt; m.spin += a; const on = player.ride === m, ox = player.x - m.x, oz = player.z - m.z, c = Math.cos(a), q = Math.sin(a); m.dx = on ? ox * c + oz * q - ox : 0; m.dz = on ? -ox * q + oz * c - oz : 0; if (on) player.yaw += a; m.obj.position.set(m.x, m.y, m.z); m.obj.rotation.y = m.yaw + m.spin; continue; }
      const w = (t.current / s.period) * TAU, k = Math.sin(w), e = 0.5 - 0.5 * Math.cos(w), hold = e * e * (3 - 2 * e), nx = m.bx + Math.cos(m.yaw) * (s.slide ?? 0) * k, nz = m.bz - Math.sin(m.yaw) * (s.slide ?? 0) * k, ny = m.by + (s.lift ?? 0) * hold;
      m.dx = nx - m.x; m.dy = ny - m.y; m.dz = nz - m.z; m.x = nx; m.y = ny; m.z = nz; m.obj.position.set(nx, ny, nz); m.obj.rotation.set(0, m.yaw, s.kind === 'swing' ? -k * 0.05 : 0, 'YXZ');
    }
  }, -3);
  return list.map((m) => <primitive key={m.s.i} object={m.obj} />);
}

/** A slow arm at shin height. Jump it, or it carries you off. */
function Arms() {
  const list = useMemo(() => steps.filter((s) => s.sweep).map((s) => ({ s, p: place(s.x, s.y, s.z), a: 0, obj: held(part('climb', 'arm')) })), []), cool = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05); cool.current -= dt; if (!near(45)) return;
    for (const m of list) {
      m.a += m.s.sweep * dt; m.obj.position.set(...m.p); m.obj.rotation.y = m.a; const dx = player.x - m.p[0], dz = player.z - m.p[2], h = player.y - m.p[1]; if (h < -0.1 || h > 0.5 || cool.current > 0 || player.climb) continue;
      const c = Math.cos(m.a), q = Math.sin(m.a), u = dx * c - dz * q, v = dx * q + dz * c; if (Math.abs(u) < 2.6 && Math.abs(v) < 0.36) { const w = Math.sign(u) * -1; cool.current = 0.7; player.vx = q * w * 7.5; player.vz = c * w * 7.5; player.vy = 4.6; player.grounded = false; player.ride = null; emit('knock'); }
    }
  }, -3);
  return list.map((m) => <primitive key={m.s.i} object={m.obj} />);
}

function Shards() {
  const list = useMemo(() => steps.filter((s) => s.shard).map((s) => ({ s, p: place(s.x, s.y + 1.15 + (s.lift ?? 0), s.z), k: 1, obj: held(dress(model('climb', 'shard').clone(), { cast: false })) })), []);
  useFrame(({ clock }, dt) => {
    if (!near(60)) return; const t = clock.elapsedTime;
    for (const [i, m] of list.entries()) {
      const mv = world.movers.find((v) => v.s?.i === m.s.i), x = mv?.x ?? m.p[0], z = mv?.z ?? m.p[2], got = run.shards.has(m.s.i); m.k = damp(m.k, got ? 0 : 1, 9, dt); m.obj.visible = m.k > 0.02; m.obj.position.set(x, m.p[1] + Math.sin(t * 1.4 + i) * 0.09 + (1 - m.k) * 1.4, z); m.obj.rotation.y = t * 0.9 + i + (1 - m.k) * 9; m.obj.scale.setScalar(m.k * 0.78);
      if (!got && Math.hypot(player.x - x, player.y + 0.9 - m.p[1], player.z - z) < 0.95) collect(m.s.i);
    }
  });
  return list.map((m) => <primitive key={m.s.i} object={m.obj} />);
}

function Flags() {
  const refs = useRef([]), list = useMemo(() => checks.map((s, i) => { const a = places.climb.anchors[`flag${s.i}`], o = dress(model('climb', 'flag').clone(), { cast: false }); return { a, i, o }; }), []);
  const on = useMemo(() => new Color('#ffb84f'), []), off = useMemo(() => new Color('#6f79b5'), []);
  const mats = useMemo(() => list.map((l) => { const m = new MeshBasicMaterial({ color: off.clone(), side: 2 }); l.o.traverse((n) => { if (n.isMesh) n.material = m; }); return m; }), [list, off]);
  useFrame(({ clock }, dt) => { const t = clock.elapsedTime; list.forEach((l, i) => { const lit = run.on && run.check >= i; mats[i].color.lerp(lit ? on : off, 1 - Math.exp(-6 * dt)); refs.current[i].rotation.y = l.a.yaw + Math.sin(t * 1.7 + i) * 0.22 + Math.sin(t * 4.1 + i) * 0.07; refs.current[i].scale.y = 1 + Math.sin(t * 5 + i) * 0.03; }); });
  return list.map((l, i) => <group key={i} ref={(g) => { refs.current[i] = g; }} position={l.a.p}><primitive object={l.o} /></group>);
}

/** The great crystal over the summit, and the burst when you reach it. */
function Goal() {
  const N = 90, obj = useMemo(() => held(dress(model('climb', 'goal'), { cast: false })), []), o = useMemo(() => new Object3D(), []), seeds = useMemo(() => Array.from({ length: N }, () => [Math.random() * TAU, 2 + Math.random() * 5, 3 + Math.random() * 6, Math.random()]), []);
  const bits = useMemo(() => { const m = new InstancedMesh(new BoxGeometry(0.11, 0.11, 0.02), new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false }), N); ['#ffb84f', '#74ebe4', '#ff7dc4', '#fff2df'].forEach((c, k) => { for (let i = k; i < N; i += 4) m.setColorAt(i, new Color(c)); }); m.frustumCulled = false; m.visible = false; return m; }, []);
  useEffect(() => () => { bits.geometry.dispose(); bits.material.dispose(); bits.dispose(); }, [bits]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a = (world.time ?? 0) - run.burst; obj.position.set(top[0], top[1] + 2.3 + Math.sin(t * 0.9) * 0.12, top[2]); obj.rotation.y = t * 0.45 + (a < 3 ? (3 - a) * 4 : 0); obj.scale.setScalar(a < 1.2 ? 1 + Math.sin(a * 2.6) * 0.25 : 1);
    bits.visible = a >= 0 && a < 3.2; if (bits.visible) { seeds.forEach(([q, v, up, r], i) => { o.position.set(top[0] + Math.cos(q) * v * (1 - Math.exp(-a * 1.6)), top[1] + 2.2 + up * a - 4.2 * a * a * 0.6, top[2] + Math.sin(q) * v * (1 - Math.exp(-a * 1.6))); o.rotation.set(a * 5 * r, a * 7, q); o.scale.setScalar(Math.max(0, 1 - a / 3.2) * (0.6 + r)); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }); bits.instanceMatrix.needsUpdate = true; }
  });
  return <><primitive object={obj} /><primitive object={bits} /></>;
}

/** The reward: a small sky crystal that keeps you company from then on. */
function Companion() {
  const have = useStore((s) => s.champion), ref = useRef(), obj = useMemo(() => dress(model('climb', 'shard').clone(), { cast: false }), []), p = useRef({ x: 0, y: 0, z: 0, init: false });
  useFrame(({ clock }, dt) => { const g = ref.current, q = p.current; if (!g) return; const t = clock.elapsedTime, a = player.yaw + 2.5 + Math.sin(t * 0.5) * 0.5, x = player.x + Math.sin(a) * 0.75, y = player.y + 1.55 + Math.sin(t * 1.6) * 0.1, z = player.z + Math.cos(a) * 0.75; if (!q.init || Math.hypot(q.x - x, q.z - z) > 6) Object.assign(q, { x, y, z, init: true }); q.x = damp(q.x, x, 5, dt); q.y = damp(q.y, y, 5, dt); q.z = damp(q.z, z, 5, dt); g.position.set(q.x, q.y, q.z); g.rotation.y = t * 1.2; });
  return have ? <group ref={ref} scale={0.38}><primitive object={obj} /></group> : null;
}

function Referee() {
  const flat = useMemo(() => steps.filter((s) => !moves(s)).map((s) => { const [x, y, z] = place(s.x, s.y, s.z), a = YAW + s.ry; return { i: s.i, x, y, z, c: Math.cos(a), q: Math.sin(a), w: s.w / 2 + 0.3, d: s.d / 2 + 0.3 }; }), []);
  useFrame((_, raw) => {
    let on = -1; if (player.grounded && near(14)) { if (player.ride?.s) on = player.ride.s.i; else for (const f of flat) if (Math.abs(player.y - f.y) < 0.12) { const dx = player.x - f.x, dz = player.z - f.z; if (Math.abs(dx * f.c - dz * f.q) < f.w && Math.abs(dx * f.q + dz * f.c) < f.d) { on = f.i; break; } } }
    player.glide = !player.grounded && (player.glide || (!run.on && near(13) && player.y > L.y + 5 && player.vy < -4)); track(Math.min(raw, 0.05), on);
  }, -1.9);
  return null;
}

export default function Climb() {
  const still = useMemo(() => dress(model('climb', 'climb')), []);
  return <><group position={[L.x, L.y, L.z]} rotation-y={L.yaw}><primitive object={still} /><Signs list={places.climb.signs} /></group><Gears /><group userData={moving}><Movers /><Arms /></group><Shards /><Flags /><Goal /><Companion /><Referee /></>;
}
