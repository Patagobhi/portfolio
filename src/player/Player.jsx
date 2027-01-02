import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AnimationMixer, Color, LoopOnce, MeshBasicMaterial, ShaderMaterial } from 'three';
import { ORDER } from '../scenes/order.js';
import { assets } from '../scenes/assets.js';
import { heroMaterial } from '../scenes/materials.js';
import { player, view, input, world, fx } from '../systems/runtime.js';
import { useStore, isBlocked } from '../systems/store.js';
import { floorAt, resolve, ceilingAt, ledgeAt } from '../systems/collision.js';
import { attachInput } from '../systems/input.js';
import { scan } from '../systems/interactions.js';
import { emit } from '../systems/audio.js';
import { damp, dampAngle, clamp, lerp } from '../world/math.js';
import { roomAt } from '../systems/rooms.js';
import { scooter, park, leaveAtDoor } from '../systems/scooter.js';
import { locations } from '../data/locations.js';
import { moving } from '../scenes/shadows.js';
import { Body } from './body.js';

const JOG = 4.1, SPRINT = 7.4, GRAVITY = 21, FALL = 27, JUMP = 7.9, CRUISE = 8.4, DASH = 11.4, WHEEL = 0.107, COYOTE = 0.12, BUFFER = 0.13;

// Metres covered by one full cycle of each clip. tools/blender/12_hero_rig.py builds the footwork from the same numbers, so a planted foot stays where it is.
const STRIDE = { Walk: 1.0, Jog: 2.05, Run: 3.3 };
const HEAD = 1.62, CLIPS = ['Idle', 'Walk', 'Jog', 'Run', 'Jump', 'Fall', 'Land', 'Stop', 'Look', 'Interact', 'Climb', 'Sit', 'Ride', 'Push'], ONCE = new Set(['Jump', 'Land', 'Stop', 'Look', 'Interact']);

/** Pull up onto a ledge: hang, haul, step over. The ledge may be moving. */
function climb(s, dt) {
  const c = player.climb, m = c.ride; if (m) for (const k of ['x', 'z']) for (const p of [`${k}0`, `${k}1`, `e${k}`]) c[p] += m[`d${k}`]; if (m?.dy) { c.y0 += m.dy; c.y1 += m.dy; }
  c.t = Math.min(1, c.t + dt / c.len); const up = clamp((c.t - 0.12) / 0.62), over = clamp((c.t - 0.5) / 0.5), e = (v) => v * v * (3 - 2 * v), bx = c.ex - Math.sin(player.yaw) * 0.36, bz = c.ez - Math.cos(player.yaw) * 0.36, near = e(clamp(c.t / 0.2));
  player.x = lerp(lerp(c.x0, bx, near), c.x1, e(over)); player.z = lerp(lerp(c.z0, bz, near), c.z1, e(over)); player.y = lerp(c.y0, c.y1, e(up)); player.vy = 0; player.fell = 0;
  if (c.t >= 1) { player.climb = null; player.grounded = true; player.y = c.y1; player.ride = m; player.vx = Math.sin(player.yaw) * 1.6; player.vz = Math.cos(player.yaw) * 1.6; s.high = player.y; s.air = 0; }
}

