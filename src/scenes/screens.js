// Everything with a picture on it: painted signs, neon, and small animated CRT screens (160 x 116 pixels each).
// Arcade screens are stylised attract modes, not footage of the games.
import { CanvasTexture, Color, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, SRGBColorSpace, TextureLoader } from 'three';
import { asset } from '../systems/asset.js';
import { projects } from '../data/projects.js';
import * as LEHENGA from '../data/lehenga.js';

const SERIF = '"Outfit Variable", sans-serif', SANS = SERIF;
/** His photograph on the About Me stand: a still from the game, by the water. */
function portraitMaterial(src = '/textures/portrait.webp') { const t = new TextureLoader().load(asset(src)); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return new MeshBasicMaterial({ map: t, color: new Color(0.9, 0.88, 0.92) }); }
export function signMaterial({ type, text, sub, style, color, src, w, h }) {
  if (type === 'portrait') return portraitMaterial(src);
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

/** A small picture, one letter per pixel. */
const INK = { m: '#a8404c', M: '#74283a', j: '#6273a6', w: '#ffffff', d: '#2b2430', k: '#14121c', t: '#3f9c76', c: '#62ffcf', G: '#3dff3d', h: '#6b3a2c', f: '#ffeab8', F: '#ffbf78', g: '#6ac23a', e: '#3b7a35', b: '#3a6a9c', s: '#6a7bff' };
const pic = (g, rows, x, y, ink = INK) => rows.forEach((row, j) => [...row].forEach((ch, i) => ink[ch] && bar(g, ink[ch], x + i, y + j, 1, 1)));
// Clueless: the boy, two of the masks and a level, drawn after the game's own pixel art.
const BOY = ['.hhhhhhhhhh.', 'hhffffffffhh', 'hffffffffffF', 'fffdffffdffF', 'fffdffffdffF', 'ffffffffffFF', '.ffffddffFF.', '..ffffffff..', '.ggwttttwge.', 'gggwttttwgge', 'gggwttttwgge', '.ggwttttwge.', '...bb..bb...', '...ss..ss...'];
const MASKS = { skull: ['.wwwwwwww.', 'wwwwwwwwww', 'wwwwwwwwww', 'wddwwwwddw', 'wddwddwddw', 'wwwwddwwww', '.wwwwwwww.', '..wdwwdw..'], goggles: ['....kkk.....', 'cttttttttttt', 'kkkktttkkkkt', 'kGwkkkkkGwkk', 'kkkktttkkkkt', 'cttttttttttt'] };
const STEPS = [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [4, 4], [5, 4], [6, 4], [7, 4], [7, 3], [7, 2], [8, 2], [9, 2], [9, 1]];
let level; // painted once, then copied
function clueLevel() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; bar(g, '#73771d', 0, 0, W, H);
  for (let i = 0; i < 70; i++) bar(g, i % 2 ? '#858a2a' : '#63681a', (i * 53) % W, 18 + ((i * 37) % 76), 3, 1); g.strokeStyle = 'rgba(30,34,8,.28)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= W; x += 16) { g.moveTo(x + 0.5, 20); g.lineTo(x + 0.5, 100); } for (let y = 20; y <= 100; y += 16) { g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); } g.stroke();
  const wall = (x, y, w) => { bar(g, '#33296b', x, y, w, 20); for (let i = 0; i * 8 < w; i++) for (let j = 0; j < 3; j++) { const q = x + i * 8 + (j % 2) * 3; bar(g, j < 2 ? '#f0dca0' : '#4c3f9c', q, y + 1 + j * 6, 7, 5); bar(g, j < 2 ? (i + j) % 3 ? '#cf9ccb' : '#deb2d8' : '#5d50b4', q, y + 1 + j * 6, 6, 4); } for (let i = 0; i < w; i += 3) bar(g, '#7be04a', x + i, y + 19 - (i % 2), 1, 2); };
  wall(0, 0, W); wall(0, 32, 52); wall(80, 32, 30); return c;
}

