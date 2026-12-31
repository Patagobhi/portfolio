// Development only: lets browser checks read and drive the live game. main.jsx loads it behind import.meta.env.DEV.
import { addEffect, addAfterEffect } from '@react-three/fiber';
import * as runtime from './runtime.js';
import { useStore } from './store.js';
import * as collision from './collision.js';
import { placeAt, travelTo } from './travel.js';
import { points, interact } from './interactions.js';
import { doors, toggleDoor } from './doors.js';
import { scooter, toggleScooter } from './scooter.js';
import { roomAt } from './rooms.js';
import { run } from '../climb/run.js';
import { ride } from '../wheel/ride.js';
import * as climb from '../data/climb.js';
import { audioState, songElement } from './audio.js';
import { places } from '../world/generated/index.js';
import { cull } from '../scenes/visibility.js';

window.__sim = { ...runtime, store: useStore, ...collision, placeAt, travelTo, points, interact, doors, toggleDoor, scooter, toggleScooter, roomAt, run, ride, climb, cull, audioState, songElement };

// Contact sheet for reviewing poses and places: snap() photographs the player from beside him, shoot() any view, show() lays the pictures over the page.
const S = window.__sim, wait = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise((r) => requestAnimationFrame(r)); let sheet = null, cell = 0;
const clear = () => { sheet ??= Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }); sheet.style.cssText = 'position:fixed;inset:0;z-index:9999;width:100%;height:100%;display:none'; document.body.append(sheet); sheet.getContext('2d').clearRect(0, 0, 1280, 720); cell = 0; };
const grab = (label) => { const src = document.querySelector('.stage canvas'), i = cell++, g = sheet.getContext('2d'), x = (i % 4) * 320, y = (i >> 2) * 360, w = (src.height * 320) / 360; g.drawImage(src, (src.width - w) / 2, 0, w, src.height, x, y, 320, 360); g.fillStyle = '#fff'; g.font = '18px sans-serif'; g.fillText(label, x + 8, y + 22); };
const aim = (side = 1.9, h = 1.1, front = 1.6, fov = 40) => { const p = S.player, f = [Math.sin(p.yaw), Math.cos(p.yaw)]; window.__cam([p.x + f[1] * side + f[0] * front, p.y + h, p.z - f[0] * side + f[1] * front], [p.x, p.y + 0.75, p.z], fov); };
const go = (x, z, yaw = 0, y = S.world.ground.at(x, z)) => { Object.assign(S.player, { x, z, y, yaw, vx: 0, vy: 0, vz: 0, grounded: true, climb: null, teleport: S.player.teleport + 1 }); S.view.yaw = yaw + Math.PI; };
Object.assign(S.fx, { intro: 1 });
window.__pose = { free: () => S.store.getState().set({ phase: "world", panel: null, menu: null, travelling: null }), wait, frame, clear, go, aim, show: (on = true) => { sheet.style.display = on ? 'block' : 'none'; }, snap: async (label, ...a) => { aim(...a); await frame(); aim(...a); await frame(); aim(...a); await frame(); grab(label); }, shoot: async (label, p, t, fov) => { window.__cam(p, t, fov); await frame(); await frame(); await frame(); grab(label); } };

