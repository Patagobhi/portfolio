// Everything with a picture on it: painted signs, neon, and small animated CRT screens (160 x 116 pixels each).
// Arcade screens are stylised attract modes, not footage of the games.
import { CanvasTexture, Color, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, SRGBColorSpace } from 'three';
import { projects } from '../data/projects.js';

const SERIF = '"Bodoni Moda Variable", serif', SANS = '"Plus Jakarta Sans Variable", sans-serif';
/** A small painted portrait of the character for the About Me kiosk. */
function portraitMaterial() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 328; const g = c.getContext('2d'), blob = (f, x, y, rx, ry) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const s = g.createLinearGradient(0, 0, 0, 328); s.addColorStop(0, '#3a2f8f'); s.addColorStop(0.55, '#e0607f'); s.addColorStop(1, '#ffb45e'); g.fillStyle = s; g.fillRect(0, 0, 256, 328); blob('#ffe0a0', 196, 96, 26, 26);
  g.fillStyle = '#2b2466'; g.beginPath(); g.moveTo(0, 236); g.lineTo(58, 170); g.lineTo(110, 240); g.lineTo(190, 178); g.lineTo(256, 236); g.lineTo(256, 328); g.lineTo(0, 328); g.fill();
  blob('#e9752c', 128, 330, 96, 74); blob('#c95c22', 128, 262, 50, 22); blob('#c27a55', 128, 190, 54, 58); g.fillStyle = '#1c1533';
  g.beginPath(); for (const [x, y] of [[70, 196], [52, 150], [72, 142], [66, 104], [98, 118], [116, 76], [138, 112], [172, 88], [172, 126], [206, 138], [186, 160], [188, 198], [172, 168], [146, 160], [128, 170], [104, 156], [86, 170]]) g.lineTo(x, y); g.closePath(); g.fill();
  blob('#1c1533', 106, 196, 6, 7); blob('#1c1533', 150, 196, 6, 7); g.strokeStyle = '#7a2f35'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(128, 212, 15, 0.35, 2.8); g.stroke();
  g.strokeStyle = '#e8e2ff'; g.lineWidth = 9; g.beginPath(); g.arc(128, 186, 68, 3.5, 5.92); g.stroke(); for (const x of [66, 190]) { blob('#e8e2ff', x, 196, 14, 22); blob('#5fe0f0', x, 196, 7, 13); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return new MeshBasicMaterial({ map: t, color: new Color(0.82, 0.8, 0.86) });
}
export function signMaterial({ type, text, sub, style, color, w, h }) {
  if (type === 'portrait') return portraitMaterial();
  const H = 160, W = Math.round((H * w) / h), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t, font, max, size) => { do { g.font = `700 ${size}px ${font}`; size -= 3; } while (g.measureText(t).width > max && size > 12); };
  const neon = style === 'neon', gold = style === 'gold';
  if (style === 'banner') { g.fillStyle = '#ffe6c4'; fit(text, SERIF, W * 0.86, 80); g.fillText(text, W / 2, H * 0.62); g.lineWidth = 7; g.strokeStyle = '#ffe6c4'; g.beginPath(); if (text === 'PLAY') { g.moveTo(W * 0.42, H * 0.12); g.lineTo(W * 0.62, H * 0.23); g.lineTo(W * 0.42, H * 0.34); g.closePath(); g.fill(); } else { g.arc(W / 2, H * 0.22, 19, 0, 7); g.stroke(); } } else if (neon) {
    const k = color ?? '#ff7ad0'; fit(text, SANS, W * 0.92, 118); g.letterSpacing = '4px';
    g.shadowColor = k; g.shadowBlur = 26; g.fillStyle = k; g.fillText(text, W / 2, H * 0.54); g.shadowBlur = 8; g.fillStyle = '#fff3ea'; g.globalAlpha = 0.85; g.fillText(text, W / 2, H * 0.54);
  } else {
    fit(text, style === 'small' ? SANS : SERIF, W * 0.9, sub ? 92 : style === 'small' ? 112 : 122); const y = sub ? H * 0.4 : H * 0.55;
    g.fillStyle = 'rgba(20,8,30,.55)'; g.fillText(text, W / 2 + 2, y + 5); g.fillStyle = gold ? '#ffd58a' : '#ffe9cc'; g.fillText(text, W / 2, y);
    if (sub) { g.font = `500 34px ${SANS}`; g.fillText(sub, W / 2, H * 0.78); }
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return neon ? new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: new Color(1.7, 1.7, 1.7) })
    : new MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, emissiveMap: t, emissive: new Color(0.42, 0.36, 0.34) });
}

