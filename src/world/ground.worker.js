// Builds the ground off the main thread: height field, surface maps, terrain mesh and planting.
import { WORLD_HALF, coast, groundHeight, pathMask, pathLines } from './terrain.js';
import { locations } from '../data/locations.js';
import { places } from './generated/index.js';
import { scatter, flagstones } from './scatter.js';
import { clamp, smooth, noise3 } from './math.js';

const N = 320, STEP = (WORLD_HALF * 2) / (N - 1);

self.onmessage = () => {
  const height = new Float32Array(N * N), surface = new Uint8Array(N * N * 4), lamp = new Float32Array(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -WORLD_HALF + i * STEP, z = -WORLD_HALF + j * STEP, q = i + j * N, r = Math.hypot(x, z);
    height[q] = groundHeight(x, z);
    if (r > 71) continue;
    const c = coast(Math.atan2(z, x)), path = pathMask(x, z);
    surface[q * 4] = path * 255;
    surface[q * 4 + 1] = 255;
    const thin = 0.62 + 0.38 * noise3(x * 0.13, z * 0.13, 12);
    surface[q * 4 + 2] = 255 * clamp((1 - smooth(0.12, 0.5, path)) * smooth(c - 0.5, c - 3, r) * (0.55 + thin * 0.6));
    surface[q * 4 + 3] = 255 * clamp(0.5 + 0.5 * noise3(x * 0.05 + 20, z * 0.05, 3));
  }
  self.postMessage({ progress: 0.5 });

  const { instances, colliders } = scatter();
  Object.assign(instances, flagstones(pathLines));

  // Contact shade around everything solid, and pools of light under every lamp
  const splat = (x, z, R, fn) => {
    const i0 = Math.max(0, Math.floor((x - R + WORLD_HALF) / STEP)), i1 = Math.min(N - 1, Math.ceil((x + R + WORLD_HALF) / STEP));
    const j0 = Math.max(0, Math.floor((z - R + WORLD_HALF) / STEP)), j1 = Math.min(N - 1, Math.ceil((z + R + WORLD_HALF) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(i + j * N, -WORLD_HALF + i * STEP, -WORLD_HALF + j * STEP);
  };
  const solids = [...colliders];
  for (const p of Object.values(places)) {
    for (const c of p.colliders) if (c.y1 - c.y0 > 0.4) solids.push(c);
    for (const L of p.lights) {
      const [lx, ly, lz] = L.p, R = L.reach * 1.15;
      splat(lx, lz, R, (q, x, z) => {
        const dy = ly - height[q], D = Math.hypot(x - lx, dy, z - lz);
        if (D > R || dy < -0.5) return;
        const f = (1 - D / R) ** 2 * (0.35 + 0.65 * clamp(dy / D)) * L.power * (1 + 0.9 / (0.5 + D * D));
        for (let a = 0; a < 3; a++) lamp[q * 3 + a] += L.c[a] * f;
      });
    }
  }
  for (const c of solids) {
    const big = c.t === 'c' ? c.r : Math.hypot(c.hw, c.hd), R = 1.5;
    splat(c.x, c.z, big + R, (q, x, z) => {
      if (c.y0 > height[q] + 2.2) return; // far overhead: no contact shadow
      let d;
      if (c.t === 'c') d = Math.hypot(x - c.x, z - c.z) - c.r;
      else { const s = Math.sin(c.a), k = Math.cos(c.a), dx = x - c.x, dz = z - c.z, u = Math.abs(dx * k - dz * s) - c.hw, v = Math.abs(dx * s + dz * k) - c.hd; d = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0); }
      const a = 1 - 0.62 * (1 - clamp(d / R)) ** 2;
      surface[q * 4 + 1] = Math.min(surface[q * 4 + 1], 255 * a);
      if (d < 0.12 && height[q] + 0.5 > c.y0 && height[q] < c.y1) surface[q * 4 + 2] = 0;
    });
  }
  for (const l of locations) if (l.id === 'lab' || l.id === 'tower' || l.id === 'wheel') splat(l.x, l.z, 10, (q, x, z) => { if (Math.hypot(x - l.x, z - l.z) < ({ lab: 9.8, wheel: 8.9 }[l.id] ?? 7.8)) surface[q * 4 + 2] = 0; });
  // grass stands a little shorter round a flower, so blossoms look out of it and their feet stay in it
  for (const [type, v] of Object.entries(instances)) if (/daisy|cups|cosmos|poppy|lupin|bells/.test(type)) for (let i = 0; i < v.length; i += 5) splat(v[i], v[i + 2], 0.75, (q, x, z) => { surface[q * 4 + 2] = Math.min(surface[q * 4 + 2], 255 * (0.46 + 0.54 * clamp(Math.hypot(x - v[i], z - v[i + 2]) / 0.75))); });
  const light = new Uint8Array(N * N * 4);
  for (let q = 0; q < N * N; q++) for (let a = 0; a < 3; a++) light[q * 4 + a] = 255 * Math.sqrt(clamp(lamp[q * 3 + a] / 4));
  self.postMessage({ progress: 0.8 });

  // Terrain mesh: polar rings that follow the coastline
  const SEG = 300, RING = 124, pos = new Float32Array((1 + SEG * (RING + 1)) * 3), idx = [];
  pos.set([0, groundHeight(0, 0), 0], 0);
  for (let j = 1; j <= RING + 1; j++) for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2, skirt = j === RING + 1, r = skirt ? coast(a) + 0.1 : (coast(a) + 0.25) * (j / RING), x = Math.cos(a) * r, z = Math.sin(a) * r;
    pos.set([x, groundHeight(x, z) - (skirt ? 1.6 : 0), z], (1 + (j - 1) * SEG + i) * 3);
  }
  for (let i = 0; i < SEG; i++) idx.push(0, 1 + ((i + 1) % SEG), 1 + i);
  for (let j = 0; j < RING; j++) for (let i = 0; i < SEG; i++) { const a = 1 + j * SEG + i, b = 1 + j * SEG + ((i + 1) % SEG); idx.push(a, b, a + SEG, b, b + SEG, a + SEG); }
  const index = new Uint32Array(idx);

  const msg = { done: { N, height, surface, light, pos, index, instances, colliders } };
  self.postMessage(msg, [height.buffer, surface.buffer, light.buffer, pos.buffer, index.buffer, ...Object.values(instances).map((v) => v.buffer)]);
};