// Orb of Valor: Moe in his red jumper, and the three worlds of the story.
const MOE = ['...hhhhh...', '..hhhhhhh..', '..hhhfffh..', '..hhffdff..', '...fffff...', '..mmmmmm...', '.Mmmmmmmm..', '.Mm.mmm.mm.', 'ff..mmm..ff', '....mmm....', '...MMMMM...', '...jjjjj...'], STRIDE = ['..jjj.jj...', '.jjj...jj..', 'jjj.....jj.', 'kk......kkk'], STEP = ['...jjjjj...', '....jjjj...', '....jj.jj..', '....kkk.kk.'];
const ground = (g, a, b, t) => { bar(g, a, 0, 81, W, 12); for (let i = 0; i < 9; i++) bar(g, b, ((i * 23 - t * 46) % 184 + 184) % 184 - 12, 83 + (i % 3) * 3, 10, 2); }, along = (i, gap, n, speed, t) => ((i * gap - t * speed) % (gap * n) + gap * n) % (gap * n) - gap;
const WORLDS = [
  (g, t) => { // the land of dinosaurs
    sky(g, '#1d6f74', '#e9d98a', 84); g.fillStyle = '#3c8f74'; for (let i = 0; i < 4; i++) { const x = along(i, 62, 4, 7, t); g.beginPath(); g.moveTo(x - 30, 82); g.lineTo(x + 8, 40 + (i % 2) * 9); g.lineTo(x + 46, 82); g.fill(); }
    const x = 128 - ((t % 4) * 9), n = Math.sin(t * 2) * 2; g.fillStyle = '#1f5248'; g.strokeStyle = '#1f5248'; g.lineCap = 'round'; g.beginPath(); g.ellipse(x, 63, 21, 11, 0, 0, 7); g.fill(); for (const [w, p] of [[8, [-16, 58, -30, 48, -27, 27 + n]], [6, [17, 60, 34, 62, 46, 74]]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x + p[0], p[1]); g.quadraticCurveTo(x + p[2], p[3], x + p[4], p[5]); g.stroke(); } bar(g, '#1f5248', x - 37, 23 + n, 13, 7); for (const l of [-14, -6, 7, 14]) bar(g, '#1f5248', x + l - 2, 68, 6, 15);
    ground(g, '#2b5a2c', '#4f8a3a', t); for (let i = 0; i < 6; i++) { const q = along(i, 37, 6, 46, t); g.fillStyle = '#3f8f3c'; for (const e of [-7, -3, 3, 7]) { g.beginPath(); g.moveTo(q, 84); g.lineTo(q + e, 72 + Math.abs(e)); g.lineTo(q + 3, 84); g.fill(); } }
  },
  (g, t) => { // the medieval palace
    sky(g, '#2c2a66', '#e58a6a', 84); for (let i = 0; i < 4; i++) { const x = along(i, 54, 4, 12, t), h = 34 + (i % 2) * 14; bar(g, '#564a80', x, 82 - h, 24, h); bar(g, '#564a80', x + 24, 58, 30, 24); for (let k = 0; k < 3; k++) bar(g, '#564a80', x + k * 9, 78 - h, 6, 5); for (let k = 0; k < 4; k++) bar(g, '#564a80', x + 25 + k * 8, 55, 5, 4); bar(g, '#ffd98a', x + 10, 90 - h, 4, 7); bar(g, i % 2 ? '#c8404a' : '#e0a23c', x + 11, 66 - h, 9, 5); bar(g, '#33294f', x + 10, 66 - h, 1, 13); if (i % 2) { bar(g, '#241d3c', x + 32, 65, 14, 17); for (let k = 0; k < 4; k++) bar(g, '#8a80ac', x + 33 + k * 4, 65, 1, 17); } }
    ground(g, '#4b4264', '#6d628c', t);
  },
  (g, t) => { // the broken future
    sky(g, '#1c1226', '#c0452f', 84); for (let i = 0; i < 6; i++) { const x = along(i, 34, 6, 14, t), h = 30 + ((i * 17) % 32); g.fillStyle = '#4b2b47'; g.beginPath(); g.moveTo(x, 82); g.lineTo(x, 82 - h); g.lineTo(x + 9, 88 - h); g.lineTo(x + 14, 79 - h); g.lineTo(x + 25, 90 - h); g.lineTo(x + 25, 82); g.fill(); for (let k = 0; k < 9; k++) if ((i * 5 + k * 3) % 4 === 0 || (i + k + Math.floor(t * 3)) % 11 === 0) bar(g, k % 2 ? '#62f0e0' : '#ff7ad0', x + 4 + (k % 3) * 7, 94 - h + Math.floor(k / 3) * 7, 3, 3); }
    ground(g, '#241a2c', '#53324a', t); for (let i = 0; i < 24; i++) bar(g, 'rgba(255,170,120,.5)', (i * 37 + t * 20) % W, (i * 23 + t * 9) % 82, 1, 1);
  },
];