const W = 160, H = 116;
const bar = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0)); };
const label = (g, t, y, c, s = 15, f = SERIF) => { g.font = `700 ${s}px ${f}`; g.textAlign = 'center'; g.fillStyle = 'rgba(8,6,24,.75)'; g.fillText(t, W / 2 + 1, y + 1); g.fillStyle = c; g.fillText(t, W / 2, y); };
const sky = (g, a, b, h = H) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H); };
const title = (id) => projects.find((p) => p.id === id)?.title ?? '';

const art = {
  welcome(g, t) {
    sky(g, '#0a2e44', '#0d4a55'); for (let y = 0; y < H; y += 8) bar(g, 'rgba(95,224,196,.06)', 0, y, W, 1);
    const n = 'Hey, I’m Simant!', k = Math.min(n.length, Math.floor((t % 9) * 9)); g.font = `700 20px ${SERIF}`; g.textAlign = 'left'; g.fillStyle = '#c8fff0'; g.fillText(n.slice(0, k), 9, 44); if ((t * 2) % 2 < 1) bar(g, '#ffc46b', 10 + g.measureText(n.slice(0, k)).width, 28, 7, 18);
    g.font = `600 11px ${SANS}`; g.fillStyle = '#5fe0c4'; g.fillText('Gameplay programmer', 10, 66); bar(g, '#ff8a3c', 10, 82, 76, 17); g.fillStyle = '#2a0f1e'; g.fillText('Press E', 27, 95);
  },
  code(g, t) {
    bar(g, '#141433', 0, 0, W, H); const cols = ['#ff8a3c', '#5fe0c4', '#b9a5ff', '#ffc46b', '#7fb6ff']; const s = Math.floor(t * 1.5);
    for (let i = 0; i < 13; i++) { const r = (i + s) * 7919; bar(g, '#3a3a6e', 5, 6 + i * 8.5, 6, 3); let x = 18 + ((r >> 2) % 4) * 9; for (let k = 0; k < 2 + (r % 3); k++) { const w = 12 + ((r * (k + 3)) % 26); if (i < 12 || k < (t * 4) % 5) bar(g, cols[(r + k * 3) % 5], x, 6 + i * 8.5, w, 3); x += w + 4; } }
  },
  engine(g, t) {
    sky(g, '#3b2f7a', '#d4708f', 80); bar(g, '#12766f', 0, 70, W, 46); const a = t * 0.8; g.strokeStyle = '#ffc46b'; g.lineWidth = 1.5;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [80 + (x * Math.cos(a) - z * Math.sin(a)) * 24, 58 + (x * Math.sin(a) + z * Math.cos(a)) * 8]); for (const o of [0, -30]) { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y + o) : g.moveTo(x, y + o))); g.closePath(); g.stroke(); } P.forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 30); g.stroke(); });
    bar(g, '#1b1b40', 0, 0, W, 9); bar(g, '#1b1b40', 124, 9, 36, H); for (let i = 0; i < 8; i++) bar(g, i % 3 ? '#5a5a96' : '#5fe0c4', 129, 16 + i * 11, 14 + ((i * 7) % 13), 3);
  },
  ui(g, t) { bar(g, '#101a3c', 0, 0, W, H); label(g, 'UI SYSTEMS', 18, '#6df2f5', 12, SANS); const v = 0.5 + 0.5 * Math.sin(t); for (let i = 0; i < 4; i++) { bar(g, '#2a3568', 14, 32 + i * 19, 90, 9); bar(g, ['#ff8a3c', '#5fe0c4', '#ff58c8', '#ffc46b'][i], 14, 32 + i * 19, 90 * (0.25 + 0.7 * Math.abs(Math.sin(t * 0.6 + i * 1.3))), 9); g.beginPath(); g.fillStyle = (i + Math.floor(t)) % 4 ? '#2a3568' : '#5fe0c4'; g.arc(130, 37 + i * 19, 7, 0, 7); g.fill(); } bar(g, '#ffe6c4', 14 + v * 80, 107, 10, 3); },
  'broadcast-404'(g, t) {
    bar(g, '#0b0610', 0, 0, W, H); const z = (t * 0.35) % 1; for (let i = 6; i >= 0; i--) { const s = 0.09 * 1.6 ** (i + z), w = W * s, h = H * s; const l = Math.max(0, 70 - i * 9); g.strokeStyle = `rgb(${l + 70},${l * 0.5 | 0},${l * 0.6 | 0})`; g.lineWidth = 1 + i * 0.4; g.strokeRect(80 - w / 2, 54 - h / 2, w, h); }
    g.strokeStyle = 'rgba(120,40,46,.7)'; for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(80 + (x - 80) * 0.09, 54 + (y - 54) * 0.09); g.stroke(); }
    const on = Math.sin(t * 3) > -0.6; bar(g, on ? '#ff3a28' : '#4a1212', 74, 45, 12, 16); if (Math.sin(t * 0.9) > 0.93) { bar(g, '#000', 77, 46, 6, 14); bar(g, '#fff', 78, 49, 1, 1); bar(g, '#fff', 81, 49, 1, 1); }
    for (let i = 0; i < 150; i++) bar(g, `rgba(255,220,210,${Math.random() * 0.25})`, Math.random() * W, Math.random() * H, 2, 1); const r = (t * 40) % 150; bar(g, 'rgba(255,200,190,.10)', 0, r, W, 12); const j = Math.random() < 0.08 ? 4 : 0; g.save(); g.translate(j, 0); label(g, title('broadcast-404'), 100, '#ff9a84', 20); g.restore();
  },
  'orb-of-valor'(g, t) {
    sky(g, '#2b2a78', '#ff9d62', 86); const hill = (c, y, a, sp) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, y + Math.sin((x + t * sp) * 0.05) * a + Math.sin((x + t * sp) * 0.021) * a); g.lineTo(W, H); g.fill(); }; hill('#8a4c96', 58, 9, 5); hill('#4a3380', 70, 7, 12); hill('#1d6b70', 86, 2.5, 26);
    const y = 38 + Math.sin(t * 2) * 5, q = g.createRadialGradient(112, y, 1, 112, y, 24); q.addColorStop(0, '#fff6cf'); q.addColorStop(0.3, '#ffc14d'); q.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = q; g.fillRect(86, y - 26, 52, 52); const s = Math.abs(Math.sin(t * 7)) * 2, k = 50; bar(g, '#1c1533', k, 66 - s, 9, 14); bar(g, '#ffe6c4', k + 1, 60 - s, 7, 7); bar(g, '#d8443f', k - 6, 67 - s, 6, 9); bar(g, '#e8f0ff', k + 9, 64 - s, 13, 2); bar(g, '#1c1533', k + 1 + s, 80 - s, 3, 4); bar(g, '#1c1533', k + 6 - s, 80 - s, 3, 4); label(g, title('orb-of-valor'), 106, '#ffe9b0', 20);
  },
  'aura-maxxers'(g, t, v) {
    if (v === 0) { bar(g, '#2a0f45', 0, 0, W, H); for (let i = 0; i < 9; i++) { const r = ((t * 22 + i * 14) % 126); g.strokeStyle = `hsla(${310 + i * 9},95%,65%,${1 - r / 126})`; g.lineWidth = 3; g.beginPath(); g.arc(80, 60, r, 0, 7); g.stroke(); } bar(g, '#fff0dc', 75, 45, 10, 10); bar(g, '#ff58c8', 72, 56, 16, 18); label(g, 'Aura', 104, '#ffd0f2', 24); }
    else if (v === 1) { bar(g, '#0b2f52', 0, 0, W, H); for (let i = 0; i < 6; i++) { const x = (i * 41 + t * 34) % 190 - 15; bar(g, ['#45e6ee', '#ffc46b', '#ff7a5a'][i % 3], x, 20 + ((i * 17) % 50) + Math.sin(t * 3 + i) * 6, 13, 13); } bar(g, '#e8fbff', 80 + Math.sin(t * 1.7) * 52, 86, 24, 5); label(g, '×3', 74, '#c9fbff', 30); }
    else { sky(g, '#3a1a6b', '#e0508f'); const p = Math.floor(t * 6) % 10; for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) bar(g, (i + j + p) % 5 ? 'rgba(255,240,220,.16)' : '#b7ff5a', 8 + i * 15, 14 + j * 15, 11, 11); label(g, 'Maxxers', 92, '#fff0dc', 27); }
  },
  'modi-surf'(g, t) {
    sky(g, '#ff9a5e', '#ffe08a', 60); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(112, 38, 15, 0, 7); g.fill(); const wave = (c, y, a, f, s) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 3) g.lineTo(x, y + Math.sin(x * f + t * s) * a); g.lineTo(W, H); g.fill(); }; wave('#2fb8c9', 58, 6, 0.045, 1.4); const x = 56 + Math.sin(t * 0.8) * 24, y = 66 + Math.sin(x * 0.06 + t * 2) * 8; g.save(); g.translate(x, y); g.rotate(Math.cos(x * 0.06 + t * 2) * 0.3); bar(g, '#ff5a4a', -15, 0, 30, 4); bar(g, '#2a1a4a', -4, -12, 7, 12); bar(g, '#c98a62', -3, -18, 6, 6); bar(g, '#c98a62', -11, -11, 18, 3); g.restore(); wave('#1583a8', 74, 7, 0.06, 2); wave('#0d5f88', 90, 4, 0.08, 2.6); label(g, title('modi-surf'), 108, '#fff6da', 22);
  },
};
for (const [id, a, b] of [['platform', 'Moving platform', 'Hop on'], ['sentry', 'Sentry AI', 'Stay out of the light'], ['balls', 'Physics pit', 'Run through it']]) art[`info-${id}`] = (g, t) => { bar(g, '#0d2347', 0, 0, W, H); label(g, a, 48, '#c8fff0', 21); label(g, b, 76, '#ffc46b', 13, SANS); bar(g, '#45e6ee', 80 - 30 * Math.abs(Math.sin(t)), 92, 60 * Math.abs(Math.sin(t)), 3); };

/** Returns { material, draw(t) }. Draw is called ~10 times a second while the player is near. */
export function screenMaterial({ id, v = 0 }) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.generateMipmaps = false; t.minFilter = NearestFilter;
  const m = new MeshBasicMaterial({ map: t });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec2 q = vMapUv * 2. - 1.; vec2 su = (q * (1. + .045 * dot(q.yx, q.yx))) * .5 + .5; vec4 tx = texture2D(map, clamp(su, 0., 1.));
      float scan = .84 + .16 * sin(su.y * ${H}. * 6.283), vig = smoothstep(1.62, .55, length(q)); float inb = step(0., su.x) * step(su.x, 1.) * step(0., su.y) * step(su.y, 1.);
      diffuseColor.rgb = tx.rgb * scan * vig * inb * 1.45 + vec3(.01, .02, .04);`);
  };
  m.customProgramCacheKey = () => 'crt';
  const draw = (time) => { g.setTransform(1, 0, 0, 1, 0, 0); (art[id] ?? art.ui)(g, time, v); t.needsUpdate = true; };
  draw(3.2);
  return { material: m, draw };
}