// A bot that walks and jumps the whole climb the way a visitor would, so a change to the course cannot quietly make it impossible.
window.__climb = async (from = 0, to = S.climb.steps.length - 1, tries = 4) => {
  const { steps, place, YAW } = S.climb, { player: p, input: q, view, world } = S, log = [], C = Math.cos, N = Math.sin;
  const spot = (s, u) => { const m = world.movers.find((v) => v.s?.i === s.i), [x, y, z] = place(s.x, s.y, s.z), a = YAW + s.ry, k = -u; return { x: (m?.x ?? x) + C(a) * k, y: m?.y ?? y, z: (m?.z ?? z) - N(a) * k, m }; }; // u runs along the route
  const side = Math.sign((() => { const a = spot(steps[0], 1), b = place(steps[1].x, steps[1].y, steps[1].z), c = place(steps[0].x, steps[0].y, steps[0].z); return (a.x - c[0]) * (b[0] - c[0]) + (a.z - c[2]) * (b[2] - c[2]); })()) || 1;
  const at = (s, u) => spot(s, u * side), head = (t) => { view.yaw = Math.atan2(t.x - p.x, t.z - p.z) + Math.PI; return Math.hypot(t.x - p.x, t.z - p.z); };
  const on = (s) => { const c = at(s, 0); return p.grounded && Math.abs(p.y - c.y) < 0.25 && Math.hypot(p.x - c.x, p.z - c.z) < Math.max(s.w, s.d) / 2 + 0.4; };
  const put = (s) => { const c = at(s, s.w > 3 && !s.turn ? -s.w / 2 + 0.6 : 0); Object.assign(p, { x: c.x, y: c.y + 0.02, z: c.z, vx: 0, vy: 0, vz: 0, grounded: true, climb: null, fell: 0, teleport: p.teleport + 1 }); };
  const T0 = performance.now(); put(steps[from]); await wait(200);
  for (let i = from; i < to; i++) {
    const a = steps[i], b = steps[i + 1]; let ok = false, n = 0, how = '';
    for (; n < tries && !ok; n++) {
      const t0 = performance.now(); let jumped = false, ready = false;
      while (performance.now() - t0 < 11000) {
        await frame(); if (on(b) && b.y > a.y - 9 && (!on(a) || Math.abs(p.y - at(b, 0).y) < Math.abs(p.y - at(a, 0).y))) { ok = true; break; }
        if (p.climb) { how = ' ledge'; continue; }
        const goal = at(b, -b.w / 2 + Math.min(0.75, b.w * 0.35)), edge = at(a, a.w / 2 - 0.25), gap = Math.hypot(goal.x - edge.x, goal.z - edge.z), rise = goal.y - p.y;
        if (p.grounded && !jumped) {
          if (!ready) { q.run = false; if (b.lift ? rise > 1.4 : a.lift ? rise > 1.6 : false) { q.y = 0; if (head(at(a, 0)) > 0.35) q.y = 0.5; continue; } const back = at(a, a.w > 1.6 ? -0.1 : 0); if (a.w < 3.2 && head(back) > 0.4 && performance.now() - t0 < 2500) { q.y = 0.6; continue; } ready = true; }
          if (a.w >= 3.2 && !a.turn && Math.hypot(edge.x - p.x, edge.z - p.z) > 0.5) { head(edge); q.y = 1; q.run = false; continue; }
          const d = head(goal); q.y = 1; q.run = gap > 2.3; const f = S.floorAt(p.x + ((goal.x - p.x) / d) * 0.3, p.z + ((goal.z - p.z) / d) * 0.3, p.y); if (Math.abs(f - p.y) > 0.3 || (rise > 0.3 && d < 1.15)) { q.jump = true; jumped = true; }
        } else { const c = at(b, -b.w / 2 + Math.min(0.9, b.w * 0.45)), d = head(c); q.y = d < 0.25 ? 0 : 1; if (p.grounded && performance.now() - t0 > 600) { await wait(60); if (!on(b)) break; } if (p.y < Math.min(a.y, b.y) + 0.5 - 4 + S.world.ground.at(p.x, p.z) - 0) break; }
      }
      q.y = 0; q.run = false; if (!ok) { put(a); await wait(250); }
    }
    log.push(`${i}>${i + 1} ${a.kind}>${b.kind} ${ok ? (n > 1 ? `try ${n}` : 'ok') : 'FAIL'}${how}`); if (!ok) { put(b); await wait(200); }
  }
  q.y = 0; return { time: ((performance.now() - T0) / 1000).toFixed(1), bad: log.filter((l) => !l.endsWith('ok')), log };
};

/** Frame cost from a place: median and slowest-twentieth frame time, draw calls and triangles of one whole frame. */
window.__cost = async (p, t, n = 70) => { window.__cam(p, t, 54); await wait(700); const info = window.__gl?.info; if (info) { info.autoReset = false; info.reset(); } const f = []; let l = performance.now(); for (let i = 0; i < n; i++) { await frame(); const k = performance.now(); f.push(k - l); l = k; } f.sort((a, b) => a - b); const r = { ms: +f[n >> 1].toFixed(1), p95: +f[Math.floor(n * 0.95)].toFixed(1), calls: info && Math.round(info.render.calls / n), tris: info && Math.round(info.render.triangles / n / 1000) + 'k', hidden: [...S.cull.hidden] }; if (info) info.autoReset = true; return r; };

