// What is shown on the two monitors, the easel and the banner of the workshop. Drawn on canvases so the words stay sharp and the editor can move.
import { CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { profile } from '../data/profile.js';
import { REPAINTED } from './screens.js';

const SANS = '"Outfit Variable", sans-serif', MONO = 'ui-monospace, "Cascadia Code", Consolas, Menlo, monospace';
const box = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const say = (g, t, x, y, c, size, weight = 500, font = SANS) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = c; g.fillText(t, x, y); };

/** A level editor with the scene turning in its viewport. */
function engine(g, t, W, H) {
  box(g, '#171728', 0, 0, W, H); const q = g.createLinearGradient(0, 30, 0, H - 60); q.addColorStop(0, '#2a1a5e'); q.addColorStop(0.6, '#5b2c8f'); q.addColorStop(1, '#8a3f92'); g.fillStyle = q; g.fillRect(0, 34, W - 190, H - 104);
  say(g, 'File   Edit   Scene   Play', 16, 23, '#a9a8cc', 15); box(g, '#57d9a3', W - 300, 9, 16, 16, 8); box(g, '#3a3a5c', W - 276, 9, 16, 16, 4);
  const cx = (W - 190) / 2, cy = H * 0.5, P = (x, y, z) => { const a = t * 0.35, X = x * Math.cos(a) - z * Math.sin(a), Z = x * Math.sin(a) + z * Math.cos(a), k = 560 / (6.2 + Z); return [cx + X * k, cy + (-y + Z * 0.36) * k * 0.93]; };
  const line = (a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...P(...a)); g.lineTo(...P(...b)); g.stroke(); };
  g.save(); g.beginPath(); g.rect(0, 34, W - 190, H - 104); g.clip(); for (let i = -4; i <= 4; i++) { line([i, -1, -4], [i, -1, 4], 'rgba(200,170,255,.22)', 1.2); line([-4, -1, i], [4, -1, i], 'rgba(200,170,255,.22)', 1.2); }
  const c = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))); for (const a of c) for (const b of c) if (a < b && a.filter((v, i) => v !== b[i]).length === 1) { line(a, b, 'rgba(190,225,255,.25)', 9); line(a, b, '#e2f1ff', 2.6); }
  for (const p of c) { const [x, y] = P(...p); box(g, '#ffc46b', x - 4, y - 4, 8, 8, 2); } line([0, 0, 0], [1.9, 0, 0], '#ff6b6b', 3); line([0, 0, 0], [0, 1.9, 0], '#7dea8b', 3); line([0, 0, 0], [0, 0, 1.9], '#6aa8ff', 3); g.restore();
  for (let i = 0; i < 6; i++) box(g, i === 1 ? '#6b4fd8' : 'rgba(23,23,40,.72)', 12, 48 + i * 34, 28, 28, 6);
  box(g, '#1e1e34', W - 190, 34, 190, H - 104); say(g, 'Hierarchy', W - 176, 58, '#dcdcf2', 15, 600); ['Island', 'Player', 'Camera', 'Sun', 'Cube', 'Checkpoints'].forEach((n, i) => { if (n === 'Cube') box(g, '#3d3a7a', W - 184, 70 + i * 26, 178, 23, 4); box(g, ['#57d9a3', '#ffc46b', '#6aa8ff', '#ffd98a', '#c4a5ff', '#ff8fb4'][i], W - 174, 77 + i * 26, 9, 9, 2); say(g, n, W - 156, 87 + i * 26, '#b9b9d8', 14); });
  say(g, 'Transform', W - 176, 252, '#dcdcf2', 15, 600); ['X', 'Y', 'Z'].forEach((n, i) => { box(g, '#14142a', W - 176 + i * 57, 263, 51, 22, 4); say(g, n, W - 171 + i * 57, 279, ['#ff8a8a', '#8dea9b', '#8abaff'][i], 13, 600); });
  box(g, '#1a1a2e', 0, H - 70, W, 70); for (let i = 0; i < 3; i++) { box(g, '#26264a', 90, H - 60 + i * 19, W - 110, 13, 3); box(g, ['#7d5bff', '#ff8a3c', '#35c3c9'][i], 100 + i * 70, H - 60 + i * 19, 150 + i * 60, 13, 3); say(g, ['Move', 'Jump', 'Camera'][i], 14, H - 49 + i * 19, '#9c9cc0', 13); } box(g, '#ffffff', 90 + ((t * 42) % (W - 110)), H - 66, 2, 62);
}

