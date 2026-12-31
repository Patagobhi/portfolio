// Live minimap. The island is painted once to an off-screen canvas; about 20 times a second we only move, turn and
// stamp that picture, then draw the markers. It reads the player directly, so React never re-renders for it.
import { useEffect, useRef } from 'react';
import { useStore } from '../systems/store.js';
import { player, view } from '../systems/runtime.js';
import { points } from '../systems/interactions.js';
import { scooter } from '../systems/scooter.js';
import { locations, REEL_SPOT } from '../data/locations.js';
import { places } from '../world/generated/index.js';
import { coast, pathLines } from '../world/terrain.js';
import { glyphs } from '../components/glyphs.js';

const RANGE = 27, BAKE = 5, HALF = 74; // metres shown from centre to rim, pixels per metre, half-size of the baked picture
const poi = [...locations, { ...REEL_SPOT, icon: 'reel' }];
let island = null, icons = null;

function paintIsland() {
  const c = document.createElement('canvas'); c.width = c.height = HALF * 2 * BAKE; const g = c.getContext('2d'); g.scale(BAKE, BAKE); g.translate(HALF, HALF);
  const shore = (grow) => { g.beginPath(); for (let i = 0; i <= 160; i++) { const a = (i / 160) * Math.PI * 2, r = coast(a) + grow; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
  shore(1.6); g.fillStyle = '#5fc9b9'; g.fill(); shore(0); g.fillStyle = '#176f72'; g.fill();
  g.strokeStyle = '#e8c49b'; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round';
  for (const l of pathLines) { g.beginPath(); for (const p of l.pts) g.lineTo(p[0], p[1]); g.stroke(); }
  for (const l of locations) { g.beginPath(); g.arc(l.x, l.z, l.id === 'plaza' ? 5.8 : l.id === 'lab' ? 9.4 : l.id === 'wheel' ? 8.4 : 5.6, 0, 7); g.fillStyle = '#e8c49b'; g.fill(); }
  g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fillStyle = '#74ebe4'; g.fill();
  for (const l of locations) {
    const room = places[l.id].anchors.room; if (!room) continue;
    g.save(); g.translate(room.p[0], room.p[2]); g.rotate(-room.yaw); g.fillStyle = '#fff2df'; g.strokeStyle = l.color; g.lineWidth = 0.9; g.beginPath();
    if (room.round) for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2, r = room.hw / Math.cos(Math.PI / 8); g.lineTo(Math.sin(a) * r, Math.cos(a) * r); } else g.rect(-room.hw, -room.hd, room.hw * 2, room.hd * 2);
    g.closePath(); g.fill(); g.stroke(); g.fillStyle = l.color; g.fillRect((places[l.id].anchors.door.w ?? 2) / -2, room.hd - 0.6, places[l.id].anchors.door.w ?? 2, 1.6); g.restore(); // the door side
  }
  return c;
}

export default function Minimap() {
  const ref = useRef(), hidden = useStore((s) => !!(s.panel || s.menu)), toggle = useStore((s) => s.toggleMenu);
  useEffect(() => {
    const el = ref.current, g = el.getContext('2d'); let raf = 0, last = 0, size = 0, k = 1;
    island ??= paintIsland(); icons ??= Object.fromEntries(Object.entries(glyphs).map(([n, d]) => [n, new Path2D(d)]));
    const measure = () => { const dpr = Math.min(2, window.devicePixelRatio || 1); size = el.clientWidth; el.width = el.height = Math.round(size * dpr); k = dpr; }; measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if (now - last < 48 || !size) return; last = now;
      const c = size / 2, s = c / RANGE, yaw = view.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw), t = now / 1000, active = useStore.getState().prompt?.id;
      const at = (x, z) => { const dx = (x - player.x) * s, dz = (z - player.z) * s; return [dx * cs - dz * sn, dx * sn + dz * cs]; };
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, size, size); g.save(); g.beginPath(); g.arc(c, c, c, 0, 7); g.clip(); g.fillStyle = '#0c2f4a'; g.fillRect(0, 0, size, size); g.translate(c, c);
      g.save(); g.rotate(yaw); g.scale(s / BAKE, s / BAKE); g.drawImage(island, (-HALF - player.x) * BAKE, (-HALF - player.z) * BAKE); g.restore();
      for (const p of points) { // things you can press E on
        const d = Math.hypot(p.p[0] - player.x, p.p[2] - player.z); if (d > RANGE || p.quiet) continue; const [x, y] = at(p.p[0], p.p[2]), on = p.id === active;
        g.beginPath(); g.arc(x, y, on ? 3.6 + Math.sin(t * 6) * 0.8 : 2.2, 0, 7); g.fillStyle = on ? '#ffb84f' : '#06182a'; g.fill(); if (on) { g.lineWidth = 1.5; g.strokeStyle = '#fff2df'; g.stroke(); }
      }
      if (!scooter.riding) { const [x, y] = at(scooter.x, scooter.z); if (Math.hypot(x, y) < c - 6) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#06182a'; g.fillRect(-4, -4, 8, 8); g.fillStyle = '#ffb04d'; g.fillRect(-2.5, -2.5, 5, 5); g.restore(); } }
      g.save(); g.rotate(yaw + Math.PI - player.yaw); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 26, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.fillStyle = 'rgba(255,214,150,.38)'; g.fill(); g.beginPath(); g.moveTo(0, -8.5); g.lineTo(6, 6); g.lineTo(0, 2.8); g.lineTo(-6, 6); g.closePath(); g.fillStyle = '#ff8a45'; g.strokeStyle = '#fff2df'; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore();
      const n = [Math.sin(yaw) * (c - 8), -Math.cos(yaw) * (c - 8)]; let north = true; // the N gives way to any marker sitting on it
      for (const l of poi) {
        let [x, y] = at(l.x, l.z); const d = Math.hypot(x, y), rim = c - 15, far = d > rim, metres = d / s; if (far) { x *= rim / d; y *= rim / d; } else if (metres < 6 && l.id !== 'plaza') continue;
        if (Math.hypot(x - n[0], y - n[1]) < 17) north = false;
        const near = metres < 15, r = far ? 8.5 : near ? 12 : 10.5;
        if (near) { const q = (t * 0.7) % 1; g.beginPath(); g.arc(x, y, r + q * 9, 0, 7); g.strokeStyle = l.color; g.globalAlpha = 1 - q; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1; }
        if (l.id === 'plaza' && metres < 6) continue;
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = l.color; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fff2df'; g.stroke();
        const q = (r * 1.25) / 24; g.save(); g.translate(x - 12 * q, y - 12 * q); g.scale(q, q); g.fillStyle = '#06182a'; g.fill(icons[l.icon], 'evenodd'); g.restore();
      }
      if (north) { g.font = '700 10px "Plus Jakarta Sans Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd79a'; g.fillText('N', n[0], n[1]); }
      g.restore();
    };
    raf = requestAnimationFrame(draw); return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <button className={`minimap${hidden ? ' is-dim' : ''}`} onClick={() => toggle('map')} aria-label="Quick travel" title="Quick travel (M)"><canvas ref={ref} /></button>;
}