/** Walks the camera round the island, and compares each view with culling on and off. Any difference means something visible was hidden. */
window.__cullTest = async (n = 24) => {
  const g = Object.assign(document.createElement('canvas'), { width: 160, height: 90 }).getContext('2d', { willReadFrequently: true }), src = document.querySelector('.stage canvas'), pic = async () => { await frame(); g.drawImage(src, 0, 0, 160, 90); return g.getImageData(0, 0, 160, 90).data; }; const out = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, r = 14 + 40 * Math.sqrt((i + 0.5) / n), x = Math.cos(a) * r, z = Math.sin(a) * r, y = S.world.ground.at(x, z), t = a + 2.4 + (i % 5) * 0.4; Object.assign(S.player, { x, z, y, vx: 0, vz: 0, vy: 0, grounded: true }); S.cull.off = false; window.__cam([x, y + 1.9, z], [x + Math.cos(t) * 10, y + 2.3, z + Math.sin(t) * 10], 60); await wait(220); const on = await pic(), hid = [...S.cull.hidden]; S.cull.off = true; await wait(60); const off = await pic(), off2 = (await wait(60), await pic()); S.cull.off = false;
    let d = 0, noise = 0; for (let k = 0; k < on.length; k += 4) { if (Math.abs(on[k] - off[k]) + Math.abs(on[k + 1] - off[k + 1]) + Math.abs(on[k + 2] - off[k + 2]) > 70) d++; if (Math.abs(off2[k] - off[k]) + Math.abs(off2[k + 1] - off[k + 1]) + Math.abs(off2[k + 2] - off[k + 2]) > 70) noise++; } out.push({ i, hid, d, noise });
  }
  return { views: n, withHidden: out.filter((o) => o.hid.length).length, hiddenTotal: out.reduce((q, o) => q + o.hid.length, 0), worst: out.map((o) => o.d - o.noise).sort((p, q) => q - p).slice(0, 4), list: out.filter((o) => o.hid.length).map((o) => `${o.i}:${o.hid.join('+')} d${o.d} n${o.noise}`) };
};