const CODE = ['using UnityEngine;', '', 'public class PlayerMotor : MonoBehaviour', '{', '    [SerializeField] float speed = 5f;', '    [SerializeField] float jumpHeight = 1.4f;', '    CharacterController body;', '    Vector3 velocity;', '', '    void Awake() => body = GetComponent<CharacterController>();', '', '    void Update()', '    {', '        var move = ReadInput() * speed;', '        if (body.isGrounded && Input.GetButtonDown("Jump"))', '            velocity.y = Mathf.Sqrt(-2f * jumpHeight * Physics.gravity.y);', '        velocity.y += Physics.gravity.y * Time.deltaTime;', '        body.Move((move + velocity) * Time.deltaTime);', '    }', '}'];
const KIND = [[/^(using|public|class|void|var|if|float|private|return)\b/, '#c79bff'], [/^(MonoBehaviour|CharacterController|Vector3|Mathf|Physics|Time|Input|SerializeField|PlayerMotor|UnityEngine)\b/, '#5fd7c8'], [/^"[^"]*"/, '#ffc46b'], [/^-?\d[\d.]*f?/, '#ff9a6b'], [/^[A-Za-z_]\w*(?=\()/, '#7fb6ff'], [/^[A-Za-z_]\w*/, '#dfe2f5'], [/^\s+/, '#fff'], [/^[^\w\s"]/, '#8d90b8']];
const parts = CODE.map((l) => { const out = []; let r = l; while (r) for (const [re, c] of KIND) { const m = r.match(re); if (m) { out.push([m[0], c]); r = r.slice(m[0].length); break; } } return out; }), TOTAL = CODE.join('').length;
function code(g, t, W, H) {
  box(g, '#12132a', 0, 0, W, H); box(g, '#1a1b38', 0, 0, W, 34); box(g, '#262850', 64, 6, 190, 28, 6); say(g, 'PlayerMotor.cs', 84, 25, '#e6e7fb', 15); box(g, '#1a1b38', 0, 34, 44, H); for (let i = 0; i < 5; i++) box(g, i ? '#34365f' : '#7d6bff', 12, 50 + i * 36, 20, 20, 5);
  let left = Math.min(TOTAL, 260 + Math.floor((t * 11) % (TOTAL + 120))), y = 62, cx = 96, cy = 62; g.font = `500 15.5px ${MONO}`; const step = (H - 64) / CODE.length, ch = g.measureText('m').width;
  parts.forEach((l, i) => { g.fillStyle = '#4a4d7c'; g.textAlign = 'right'; g.fillText(i + 1, 82, y); g.textAlign = 'left'; let x = 96; for (const [w, c] of l) { if (left <= 0) break; const s = w.slice(0, left); g.fillStyle = c; g.fillText(s, x, y); x += s.length * ch; left -= s.length; cx = x; cy = y; } y += step; });
  if ((t * 2) % 2 < 1.2) box(g, '#ffc46b', cx + 1, cy - 14, 2, 18);
  for (let i = 0; i < CODE.length; i++) { const l = CODE[i].trim(); if (l) box(g, 'rgba(150,155,220,.3)', W - 66 + (CODE[i].length - l.length) * 0.9, 44 + i * 5, Math.min(54, l.length * 0.95), 2.6, 1); }
  box(g, '#5b3fd6', 0, H - 22, W, 22); say(g, 'main', 14, H - 7, '#f0edff', 13); say(g, 'C#', W - 40, H - 7, '#f0edff', 13);
}

