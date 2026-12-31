// Development only: lets browser checks read and drive the live game. main.jsx loads it behind import.meta.env.DEV.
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

window.__sim = { ...runtime, store: useStore, ...collision, placeAt, travelTo, points, interact, doors, toggleDoor, scooter, toggleScooter, roomAt, run, ride, climb };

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
