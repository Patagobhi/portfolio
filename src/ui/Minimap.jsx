// Live minimap. The island is painted once to an off-screen canvas; about 20 times a second we only move, turn and
// stamp that picture, then draw the markers. It reads the player directly, so React never re-renders for it.
import { useEffect, useRef } from 'react';
import { useStore } from '../systems/store.js';
import { player, view } from '../systems/runtime.js';
import { points } from '../systems/interactions.js';
import { scooter } from '../systems/scooter.js';
import { locations } from '../data/locations.js';
import { glyphs } from '../components/glyphs.js';
import { MAP, houses, pins, roads, shoreAt, yard } from './chart.js';

const RANGE = 34, BAKE = 6, HALF = 76, BAND = 9; // metres from centre to rim, pixels per metre, half-size of the baked picture, width of the paper band that carries the N
let island = null, icons = null;

function paintIsland() {
  const c = document.createElement('canvas'); c.width = c.height = HALF * 2 * BAKE; const g = c.getContext('2d'); g.scale(BAKE, BAKE); g.translate(HALF, HALF); g.lineCap = g.lineJoin = 'round';
  const trace = (pts, close) => { g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); if (close) g.closePath(); }, disc = (x, z, r) => { g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  for (const [grow, fill] of [[5, MAP.shoal], [1.8, MAP.sand], [0, MAP.land], [-7, MAP.meadow]]) { trace(Array.from({ length: 160 }, (_, i) => shoreAt(i, 160, grow)), true); g.fillStyle = fill; g.fill(); }
  // paths and clearings: all the dark edges first, then all the pale tops, so they join without a line across
  for (const [wide, tint] of [[1.5, MAP.edge], [0, MAP.path]]) { g.strokeStyle = g.fillStyle = tint; g.lineWidth = 3.2 + wide; for (const r of roads) { trace(r); g.stroke(); } for (const l of locations) disc(l.x, l.z, yard(l.id) + wide / 2); }
  g.fillStyle = MAP.edge; disc(0, 0, 3.4); g.fillStyle = MAP.water; disc(0, 0, 2.7);
  for (const h of houses) { trace(h.plan, true); g.fillStyle = h.color; g.strokeStyle = MAP.ink; g.lineWidth = 1; g.fill(); g.stroke(); trace(h.door); g.strokeStyle = MAP.wall; g.lineWidth = 1.6; g.stroke(); }
  return c;
}

export default function Minimap() {
  const ref = useRef(), hidden = useStore((s) => !!(s.panel || s.menu)), toggle = useStore((s) => s.toggleMenu);
  useEffect(() => {
    const el = ref.current, g = el.getContext('2d'); let raf = 0, last = 0, size = 0, k = 1;
    island ??= paintIsland(); icons ??= Object.fromEntries(Object.entries(glyphs).map(([n, d]) => [n, new Path2D(d)]));
    const marks = pins.map((l) => ({ l, x: 0, y: 0, r: 0, far: false, on: false }));
    const measure = () => { const dpr = Math.min(2, window.devicePixelRatio || 1); size = el.clientWidth; el.width = el.height = Math.round(size * dpr); k = dpr; }; measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if (now - last < 48 || !size || el.parentElement.classList.contains('is-dim')) return; last = now;
      const c = size / 2, R = c - BAND, s = R / RANGE, yaw = view.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw), active = useStore.getState().prompt?.id, big = size > 140 ? 1 : 0.8;
      const at = (x, z) => { const dx = (x - player.x) * s, dz = (z - player.z) * s; return [dx * cs - dz * sn, dx * sn + dz * cs]; };
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, size, size); g.translate(c, c);
      g.beginPath(); g.arc(0, 0, c, 0, 7); g.fillStyle = MAP.wall; g.fill();
      g.save(); g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip(); g.fillStyle = MAP.sea; g.fillRect(-c, -c, size, size);
      g.save(); g.rotate(yaw); g.scale(s / BAKE, s / BAKE); g.drawImage(island, (-HALF - player.x) * BAKE, (-HALF - player.z) * BAKE); g.restore();
      for (const p of points) { // things you can press E on
        const d = Math.hypot(p.p[0] - player.x, p.p[2] - player.z); if (d > RANGE || p.quiet) continue; const [x, y] = at(p.p[0], p.p[2]), on = p.id === active;
        g.beginPath(); g.arc(x, y, on ? 4.5 : 2, 0, 7); g.fillStyle = on ? MAP.you : MAP.ink; g.fill(); if (on) { g.lineWidth = 2; g.strokeStyle = MAP.wall; g.stroke(); }
      }
      if (!scooter.riding) { const [x, y] = at(scooter.x, scooter.z); if (Math.hypot(x, y) < R - 6) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = MAP.ink; g.fillRect(-4.5, -4.5, 9, 9); g.fillStyle = '#ffb52e'; g.fillRect(-2.5, -2.5, 5, 5); g.restore(); } }
      g.restore();

      // The places. Far ones wait on the rim in the right direction; any two that would touch are eased apart, so every icon stays whole.
      const north = { x: Math.sin(yaw) * (c - 9), y: -Math.cos(yaw) * (c - 9), r: 9 }, shown = [north]; // the N is part of the queue, but never moves
      for (const m of marks) {
        const { l } = m, [x, y] = at(l.x, l.z), d = Math.hypot(x, y), metres = d / s; m.far = d > R - 14 * big; m.r = (m.far ? 12.5 : 15) * big;
        if (metres < 7) continue; // you are standing there
        const rim = R - m.r + 3, q = m.far ? rim / d : 1; m.x = x * q; m.y = y * q; shown.push(m);
      }
      for (let pass = 0; pass < 10; pass++) for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
        const a = shown[i], b = shown[j]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 0.01, push = a.r + b.r + 3 - d; if (push <= 0) continue; dx *= push / d / 2; dy *= push / d / 2; if (a === north) { b.x += dx * 2; b.y += dy * 2; } else { a.x -= dx; a.y -= dy; b.x += dx; b.y += dy; }
        for (const m of [a, b]) { if (m === north) continue; const rim = R - m.r + 3, e = Math.hypot(m.x, m.y); if (m.far || e > rim) { m.x *= rim / e; m.y *= rim / e; } }
      }
      for (const { l, x, y, r } of shown) {
        if (!l) continue;
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = MAP.ink; g.fill(); g.beginPath(); g.arc(x, y, r - 1, 0, 7); g.fillStyle = MAP.wall; g.fill(); g.beginPath(); g.arc(x, y, r - 3, 0, 7); g.fillStyle = l.color; g.fill();
        const q = (r * 1.28) / 24; g.save(); g.translate(x - 12 * q, y - 12 * q); g.scale(q, q); g.fillStyle = MAP.ink; g.fill(icons[l.icon], 'evenodd'); g.restore();
      }

      g.save(); g.rotate(yaw + Math.PI - player.yaw); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 30, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.fillStyle = 'rgba(216,30,91,.24)'; g.fill(); g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(0, 3.4); g.lineTo(-7, 7); g.closePath(); g.fillStyle = MAP.you; g.strokeStyle = MAP.wall; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore();
      const { x: nx, y: ny } = north; g.beginPath(); g.arc(nx, ny, 9, 0, 7); g.fillStyle = MAP.ink; g.fill(); g.font = '600 11px "Outfit Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = MAP.wall; g.fillText('N', nx, ny + 0.5);
    };
    raf = requestAnimationFrame(draw); return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <button className={`minimap${hidden ? ' is-dim' : ''}`} onClick={() => toggle('map')} aria-label="Quick travel" title="Quick travel (M)"><canvas ref={ref} /></button>;
}