/** Scooter handling: it can only go where it points, turns wider at speed, coasts, and gets its speed from kicks. */
function drive(s, wx, wz, target, dt) {
  const k = scooter, want = target ? Math.atan2(wx, wz) : player.yaw, diff = Math.atan2(Math.sin(want - player.yaw), Math.cos(want - player.yaw)), back = Math.abs(diff) > 2.1 && k.v > 2.4;
  const rate = lerp(5.2, 2.5, clamp(k.v / DASH)), turn = back || !target ? 0 : clamp(diff * 5, -rate, rate); player.yaw += turn * dt;
  const kicking = target > 0 && !back && player.grounded && k.v < target * 0.9; s.kick = damp(s.kick ?? 0, kicking || (k.push > 0 && k.push < 0.62) ? 1 : 0, 9, dt);
  if (kicking || k.push > 0) { const was = k.push; k.push += dt * 1.55; if (was < 0.18 && k.push >= 0.18 && kicking) emit('push'); if (k.push >= 1) k.push = kicking ? k.push - 1 : 0; }
  if (back) k.v = damp(k.v, 0, 4.2, dt); else if (target) { const stroke = k.push > 0.12 && k.push < 0.55 ? 1.9 : 0.5; k.v = damp(k.v, target * (1 - Math.min(0.35, Math.abs(diff) * 0.22)), k.v < target ? 1.15 * stroke : 1.2, dt); } else k.v = damp(k.v, 0, k.v < 1 ? 5 : 0.95, dt);
  k.steer = damp(k.steer, clamp(turn * lerp(0.3, 0.1, clamp(k.v / 8)), -0.6, 0.6), 10, dt); k.lean = damp(k.lean, clamp(-turn * k.v * 0.021, -0.42, 0.42), 7, dt); k.spin = (k.spin + (k.v * dt) / WHEEL) % (Math.PI * 200);
  if (player.grounded) { player.vx = Math.sin(player.yaw) * k.v; player.vz = Math.cos(player.yaw) * k.v; }
}

