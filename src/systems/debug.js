// Development only: lets browser checks read and drive the live game. main.jsx loads it behind import.meta.env.DEV.
import * as runtime from './runtime.js';
import { useStore } from './store.js';
import * as collision from './collision.js';
import { placeAt, travelTo } from './travel.js';
import { points, lab, interact } from './interactions.js';
import { doors, toggleDoor } from './doors.js';
import { scooter, toggleScooter } from './scooter.js';
import { roomAt } from './rooms.js';

window.__sim = { ...runtime, store: useStore, ...collision, placeAt, travelTo, points, lab, interact, doors, toggleDoor, scooter, toggleScooter, roomAt };

// Contact sheet for reviewing poses and places: snap() photographs the player from beside him, shoot() any view, show() lays the pictures over the page.
const S = window.__sim, wait = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise((r) => requestAnimationFrame(r)); let sheet = null, cell = 0;
const clear = () => { sheet ??= Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }); sheet.style.cssText = 'position:fixed;inset:0;z-index:9999;width:100%;height:100%;display:none'; document.body.append(sheet); sheet.getContext('2d').clearRect(0, 0, 1280, 720); cell = 0; };
const grab = (label) => { const src = document.querySelector('.stage canvas'), i = cell++, g = sheet.getContext('2d'), x = (i % 4) * 320, y = (i >> 2) * 360, w = (src.height * 320) / 360; g.drawImage(src, (src.width - w) / 2, 0, w, src.height, x, y, 320, 360); g.fillStyle = '#fff'; g.font = '18px sans-serif'; g.fillText(label, x + 8, y + 22); };
const aim = (side = 1.9, h = 1.1, front = 1.6, fov = 40) => { const p = S.player, f = [Math.sin(p.yaw), Math.cos(p.yaw)]; window.__cam([p.x + f[1] * side + f[0] * front, p.y + h, p.z - f[0] * side + f[1] * front], [p.x, p.y + 0.75, p.z], fov); };
const go = (x, z, yaw = 0, y = S.world.ground.at(x, z)) => { Object.assign(S.player, { x, z, y, yaw, vx: 0, vy: 0, vz: 0, grounded: true, climb: null, teleport: S.player.teleport + 1 }); S.view.yaw = yaw + Math.PI; };
Object.assign(S.fx, { intro: 1 });
window.__pose = { free: () => S.store.getState().set({ phase: "world", panel: null, menu: null, travelling: null }), wait, frame, clear, go, aim, show: (on = true) => { sheet.style.display = on ? 'block' : 'none'; }, snap: async (label, ...a) => { aim(...a); await frame(); aim(...a); await frame(); aim(...a); await frame(); grab(label); }, shoot: async (label, p, t, fov) => { window.__cam(p, t, fov); await frame(); await frame(); await frame(); grab(label); } };