/** Where the time goes: script time and graphics-card time of whole frames, separately. `off` runs with features removed one at a time, so each one shows its price. */
const T = { js: [], gpu: [], gap: [], on: false, last: 0, start: 0, q: [], live: null };
addEffect((t) => { if (!T.on) return; if (T.last) T.gap.push(t - T.last); T.last = t; T.start = performance.now(); const gl = window.__gl?.getContext(); T.ext ??= gl?.getExtension('EXT_disjoint_timer_query_webgl2'); if (T.ext && !T.live) { T.live = gl.createQuery(); gl.beginQuery(T.ext.TIME_ELAPSED_EXT, T.live); } });
addAfterEffect(() => { if (!T.on) return; T.js.push(performance.now() - T.start); const gl = window.__gl?.getContext(); if (T.live) { gl.endQuery(T.ext.TIME_ELAPSED_EXT); T.q.push(T.live); T.live = null; } while (T.q.length && gl.getQueryParameter(T.q[0], gl.QUERY_RESULT_AVAILABLE)) { const q = T.q.shift(); if (!gl.getParameter(T.ext.GPU_DISJOINT_EXT)) T.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } });
const mid = (a, k = 0.5) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(2) : null; };
window.__profile = async (ms = 1200, during) => {
  const info = window.__gl?.info; if (info) { info.autoReset = false; info.reset(); } Object.assign(T, { js: [], gpu: [], gap: [], last: 0, on: true }); const heap = performance.memory?.usedJSHeapSize; if (during) await during(); else await wait(ms); T.on = false;
  const n = T.js.length || 1, r = { frames: n, fps: +(1000 / (T.gap.reduce((a, b) => a + b, 0) / T.gap.length)).toFixed(0), gap95: mid(T.gap, 0.95), worst: mid(T.gap, 1), js: mid(T.js), js95: mid(T.js, 0.95), gpu: mid(T.gpu), gpu95: mid(T.gpu, 0.95), calls: info && Math.round(info.render.calls / n), ktris: info && Math.round(info.render.triangles / n / 1000), heapMB: heap && Math.round(performance.memory.usedJSHeapSize / 1e6), geo: info?.memory.geometries, tex: info?.memory.textures, programs: info?.programs?.length }; if (info) info.autoReset = true; return r;
};
/** The same tour every time: stand, walk, run, ride and look round at each place. */
window.__tour = async (list = ['idle', 'jog', 'run', 'turn', 'studio', 'arcade', 'hall', 'climb', 'wheel', 'map', 'panel']) => {
  const p = S.player, q = S.input, st = S.store.getState, out = {}, at = async (id) => { S.placeAt(id); await wait(500); };
  const spin = async (ms = 1500) => { const t0 = performance.now(), y = S.view.yaw; while (performance.now() - t0 < ms) { S.view.yaw = y + ((performance.now() - t0) / ms) * 6.283; await frame(); } };
  const inside = async (id) => { const d = S.doors.find((v) => v.id === id), r = places[id].anchors.room.p; if (!d.open) S.toggleDoor(d); Object.assign(p, { x: d.x + d.s * 2, z: d.z + d.c * 2, y: d.y, yaw: Math.atan2(-d.s, -d.c), teleport: p.teleport + 1 }); S.view.yaw = p.yaw + Math.PI; await wait(350); const go = async () => { q.y = 1; await wait(900); q.y = 0; S.view.yaw += 1; await wait(600); }; return __profile(0, go); };
  for (const k of list) {
    if (k === 'idle') { await at('plaza'); out[k] = await __profile(); } if (k === 'jog') { await at('plaza'); q.y = 1; out[k] = await __profile(1500); q.y = 0; } if (k === 'run') { await at('studio'); S.view.yaw += 3.1; q.y = 1; q.run = true; out[k] = await __profile(1500); q.y = 0; q.run = false; }
    if (k === 'turn') { await at('plaza'); out[k] = await __profile(0, spin); } if (['studio', 'arcade', 'hall'].includes(k)) out[k] = await inside(k);
    if (k === 'climb') { const s = S.climb.steps[20], [x, y, z] = S.climb.place(s.x, s.y, s.z); Object.assign(p, { x, y: y + 0.05, z, vy: 0, teleport: p.teleport + 1 }); await wait(400); out[k] = await __profile(0, spin); } if (k === 'wheel') { await at('wheel'); out[k] = await __profile(0, spin); }
    if (k === 'map' || k === 'panel') { await at('plaza'); out[k] = await __profile(0, async () => { st().set(k === 'map' ? { menu: 'map' } : { panel: { type: 'skills' } }); await wait(900); }); st().set({ menu: null, panel: null }); await wait(300); }
  }
  return out;
};
/** Remove one thing at a time and see what a frame costs without it: [without, with] in ms, measured next to each other because small graphics chips change speed as they warm up. */
window.__price = async (names = ['shadow', 'grass', 'flora', 'dome', 'sea', 'puffs', 'ground', 'places', 'fountain', 'msaa', 'bloom', 'post'], ms = 450, warm = 2500) => {
  const { scene, setDpr } = window.__three, out = {}, F = window.__post, set = {}; window.__hold = true; setDpr(window.__dpr ?? 1); await wait(warm);
  const lights = []; scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) lights.push(o); }); set.shadow = (on) => lights.forEach((o) => { o.shadow.autoUpdate = on; });
  const m = F?.c.multisampling; set.msaa = (on) => { F.c.multisampling = on ? m : 0; }; set.post = (on) => { F.skip = !on; }; set.bloom = (on) => { F.final.enabled = on; F.plain.enabled = !on; };
  const mask = (n) => (on) => scene.traverse((o) => { if (n === 'places' ? /^place-/.test(o.name) : o.name === n) o.traverse((c) => { if (!on) { c.userData.lm ??= c.layers.mask; c.layers.mask = 0; } else if (c.userData.lm !== undefined) { c.layers.mask = c.userData.lm; delete c.userData.lm; } }); });
  const read = async () => { await wait(120); return +(1000 / (await __profile(ms)).fps).toFixed(1); };
  for (const n of names) { if (!F && /msaa|bloom|post/.test(n)) continue; const f = set[n] ?? mask(n); f(false); const a = await read(); f(true); out[n] = [a, await read()]; }
  window.__hold = false; return out;
};