/** A soft contact shadow straight below him. In the air it shows where he will land. */
function Landing() {
  const ref = useRef(), m = useMemo(() => new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float a; void main(){ gl_FragColor=vec4(.035,.02,.10,a*smoothstep(1.,.15,length(v))); }' }), []);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(() => { const f = player.seat || player.climb ? -99 : floorAt(player.x, player.z, player.y), h = player.y - f, g = ref.current; g.visible = h < 14; if (!g.visible) return; g.position.set(player.x, f + 0.025, player.z); g.scale.setScalar(0.42 + Math.min(0.3, h * 0.07)); m.uniforms.a.value = h < 0.05 ? 0.42 : Math.max(0.2, 0.62 - h * 0.05); }, -1.5);
  return <mesh ref={ref} material={m} rotation-x={-Math.PI / 2} renderOrder={2}><planeGeometry args={[2, 2]} /></mesh>;
}

export default function Player() {
  const el = useThree((s) => s.gl.domElement);
  const root = useRef(), lean = useRef(), state = useRef({ air: 0, buffer: 0, phase: 0, w: Object.fromEntries(CLIPS.map((n) => [n, n === 'Idle' ? 1 : 0])), foot: 0, place: 0, still: 0, look: 0, stop: 0, use: 0, high: 0 });

  const { rig, mixer, act, body } = useMemo(() => {
    const rig = assets.character, glow = new MeshBasicMaterial({ color: new Color(0.16, 1.5, 1.9) }); let skin = null;
    rig.traverse((o) => { if (o.isMesh) { const g = o.material.name === 'glow' || o.material.userData.glow; if (g) o.material = glow; else if (!o.material.userData.hero) { skin ??= heroMaterial(o.material); skin.userData.hero = true; o.material = skin; } glow.userData.glow = true; o.castShadow = true; o.receiveShadow = !g; o.frustumCulled = false; o.renderOrder = ORDER.hero; } });
    const mixer = new AnimationMixer(rig), act = {};
    for (const c of assets.characterClips) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'Idle' ? 1 : 0); act[c.name] = a; if (ONCE.has(c.name)) { a.setLoop(LoopOnce); a.clampWhenFinished = true; } }
    const body = new Body(rig); if (import.meta.env.DEV) window.__body = body;
    return { rig, mixer, act, body };
  }, []);
  useEffect(() => attachInput(el), [el]);
  useEffect(() => () => mixer.stopAllAction(), [mixer]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), s = state.current, store = useStore.getState(), free = !isBlocked(store);
    // ---- wish direction, relative to the camera (or the scripted run-in) ----
    let wx = 0, wz = 0, target = 0;
    if (player.auto) {
      const dx = player.auto.x - player.x, dz = player.auto.z - player.z, d = Math.hypot(dx, dz);
      s.stuck = player.speed < 0.5 ? (s.stuck ?? 0) + dt : 0;
      if (d < (player.auto.near ?? 0.25) * (scooter.riding ? 3 : 1) || s.stuck > 0.7 || store.panel || store.menu) { player.auto = null; s.stuck = 0; } else { wx = dx / d; wz = dz / d; target = Math.min(scooter.riding ? CRUISE : player.auto.speed, 1.2 + d * 2.4); }
      if (free && (input.x || input.y)) player.auto = null;
    } else if (free && (input.x || input.y)) {
      const l = Math.hypot(input.x, input.y), push = Math.min(1, Math.max(0.34, l)), c = Math.cos(view.yaw), q = Math.sin(view.yaw), f = input.y / l, r = input.x / l;
      wx = -q * f + c * r; wz = -c * f - q * r; target = push * (scooter.riding ? (input.run ? DASH : CRUISE) : input.run ? SPRINT : JOG);
    }
    if (player.seat || player.climb) { wx = wz = target = 0; if (player.seat && free) input.jump = false; }
    if (s.use > 0) { s.use -= dt; if (target) s.use = Math.min(s.use, 0.12); }
    // letting go at a run: he digs his heels in instead of stopping dead
    if (!target && s.target > 4.6 && player.grounded && player.speed > 4.4 && !scooter.riding) { s.stop = 1; act.Stop.reset().play(); emit('step'); } if (target || !player.grounded) s.stop = Math.min(s.stop, 0.2); s.stop = Math.max(0, s.stop - dt * 1.7); s.target = target;
    const grip = player.grounded ? (target ? 11 : s.stop > 0.3 ? 6.5 : 14) : player.glide ? 0.9 : target ? 4.4 : 1.6;
    if (scooter.riding) drive(s, wx, wz, target, dt);
    else {
      player.vx = damp(player.vx, wx * target * (player.glide ? 1.7 : 1), grip, dt); player.vz = damp(player.vz, wz * target * (player.glide ? 1.7 : 1), grip, dt);
      if (target) player.yaw = dampAngle(player.yaw, Math.atan2(wx, wz), player.grounded ? 13 : 7, dt);
    }

    // ---- jump: a little forgiveness on both sides of the ledge ----
    if (input.jump) { input.jump = false; if (free && !player.climb && !player.seat) s.buffer = BUFFER; }
    s.buffer -= dt; s.air = player.grounded ? 0 : s.air + dt;
    if (s.buffer > 0 && s.air < COYOTE && player.vy <= 0.01) { player.vy = scooter.riding ? JUMP * 0.78 : JUMP; player.grounded = false; s.buffer = 0; s.air = COYOTE; if (player.ride && dt) { player.vx += player.ride.dx / dt; player.vz += player.ride.dz / dt; player.vy += Math.max(0, (player.ride.dy ?? 0) / dt) * 0.6; } player.ride = null; act.Jump.reset().play(); emit('jump'); }

    if (player.seat) { const q = player.seat; Object.assign(player, { x: q.x, y: q.y, z: q.z, yaw: q.yaw, vx: 0, vy: 0, vz: 0, grounded: true, ride: null, speed: 0 }); }
    else if (player.climb) climb(s, dt);
    else if (fx.intro > 0) { // (he waits above the picture until the title screen has let go of it)
    // ---- integrate in short steps so a slow frame cannot tunnel through a wall ----
    if (player.ride) { player.x += player.ride.dx; player.z += player.ride.dz; if (player.ride.dy) player.y += player.ride.dy; }
    const travel = Math.hypot(player.vx, player.vz) * dt, n = Math.max(1, Math.ceil(travel / 0.2)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const p = resolve(player.x + player.vx * h, player.z + player.vz * h, player.y);
      if (p.blocked) { player.vx = lerp(player.vx, (p.x - player.x) / h, 0.6); player.vz = lerp(player.vz, (p.z - player.z) / h, 0.6); }
      player.x = p.x; player.z = p.z;
    }
    if (scooter.riding) scooter.v = Math.max(0, player.vx * Math.sin(player.yaw) + player.vz * Math.cos(player.yaw)); // walls take the speed away
    const floor = floorAt(player.x, player.z, player.y), ride = floorAt.ride;
    if (player.grounded && player.y - floor < 0.42) { player.y = player.y > floor ? floor : damp(player.y, floor, 22, dt); player.vy = 0; player.ride = ride; s.high = player.y; } else {
      // the arc: light near the top, heavier on the way down
      const fall = player.vy, g = fall > 1.6 ? GRAVITY : fall > -1.2 ? GRAVITY * 0.72 : FALL; if (player.grounded) s.high = player.y; player.grounded = false; player.ride = null; player.vy = Math.max(player.glide ? -3.6 : -26, player.vy - g * dt);
      const roof = player.vy > 0 ? ceilingAt(player.x, player.z, player.y) : 1e9; player.y += player.vy * dt; if (player.y + HEAD > roof) { player.y = roof - HEAD; player.vy = Math.min(0, player.vy); }
      s.high = Math.max(s.high, player.y); player.fell = s.high - player.y;
      if (player.y <= floor && player.vy <= 0) { player.y = floor; player.vy = 0; player.grounded = true; player.ride = ride; player.fell = 0; if (fall < -4) { player.land = clamp(-fall / 13, 0.35, 1); act.Land.reset().play(); emit('land'); if (fx.intro < 1) fx.landed = world.time; } }
      else if (target > 0 && !scooter.riding && player.vy < 4.2 && s.air > 0.08) { // a ledge within reach: hands on it and up
        const l = ledgeAt(player.x, player.z, player.y, player.yaw); if (l) { player.climb = { t: 0, len: l.y - player.y > 1.05 ? 0.62 : 0.46, x0: player.x, y0: player.y, z0: player.z, x1: l.x, y1: l.y, z1: l.z, ex: player.x + Math.sin(player.yaw) * l.d, ez: player.z + Math.cos(player.yaw) * l.d, ride: l.ride }; player.vx = player.vy = player.vz = 0; emit('climb'); }
      }
    }
    }
    player.land = damp(player.land, 0, 5.5, dt); player.speed = Math.hypot(player.vx, player.vz);

    // ---- animation: walk, jog and run share one phase, so the feet never fight ----
    const soft = (t) => t * t * (3 - 2 * t), v = player.speed, jog = soft(clamp((v - 1.6) / 1.7)), run = soft(clamp((v - 4.6) / 2.2)), move = clamp(v / 0.9), air = player.grounded || s.air < 0.06 ? 0 : 1, land = player.grounded ? player.land * (1 - move * 0.75) : 0;
    const spin = dt ? Math.atan2(Math.sin(player.yaw - (s.yaw ?? player.yaw)), Math.cos(player.yaw - (s.yaw ?? player.yaw))) / dt : 0; s.yaw = player.yaw;
    const shuffle = player.grounded && !scooter.riding && !player.seat ? clamp((Math.abs(spin) - 1.2) / 4) * (1 - move) * 0.75 : 0; // turning on the spot takes small steps
    // steps advance with the ground, by the stride that is on screen right now: a step half blended into standing covers half the distance. In the air they wait.
    const w = s.w, pace = Math.max(0.35, w.Walk * STRIDE.Walk + w.Jog * STRIDE.Jog + w.Run * STRIDE.Run); if (player.grounded) s.phase = (s.phase + (v * dt) / pace + shuffle * dt * 1.5) % 1; else s.phase = s.phase < 0.5 ? 0.02 : 0.52;
    // standing about for a while: he looks around. Any input ends it.
    s.still = free && !store.prompt && v < 0.1 && player.grounded && !scooter.riding && !player.seat && !shuffle ? s.still + dt : 0; if (s.still > 6) { s.still = -9; s.look = 5.3; act.Look.reset().play(); } if (v > 0.1 || !player.grounded) s.look = Math.min(s.look, 0.15); s.look = Math.max(0, s.look - dt);
    if (player.reach?.fresh) { player.reach.fresh = false; s.use = 0.8; act.Interact.reset().play(); } if (s.use <= 0) player.reach = null; else if (player.reach) player.yaw = dampAngle(player.yaw, Math.atan2(player.reach.x - player.x, player.reach.z - player.z), 10, dt);
    const want = Object.fromEntries(CLIPS.map((n) => [n, 0])), g = (1 - air) * (1 - land), stop = clamp(s.stop * 1.6), use = clamp(s.use * 5), idle = (1 - move) * g;
    if (player.seat) want[player.seat.sit ? 'Sit' : 'Jump'] = 1; else if (player.climb) want.Climb = 1; else if (scooter.riding) { want.Ride = 1 - s.kick; want.Push = s.kick; } else {
      want.Jump = air * (player.vy > -2 ? 1 : 0); want.Fall = air - want.Jump; want.Land = land * (1 - air); want.Stop = stop * g; want.Interact = use * idle; const rest = 1 - Math.max(stop, use * (1 - move));
      want.Look = clamp(s.look * 3) * idle * rest; want.Idle = idle * rest * (1 - shuffle) * (1 - clamp(s.look * 3)); want.Walk = (move * (1 - jog) * g + shuffle * idle) * rest; want.Jog = move * jog * (1 - run) * g * rest; want.Run = move * run * g * rest;
    }
    if (act.Push) { act.Push.setEffectiveTimeScale(0); act.Push.time = scooter.push * act.Push.getClip().duration; } act.Climb.setEffectiveTimeScale(0); if (player.climb) act.Climb.time = player.climb.t * act.Climb.getClip().duration;
    let sum = 0; for (const k in want) { s.w[k] = damp(s.w[k], want[k], k === 'Climb' ? 26 : k === 'Jump' ? 20 : k === 'Fall' ? 7 : air ? 24 : STRIDE[k] ? 15 : 11, dt); sum += s.w[k]; }
    for (const k in want) act[k]?.setEffectiveWeight(s.w[k] / sum);
    for (const k in STRIDE) { act[k].setEffectiveTimeScale(0); act[k].time = s.phase * act[k].getClip().duration; }
    mixer.update(dt);
    const foot = Math.floor(s.phase * 2); if (foot !== s.foot) { s.foot = foot; if (player.grounded && v > 1 && !scooter.riding) emit('step'); }

    root.current.position.set(player.x, player.y, player.z); root.current.rotation.y = player.yaw; root.current.visible = fx.intro > 0;
    // ---- indoors or out, and where the scooter is ----
    const room = roomAt(player.x, player.z, player.y); if (room !== player.room) { player.room = room; store.set({ room }); if (room && scooter.riding) leaveAtDoor(room); }
    scooter.pop = Math.min(1, scooter.pop + dt * 3.2); lean.current.position.y = scooter.riding ? Math.sin(scooter.pop * Math.PI) * 0.16 : 0;
    if (scooter.riding) Object.assign(scooter, { x: player.x, y: player.y, z: player.z, yaw: player.yaw });
    else if (scooter.follow && player.grounded) { scooter.follow = false; park(player.x - Math.cos(player.yaw) * 1.7, player.z + Math.sin(player.yaw) * 1.7); } // close by, but not in the way of the door
    // he leans into a turn: hard on wheels, a little on foot
    s.turn = damp(s.turn ?? 0, player.grounded ? clamp(-spin * player.speed * 0.0062, -0.2, 0.2) : 0, 9, dt);
    lean.current.rotation.z = player.seat ? player.seat.roll : damp(lean.current.rotation.z, scooter.riding ? scooter.lean : s.turn, 12, dt);
    body.update({ root: root.current, lean: lean.current, dt, spin, still: idle * (1 - shuffle) });
    if (free && !player.climb && !player.seat) scan();
    if ((s.place += dt) > 0.3) { s.place = 0; let id = null; for (const l of locations) if (Math.hypot(player.x - l.x, player.z - l.z) < l.radius + 1.5) id = l.id; if (id && id !== store.location) store.set({ location: id }); }
    world.time = (world.time ?? 0) + dt;
  }, -2);

  return <><group ref={root} userData={moving}><group ref={lean}><primitive object={rig} /></group></group><Landing /></>;
}