// Aura Maxxers: a blocky player, and its three minigames after the billboards and the dojo of the game.
const player = (g, x, y, shirt, legs, walk = 0, arm = 0) => { bar(g, '#f2c79a', x + 3, y, 7, 7); bar(g, '#2b1a14', x + 3, y - 1, 7, 2); bar(g, shirt, x + 2, y + 7, 9, 9); bar(g, '#f2c79a', arm > 0 ? x + 10 : x - 1, y + 8, arm ? 7 : 3, arm ? 3 : 8); if (arm < 0) bar(g, '#f2c79a', x - 5, y + 8, 7, 3); bar(g, legs, x + 2 - walk, y + 16, 4, 7); bar(g, legs, x + 7 + walk, y + 16, 4, 7); };
const caption = (g, t, c, s) => { bar(g, 'rgba(12,8,24,.82)', 0, 92, W, 24); label(g, t, 109, c, s); }, disc = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const MINIGAMES = [
  (g, t) => { // Tyred Up: two players roll the missing wheel to the jeep
    sky(g, '#1b2a6b', '#6f8fd8', 78); for (let i = 0; i < 26; i++) bar(g, '#dfe8ff', (i * 47) % W, (i * 29) % 50, 1, 1); g.fillStyle = '#8fa4d6'; g.beginPath(); g.moveTo(0, 78); g.lineTo(34, 44); g.lineTo(70, 78); g.fill(); bar(g, '#c9d6f2', 0, 77, W, 20);
    const u = (t % 5) / 5, on = u > 0.68, x = Math.min(96, 4 + u * 136), y = 74, lift = on ? Math.abs(Math.sin((u - 0.68) * 30)) * 4 * (1 - u) * 3 : 0, j = on ? -lift : 4 - 4 * Math.min(1, u * 1.4) + 2;
    g.save(); g.translate(0, j); bar(g, '#eef1fa', 86, 50, 56, 17); bar(g, '#eef1fa', 98, 35, 34, 16); bar(g, '#16203f', 101, 38, 13, 11); bar(g, '#16203f', 117, 38, 12, 11); bar(g, '#2c3358', 84, 64, 60, 4); bar(g, '#ffd76a', 86, 53, 3, 5); g.restore();
    const wheel = (wx, wy, a) => { disc(g, '#14141f', wx, wy, 9); disc(g, '#9aa2bd', wx, wy, 4); g.strokeStyle = '#4b5068'; g.lineWidth = 2; g.beginPath(); g.moveTo(wx + Math.cos(a) * 8, wy + Math.sin(a) * 8); g.lineTo(wx - Math.cos(a) * 8, wy - Math.sin(a) * 8); g.stroke(); }; wheel(131, y, 0.6); wheel(x, y, on ? 0.6 : x * 0.14);
    const k = on ? 0 : Math.sin(t * 12) * 2, hop = on ? Math.abs(Math.sin(t * 8)) * 5 : 0; player(g, x - 27, 60 - hop, '#e8863a', '#3f8f46', k, on ? 0 : 1); player(g, x - 42, 60 - (on ? 5 - hop : 0), '#3a8fe0', '#39415e', -k, on ? 0 : 1); caption(g, 'Tyred Up', '#ffd76a', 21);
  },
  (g, t) => { // Elemental Duels: the dojo, its two pads and the two health bars
    bar(g, '#17110f', 0, 0, W, 62); for (const x of [12, 60, 108]) { bar(g, '#e8e4d8', x, 20, 40, 36); for (let i = 0; i <= 5; i++) bar(g, '#1c1512', x + i * 8 - 1, 20, 2, 36); for (let i = 0; i <= 4; i++) bar(g, '#1c1512', x, 19 + i * 9, 40, 2); } for (const x of [0, 53, 101, 153]) bar(g, '#a3421f', x, 12, 7, 50); bar(g, '#7c3319', 0, 11, W, 6); for (const x of [56, 104]) disc(g, '#ffdf9a', x, 22, 3.5);
    const mat = g.createLinearGradient(0, 60, 0, 94); mat.addColorStop(0, '#c8863c'); mat.addColorStop(1, '#8a4a1e'); g.fillStyle = mat; g.fillRect(0, 60, W, 34); g.strokeStyle = 'rgba(70,30,8,.45)'; g.lineWidth = 1; g.beginPath(); for (let i = -7; i <= 7; i++) { g.moveTo(80 + i * 9, 60); g.lineTo(80 + i * 22, 94); } g.stroke(); bar(g, '#e0433f', 20, 84, 30, 5); bar(g, '#3f63e8', 110, 84, 30, 5);
    const n = Math.floor(t / 2.6) % 2, u = (t % 2.6) / 2.6, [a, b] = [['#ff7a2c', '#49c6ff'], ['#8be04e', '#ffe14d']][n], go = Math.min(1, Math.max(0, (u - 0.22) / 0.33)), cast = u > 0.12 && u < 0.5, bob = Math.sin(t * 5); player(g, 28, 61 + bob, '#d8443f', '#2b2f45', 0, cast ? 1 : 0); player(g, 119, 61 - bob, '#3f6be8', '#2b2f45', 0, cast ? -1 : 0);
    if (u > 0.12 && go < 1) for (const [c, x] of [[a, 48 + go * 26], [b, 112 - go * 26]]) { const r = 3 + Math.min(1, (u - 0.12) * 9) * 4; g.globalAlpha = 0.35; disc(g, c, x, 71, r + 4); g.globalAlpha = 1; disc(g, c, x, 71, r); disc(g, '#fffbe8', x, 71, r * 0.45); }
    if (go === 1) { const k = (u - 0.55) / 0.45; g.globalAlpha = 1 - k; for (let i = 0; i < 12; i++) { const w = i * 0.524, r = 5 + k * 30; disc(g, i % 2 ? a : b, 80 + Math.cos(w) * r, 68 + Math.sin(w) * r * 0.7, 3.4 - k * 2); } disc(g, '#fff7dc', 80, 69, 9 * (1 - k)); g.globalAlpha = 1; }
    for (const [x, c, w] of [[8, '#f0303a', 34 - n * 8], [110, '#2c46f0', 30 - n * 5]]) { bar(g, '#ffffff', x, 3, 42, 6); bar(g, '#1a1420', x + 1, 4, 40, 4); bar(g, c, x + 1, 4, w, 4); } caption(g, 'Elemental Duels', '#ffc98a', 18);
  },
  (g, t) => { // Anti Scammer: a message drops in, and the player blocks it
    bar(g, '#050d10', 0, 0, W, H); g.strokeStyle = '#1f9a55'; g.lineWidth = 1.5; g.beginPath(); for (let i = -8; i <= 8; i++) { g.moveTo(80 + i * 6, 46); g.lineTo(80 + i * 30, 94); } for (let i = 0; i < 6; i++) { const y = 46 + 48 * ((i + (t * 0.7) % 1) / 6) ** 2; g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
    const u = (t % 4) / 4, y = Math.min(12, -26 + u * 190), no = u > 0.45; bar(g, no ? '#4a1622' : '#f4f1ff', 34, y, 92, 24); bar(g, no ? '#4a1622' : '#f4f1ff', 72, y + 24, 8, 5); g.font = `700 13px ${SANS}`; g.textAlign = 'center'; g.fillStyle = no ? '#ff8a94' : '#2a1f4a'; g.fillText(no ? 'Scam blocked' : 'Free prize!!', 80, y + 17);
    if (no) { g.strokeStyle = '#ff3b4e'; g.lineWidth = 3; const k = Math.min(1, (u - 0.45) * 12); g.beginPath(); g.moveTo(36, y + 2); g.lineTo(36 + 88 * k, y + 2 + 20 * k); g.stroke(); disc(g, `rgba(70,255,150,${0.28 * (1 - u)})`, 80, 72, 16 + (u - 0.45) * 60); } player(g, 73, 66, '#8a5cf0', '#1d2238', 0, no && u < 0.7 ? 1 : 0); caption(g, 'Anti Scammer', '#7dffb0', 20);
  },
];

// Lehenga Me AK47: he holds three arenas of the game, each against its own enemy and with one of his powers.
const ARENAS = [
  { foe: LEHENGA.SKELETON, floor(g) { bar(g, '#231c1d', 0, 0, W, 92); for (let j = 0; j < 14; j++) for (let i = -1; i < 12; i++) bar(g, ['#453a3b', '#4f4344', '#3c3233'][(i * 5 + j * 7 + 21) % 3], i * 15 + (j % 2) * 7, j * 7, 14, 6); } },
  { foe: LEHENGA.BULL, floor(g) { bar(g, '#3f8a24', 0, 0, W, 92); for (let i = 0; i < 130; i++) bar(g, i % 2 ? '#4f9c2e' : '#35791c', (i * 53) % W, (i * 37) % 90, 4, 1); for (const [x, y, r] of [[18, 70, 13], [34, 76, 10], [140, 20, 12], [126, 14, 9], [12, 14, 9]]) { disc(g, '#245c17', x, y, r); disc(g, '#2f7420', x - 2, y - 3, r * 0.6); } bar(g, '#8d9188', 118, 74, 18, 9); bar(g, '#b4b8ae', 120, 72, 14, 6); } },
  { foe: LEHENGA.GOBLIN, floor(g) { bar(g, '#73741d', 0, 0, W, 92); for (let i = 0; i < 90; i++) bar(g, i % 2 ? '#84852a' : '#646518', (i * 47) % W, (i * 31) % 90, 3, 1); for (const [x, y] of [[24, 24], [44, 24], [24, 44], [64, 64], [84, 64], [104, 24], [124, 44]]) for (const [a, b] of [[0, 0], [9, 0], [0, 9], [9, 9]]) bar(g, '#85867c', x + a, y + b, 8, 8); bar(g, '#565a5c', 134, 62, 20, 22); bar(g, '#7d8284', 136, 60, 16, 20); bar(g, '#565a5c', 140, 66, 8, 2); bar(g, '#565a5c', 140, 70, 8, 2); } },
];
function arena(a) { if (!a.picture) { a.picture = document.createElement('canvas'); a.picture.width = W; a.picture.height = H; a.floor(a.picture.getContext('2d')); } return a.picture; }

// Playable Piano: the keys the crosshair visits, a run of my own up and down the white keys.
const TUNE = [2, 4, 6, 9, 6, 4, 3, 5, 7, 10, 7, 5, 1, 4, 6, 8, 11, 8, 6, 4, 5, 7, 9, 13];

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
  'orb-of-valor'(g, t) { // Moe runs after the artifact, and every few seconds it throws him into the next world
    const u = (t % 4) / 4; WORLDS[Math.floor(t / 4) % 3](g, t); const hop = Math.max(0, Math.sin(u * 12.6 - 1.2)) ** 2 * 13, run = hop > 1.5 || Math.floor(t * 7) % 2; pic(g, MOE, 44, 65 - hop); pic(g, run ? STRIDE : STEP, 44, 77 - hop);
    const y = 54 + Math.sin(t * 2.6) * 5, r = 15 + Math.sin(t * 6) * 3, q = g.createRadialGradient(112, y, 1, 112, y, r); q.addColorStop(0, '#fffbe0'); q.addColorStop(0.3, '#ffc14d'); q.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = q; g.fillRect(112 - r, y - r, r * 2, r * 2);
    bar(g, '#3b2413', 8, 6, 46, 7); bar(g, '#2f9c3a', 12, 8, 40, 3); g.fillStyle = '#efe3c2'; g.beginPath(); g.arc(9, 9.5, 5, 0, 7); g.fill(); // the health bar of the game
    bar(g, 'rgba(10,9,20,.8)', 0, 91, W, 25); label(g, title('orb-of-valor'), 109, '#ffd27a', 20); const flash = Math.max(0, 1 - Math.min(u, 1 - u) * 14); if (flash) { g.globalAlpha = flash; bar(g, '#fff0c4', 0, 0, W, 91); g.globalAlpha = 1; }
  },
  'aura-maxxers'(g, t, v) { MINIGAMES[v](g, t); }, // one screen for each of its minigames
  clueless(g, t) { // he walks the grid: a new mask goes on, the old one stays where he stood
    g.drawImage(level ??= clueLevel(), 0, 0); const T = 16, s = Math.min(t % 6.5, 4.6) * 2.5, i = Math.min(STEPS.length - 2, Math.floor(s)), k = Math.min(1, (s - i) * 1.6), [c0, r0] = STEPS[i], [c1, r1] = STEPS[i + 1], at = (c, r) => [c * T, r * T + 20];
    const worn = s < 3 ? null : s < 7 ? 'skull' : 'goggles', put = (id, c, r) => pic(g, MASKS[id], at(c, r)[0] + 2, at(c, r)[1] + 3 + Math.sin(t * 4) * 1.2);
    bar(g, `rgba(255,255,255,${0.75 + 0.25 * Math.sin(t * 5)})`, ...at(9, 1), 13, 13); if (s < 3) put('skull', 3, 3); if (s < 7) put('goggles', 6, 4); else put('skull', 6, 4);
    const x = (c0 + (c1 - c0) * k) * T + 2, y = at(0, r0 + (r1 - r0) * k)[1] - 4 - (k < 1 ? Math.sin(k * 3.14) * 2 : 0); pic(g, BOY, x, y); if (worn) pic(g, MASKS[worn], x + (worn === 'skull' ? 1 : 0), y + 1);
    bar(g, 'rgba(12,10,20,.78)', 0, 91, W, 25); label(g, title('clueless'), 109, '#ff9a2e', 21);
  },
  'lehenga-me-ak47'(g, t) { // the wave closes in, he shoots, then a power clears the arena
    const n = Math.floor(t / 4) % 3, u = (t % 4) / 4, p = Math.max(0, (u - 0.6) / 0.4), near = Math.min(1, u / 0.6), ink = LEHENGA.INK, dash = n === 2 ? Math.min(1, p * 2.2) : 0, hx = 80 - 26 * (n === 2) + dash * 62, hy = 45; g.drawImage(arena(ARENAS[n]), 0, 0);
    if (n === 2 && p) for (let i = 0; i < 8; i++) if (i / 8 < dash) { const x = 54 + i * 8, h = 7 + Math.abs(Math.sin(t * 11 + i * 2)) * 6; disc(g, '#ff6a24', x, hy + 9 - h * 0.3, h * 0.55); disc(g, '#ffc52e', x, hy + 10, h * 0.3); }
    if (n === 1 && p) { const r = p < 0.7 ? 7 + Math.sin(t * 14) * 2 : (p - 0.7) * 120; g.globalAlpha = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) * 3.3); disc(g, p < 0.7 ? '#4a1fb0' : '#b58cff', 120, 48, r); g.strokeStyle = '#b58cff'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(120, 48, r + 4 + i * 5, t * 7 + i * 2, t * 7 + i * 2 + 3.4); g.stroke(); } g.globalAlpha = 1; }
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5 + n, r = 74 - near * (30 + (i % 3) * 7); let x = hx + Math.cos(a) * r * 1.15, y = hy + Math.sin(a) * r * 0.62, gone = 0; if (n === 0) { x += Math.cos(a) * p * 60; y += Math.sin(a) * p * 40; gone = p; } else if (n === 1) { const k = Math.min(1, p * 1.5); x += (120 - x) * k; y += (48 - y) * k; gone = p > 0.7 ? 1 : 0; } else { x = 80 - 26 + Math.cos(a) * r * 1.15 + 18; gone = Math.max(0, dash - 0.3) * 1.4; } if (gone < 1) { g.globalAlpha = 1 - gone; pic(g, ARENAS[n].foe, x - 6, y - 6 + Math.abs(Math.sin(t * 8 + i)) * 2, ink); g.globalAlpha = 1; } }
    if (n === 0 && p) { g.globalAlpha = 1 - p; g.strokeStyle = '#bfeaff'; g.lineWidth = 4; g.beginPath(); g.ellipse(hx, hy + 3, 12 + p * 80, 8 + p * 54, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
    pic(g, LEHENGA.HERO, hx - 10, hy - 11 + Math.sin(t * 9), ink); if (!p) for (let i = 0; i < 4; i++) bar(g, '#ffd86a', hx + 14 + ((t * 90 + i * 17) % 68), hy + 5 + i % 2, 4, 1);
    for (let i = 0; i < 5; i++) pic(g, LEHENGA.HEART, 5 + i * 9, 4, i < 5 - n ? ink : { h: '#5b5660' }); bar(g, 'rgba(8,10,30,.86)', 0, 91, W, 25); label(g, title('lehenga-me-ak47'), 109, '#ffd91a', 17);
  },
  'playable-piano'(g, t) { // the crosshair goes from key to key; each one sinks, lights up and sends its note off
    sky(g, '#9db4c8', '#dfe6ea', 40); for (let j = 0; j < 4; j++) for (let i = -9; i < 10; i++) { const y0 = 22 + j * j * 4, y1 = 22 + (j + 1) ** 2 * 4, q = (x, y) => [80 + x * (6 + (y - 22) * 0.55), y]; g.fillStyle = (i + j) % 2 ? '#c9c6c2' : '#a3a5ad'; g.beginPath(); g.moveTo(...q(i, y0)); g.lineTo(...q(i + 1, y0)); g.lineTo(...q(i + 1, y1)); g.lineTo(...q(i, y1)); g.fill(); }
    bar(g, '#0d0d14', 6, 16, 148, 46); bar(g, '#1d1f2c', 10, 20, 140, 2); bar(g, '#2b2f42', 6, 44, 148, 1); bar(g, '#090910', 0, 44, 8, 47); bar(g, '#090910', 152, 44, 8, 47); bar(g, '#14141d', 0, 86, W, 6); bar(g, '#f6fbff', 104, 19, 12, 1);
    const k = Math.floor(t / 0.4), s = (t / 0.4) % 1, now = TUNE[k % 24], next = TUNE[(k + 1) % 24], x = (n) => 8 + n * 9 + 4;
    for (let n = 0; n < 16; n++) { const on = n === now && s < 0.7; bar(g, on ? '#4fe3c1' : '#f3eeea', 8 + n * 9, 50 + (on ? 3 : 0), 8, 34); bar(g, on ? '#249a80' : '#aca6ae', 8 + n * 9, 84 + (on ? 2 : 0), 8, 3); } for (let n = 0; n < 15; n++) if (![2, 6].includes(n % 7)) { bar(g, '#12121b', 14 + n * 9, 49, 5, 20); bar(g, '#3a3d52', 15 + n * 9, 50, 1, 17); }
    for (let i = 0; i < 5; i++) { const a = s + i, n = TUNE[(((k - i) % 24) + 24) % 24]; if (k < i) break; g.globalAlpha = Math.max(0, 1 - a / 5); const px = x(n) + Math.sin(a * 2 + n) * 3, py = 44 - a * 8; bar(g, '#4fe3c1', px - 3, py, 4, 3); bar(g, '#4fe3c1', px, py - 7, 1, 8); bar(g, '#4fe3c1', px, py - 7, 4, 2); } g.globalAlpha = 1;
    const e = s < 0.6 ? 0 : (s - 0.6) / 0.4, cx = x(now) + (x(next) - x(now)) * e, cy = 77 - Math.sin(e * 3.14) * 3; for (const [w, h, d] of [[1, 3, 3], [3, 1, 3]]) for (const q of [-1, 1]) bar(g, '#ff3d5a', cx + (w === 3 ? q * d : 0) - (w >> 1), cy + (h === 3 ? q * d : 0) - (h >> 1), w, h); bar(g, '#ff3d5a', cx, cy, 1, 1);
    bar(g, 'rgba(8,10,20,.88)', 0, 92, W, 24); label(g, title('playable-piano'), 109, '#4fe3c1', 20);
  },
};

