import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AnimationMixer, LoopOnce } from 'three';
import { assets } from '../scenes/assets.js';
import { solidMaterial, glowMaterial } from '../scenes/materials.js';
import { player, view, input, world } from '../systems/runtime.js';
import { useStore, isBlocked } from '../systems/store.js';
import { floorAt, resolve } from '../systems/collision.js';
import { attachInput } from '../systems/input.js';
import { scan } from '../systems/interactions.js';
import { emit } from '../systems/audio.js';
import { damp, dampAngle, clamp, lerp } from '../world/math.js';
import { locations } from '../data/locations.js';

const JOG = 4.1, SPRINT = 7.4, GRAVITY = 21, JUMP = 7.6, COYOTE = 0.1, BUFFER = 0.13;

export default function Player() {
  const el = useThree((s) => s.gl.domElement);
  const root = useRef(), state = useRef({ air: 0, buffer: 0, phase: 0, w: { Idle: 1, Walk: 0, Run: 0, Jump: 0, Land: 0 }, foot: 0, place: 0 });

  const { rig, mixer, act } = useMemo(() => {
    const rig = assets.character, solid = solidMaterial({ rim: 1.1 }), glow = glowMaterial({ boost: 1.6 });
    rig.traverse((o) => { if (o.isMesh) { const g = o.material.name === 'glow' || o.material.userData.glow; o.material = g ? glow : solid; o.material.userData.glow = g; o.castShadow = true; o.receiveShadow = !g; o.frustumCulled = false; } });
    const mixer = new AnimationMixer(rig), act = {};
    for (const c of assets.characterClips) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'Idle' ? 1 : 0); act[c.name] = a; if (c.name === 'Jump' || c.name === 'Land') { a.setLoop(LoopOnce); a.clampWhenFinished = true; } }
    return { rig, mixer, act };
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
      if (d < (player.auto.near ?? 0.25) || s.stuck > 0.7 || store.panel || store.menu) { player.auto = null; s.stuck = 0; } else { wx = dx / d; wz = dz / d; target = Math.min(player.auto.speed, 1.2 + d * 2.4); }
      if (free && (input.x || input.y)) player.auto = null;
    } else if (free && (input.x || input.y)) {
      const l = Math.hypot(input.x, input.y), c = Math.cos(view.yaw), q = Math.sin(view.yaw), f = input.y / l, r = input.x / l;
      wx = -q * f + c * r; wz = -c * f - q * r; target = input.run ? SPRINT : JOG;
    }
    const grip = player.grounded ? (target ? 11 : 14) : 3.2;
    player.vx = damp(player.vx, wx * target, grip, dt); player.vz = damp(player.vz, wz * target, grip, dt);
    if (target) player.yaw = dampAngle(player.yaw, Math.atan2(wx, wz), player.grounded ? 13 : 6, dt);

    // ---- jump: a little forgiveness on both sides of the ledge ----
    if (input.jump) { input.jump = false; if (free) s.buffer = BUFFER; }
    s.buffer -= dt; s.air = player.grounded ? 0 : s.air + dt;
    if (s.buffer > 0 && s.air < COYOTE && player.vy <= 0.01) { player.vy = JUMP; player.grounded = false; s.buffer = 0; s.air = COYOTE; if (player.ride && dt) { player.vx += player.ride.dx / dt; player.vz += player.ride.dz / dt; } player.ride = null; act.Jump.reset().play(); emit('jump'); }

    // ---- integrate in short steps so a slow frame cannot tunnel through a wall ----
    const travel = Math.hypot(player.vx, player.vz) * dt, n = Math.max(1, Math.ceil(travel / 0.2)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const p = resolve(player.x + player.vx * h, player.z + player.vz * h, player.y);
      if (p.blocked) { player.vx = lerp(player.vx, (p.x - player.x) / h, 0.6); player.vz = lerp(player.vz, (p.z - player.z) / h, 0.6); }
      player.x = p.x; player.z = p.z;
    }
    if (player.ride) { player.x += player.ride.dx; player.z += player.ride.dz; }
    const floor = floorAt(player.x, player.z, player.y), ride = floorAt.ride;
    if (player.grounded && player.y - floor < 0.42) { player.y = player.y > floor ? floor : damp(player.y, floor, 22, dt); player.vy = 0; player.ride = ride; } else {
      const fall = player.vy; player.grounded = false; player.ride = null; player.vy -= GRAVITY * dt; player.y += player.vy * dt;
      if (player.y <= floor && player.vy <= 0) { player.y = floor; player.vy = 0; player.grounded = true; player.ride = ride; if (fall < -4) { player.land = clamp(-fall / 13, 0.35, 1); act.Land.reset().play(); emit('land'); } }
    }
    player.land = damp(player.land, 0, 5.5, dt); player.speed = Math.hypot(player.vx, player.vz);

    // ---- animation: walk and run share one phase so the feet never fight ----
    const v = player.speed, run = clamp((v - 2.2) / 3.0), move = clamp(v / 1.1), air = player.grounded || s.air < 0.06 ? 0 : 1, land = player.grounded ? player.land * (1 - move * 0.75) : 0;
    s.phase = (s.phase + (v * dt) / lerp(1.35, 3.15, run)) % 1;
    const want = { Jump: air, Land: land * (1 - air), Idle: (1 - move) * (1 - air) * (1 - land), Walk: move * (1 - run) * (1 - air) * (1 - land), Run: move * run * (1 - air) * (1 - land) };
    let sum = 0; for (const k in want) { s.w[k] = damp(s.w[k], want[k], k === 'Jump' ? 16 : 12, dt); sum += s.w[k]; }
    for (const k in want) act[k]?.setEffectiveWeight(s.w[k] / sum);
    for (const k of ['Walk', 'Run']) { act[k].setEffectiveTimeScale(0); act[k].time = s.phase * act[k].getClip().duration; }
    mixer.update(dt);
    const foot = Math.floor(s.phase * 2); if (foot !== s.foot) { s.foot = foot; if (player.grounded && v > 1) emit('step'); }

    root.current.position.set(player.x, player.y, player.z); root.current.rotation.y = player.yaw;
    if (free) scan();
    if ((s.place += dt) > 0.3) { s.place = 0; let id = null; for (const l of locations) if (Math.hypot(player.x - l.x, player.z - l.z) < l.radius + 1.5) id = l.id; if (id && id !== store.location) store.set({ location: id }); }
    world.time = (world.time ?? 0) + dt;
  }, -2);

  return <group ref={root}><primitive object={rig} /></group>;
}