/** The board on the easel: what the skills panel lists, each bar longer the longer its list, by the square root so that one long list does not make the others look empty. */
function systems(g, t, W, H) {
  box(g, '#131c36', 0, 0, W, H); const q = g.createRadialGradient(W * 0.7, H * 0.2, 10, W * 0.7, H * 0.2, W * 0.8); q.addColorStop(0, 'rgba(70,110,190,.35)'); q.addColorStop(1, 'rgba(20,28,54,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  say(g, 'MY SYSTEMS', 44, 88, '#eaf4ff', 62, 700); box(g, '#3fd0e0', 44, 108, 110, 6, 3); const cols = ['#ff9a45', '#4fdcc0', '#b27bff', '#ffd072'], max = Math.max(...profile.skills.map((s) => s.items.length));
  profile.skills.forEach((s, i) => { const y = 158 + i * 106, w = W - 188, k = Math.sqrt(s.items.length / max); say(g, s.title, 44, y + 16, '#dbe5fb', 36, 600); box(g, '#22305a', 44, y + 32, w, 32, 8); box(g, cols[i], 44, y + 32, w * k, 32, 8); box(g, 'rgba(255,255,255,.28)', 50 + ((t * 60 + i * 130) % Math.max(20, w * k - 50)), y + 37, 40, 6, 3); g.strokeStyle = cols[i]; g.lineWidth = 5; g.beginPath(); g.arc(W - 78, y + 42, 28, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke(); g.textAlign = 'center'; say(g, s.items.length, W - 78, y + 52, '#eaf4ff', 30, 600); g.textAlign = 'left'; });
}

function banner(g, t, W, H) {
  const ink = '#d3d8e6', gem = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.6, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.6, y); g.closePath(); g.fill(); }; g.clearRect(0, 0, W, H); g.fillStyle = ink; gem(W / 2, H * 0.095, 17); gem(W / 2, H * 0.83, 20);
  g.save(); g.translate(W / 2, H * 0.27); g.scale(1.25, 1.25); g.beginPath(); g.moveTo(-58, -40); g.bezierCurveTo(-100, -38, -116, 30, -108, 58); g.bezierCurveTo(-100, 84, -66, 60, -44, 28); g.lineTo(44, 28); g.bezierCurveTo(66, 60, 100, 84, 108, 58); g.bezierCurveTo(116, 30, 100, -38, 58, -40); g.bezierCurveTo(40, -46, 30, -32, 0, -32); g.bezierCurveTo(-30, -32, -40, -46, -58, -40); g.fill();
  g.fillStyle = '#343747'; g.fillRect(-72, -14, 32, 10); g.fillRect(-61, -25, 10, 32); for (const [x, y] of [[56, -24], [70, -10], [42, -10], [56, 4]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } for (const x of [-26, 26]) { g.beginPath(); g.arc(x, 10, 13, 0, 7); g.fill(); } g.restore();
  g.textAlign = 'center'; ['DREAM', 'BUILD', 'PLAY'].forEach((w, i) => { g.letterSpacing = '6px'; say(g, w, W / 2 + 3, H * (0.50 + i * 0.105), ink, 74, 600); }); g.letterSpacing = '0px'; g.textAlign = 'left';
}

/** One picture: its material, and draw(t) for the ones that move. */
export function workshopPicture(id, small) {
  const spec = { engine: [896, 512, engine, 1.15], code: [896, 512, code, 1.1], ui: [840, 588, systems, 1.0], banner: [480, 830, banner, 0.55] }[id], k = small ? 0.6 : 1, [W, H, paint, power] = spec, c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
  const g = c.getContext('2d', REPAINTED), tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8; tex.minFilter = id === 'banner' || id === 'ui' ? LinearMipmapLinearFilter : LinearFilter; tex.generateMipmaps = tex.minFilter !== LinearFilter;
  const draw = (t) => { g.setTransform(k, 0, 0, k, 0, 0); paint(g, t, W, H); tex.needsUpdate = true; }; draw(3.4);
  const flat = id === 'banner', material = new MeshBasicMaterial({ map: tex, transparent: flat, color: flat ? new Color(0.62, 0.5, 0.4) : new Color(power, power, power), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return { id, material, draw: flat ? null : draw, rate: id === 'engine' ? 0.06 : id === 'code' ? 0.12 : 0.1 };
}