// The arcade's television: every machine's animation from its start, for as long as one round of it takes, and the three minigames of Aura Maxxers one by one.
const ROUND = { 'broadcast-404': 9, 'orb-of-valor': 12, clueless: 6.5, 'lehenga-me-ak47': 12, 'playable-piano': 9.6 }, CHANNELS = projects.flatMap(({ id }) => (id === 'aura-maxxers' ? [[id, 5, 0], [id, 5.2, 1], [id, 4, 2]] : art[id] ? [[id, ROUND[id] ?? 8, 0]] : [])), LOOP = CHANNELS.reduce((s, c) => s + c[1], 0);
art.tv = (g, t) => {
  let u = t % LOOP, n = 0; while (u >= CHANNELS[n][1]) u -= CHANNELS[n++][1]; const [id, , v] = CHANNELS[n]; art[id](g, u, v);
  if (u < 0.35) for (let i = 0; i < 260; i++) bar(g, ['#0b0d1c', '#8f97b8', '#e8ecff'][i % 3], Math.random() * W - 8, Math.random() * H, 6 + Math.random() * 22, 2); // static while the channel changes
};

/** For canvases that are painted again and again: kept in ordinary memory. From the graphics card each new picture would be read back first, which cost up to 50 ms a time. */
export const REPAINTED = { willReadFrequently: true };
/** Returns { material, draw(t) }. Draw is called ~10 times a second while the player is near. */
export function screenMaterial({ id, v = 0 }) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', REPAINTED), t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.generateMipmaps = false; t.minFilter = NearestFilter;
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
