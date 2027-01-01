// The clouds of the island, computed as real volumes. Used only by tools/sky/bake.mjs; the website reads the finished picture.
// Distances in kilometres, the viewer stands at the origin.
export const noiseVolume = `#version 300 es
precision highp float; out vec4 o; uniform float uZ; uniform float uN; uniform int uKind;
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 h3(vec3 p, float per) { uvec3 q = uvec3(ivec3(mod(p, per))); return vec3(pcg(q + 17u)) / 4294967295.; }
float worley(vec3 p, float f) { p *= f; vec3 i = floor(p), r = p - i; float d = 1.; for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec3 c = vec3(x, y, z), q = c + h3(i + c, f) - r; d = min(d, dot(q, q)); } return 1. - sqrt(d); }
float grad(vec3 p, float f) { p *= f; vec3 i = floor(p), r = p - i, u = r * r * r * (r * (r * 6. - 15.) + 10.); float a[8]; for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2), g = normalize(h3(i + c, f) * 2. - 1.); a[k] = dot(g, r - c); }
  return mix(mix(mix(a[0], a[1], u.x), mix(a[2], a[3], u.x), u.y), mix(mix(a[4], a[5], u.x), mix(a[6], a[7], u.x), u.y), u.z); }
float wf(vec3 p, float f) { return worley(p, f) * .625 + worley(p, f * 2.) * .25 + worley(p, f * 4.) * .125; }
void main() { vec3 p = vec3(gl_FragCoord.xy, uZ + .5) / uN;
  if (uKind == 1) { o = vec4(wf(p, 2.), wf(p, 4.), wf(p, 8.), 1.); return; }
  float g = 0., a = 1., f = 4., s = 0.; for (int i = 0; i < 5; i++) { g += grad(p, f) * a; s += a; a *= .55; f *= 2.; } g = clamp(g / s * 1.6 + .5, 0., 1.); float w = wf(p, 4.);
  o = vec4(clamp((g - (w - 1.)) / (1. - (w - 1.)), 0., 1.), wf(p, 4.), wf(p, 8.), wf(p, 16.)); }`;

// The great clouds: each is heaped up from billows, big ones below, smaller ones budding from their shoulders, like the real thing.
// Direction in degrees from straight ahead (left is negative), distance, half width, height above the base
const TOWERS = [[-54, 11, 3.0, 3.1], [-38.5, 14.5, 1.9, 2.35], [-30.2, 10.5, 1.0, 1.42], [-19.5, 11, 1.25, 1.15], [-11, 20, 2.6, 2.7], [4, 15, 1.6, 1.3], [13, 23, 3.6, 3.9], [29, 13, 2.3, 2.5], [46, 10.5, 2.5, 3.2], [67, 15, 3.5, 3.0], [93, 11, 2.7, 3.3], [121, 16, 3.6, 3.0], [150, 11, 2.6, 3.0], [178, 14, 3.4, 3.3], [-155, 11, 2.6, 2.6], [-128, 15, 3.6, 3.5], [-98, 10.5, 2.8, 2.8], [-76, 17, 3.2, 3.4]];
export function heaps(seed = 7, towers = TOWERS, small = 46) {
  let s = seed >>> 0; const r = (a = 0, b = 1) => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a); };
  const balls = [], groups = [], heap = (az, d, R, H, big) => {
    const a = (az * Math.PI) / 180, X = Math.sin(a) * d, Z = -Math.cos(a) * d, from = balls.length, lean = r(-.5, .5), lx = Math.cos(a), lz = Math.sin(a), put = (x, y, z, q) => balls.push([X + x + lx * lean * y * .35, y, Z + z + lz * lean * y * .35, q]);
    const n = big ? 9 : 4, tops = []; for (let i = 0; i < n; i++) { const b = (i / n) * 6.283 + r(-.4, .4), o = R * r(.25, .78), q = R * r(.24, .40) * (1.15 - .4 * o / R); put(Math.cos(b) * o, q * r(.1, .55), Math.sin(b) * o, q); tops.push([Math.cos(b) * o, q * .5, Math.sin(b) * o, q]); }
    const m = big ? 3 : 1; for (let c = 0; c < m; c++) { const b = r(0, 6.283), o = c ? R * r(.25, .5) : R * r(0, .15), h = H * (c ? r(.5, .8) : 1), w = R * (c ? r(.24, .34) : r(.34, .44)); let x = Math.cos(b) * o, z = Math.sin(b) * o; for (let y = w * .4; y < h - w * .45;) { const q = w * (1 - .48 * (y / h) ** 1.6) * r(.86, 1.12); put(x, y, z, q); tops.push([x, y, z, q]); y += q * r(.62, .9); x += r(-.28, .28) * q; z += r(-.28, .28) * q; } }
    for (const [x, y, z, q] of tops.slice()) for (let i = 0; i < (big ? 4 : 3); i++) { const b = r(0, 6.283), e = r(-.15, 1.15), k = q * r(.34, .58), u = q * r(.72, .95); put(x + Math.cos(b) * Math.cos(e) * u, Math.max(.02, y + Math.sin(e) * u), z + Math.sin(b) * Math.cos(e) * u, k); }
    groups.push([X, Z, R * 1.75 + .5, H + R * .5 + .4, from, balls.length]);
  };
  for (const [az, d, R, H] of towers) heap(az, d, R, H, true);
  if (small) for (let i = 0; i < small; i++) { const az = -180 + (i / small) * 360 + r(-4, 4), d = r(7.5, 26), R = r(.45, 1.25); if (Math.abs(az + 25) < 7 && d < 15) continue; heap(az, d, R, R * r(.5, .95), false); }
  if (small) for (const [az, d, R] of [[-26, 13, .5], [-23, 15.5, .6], [-15, 9.5, .5], [-35, 9, .4]]) heap(az, d, R, R * .6, false);        // shreds near the sun, to catch fire
  return pack(balls, groups);
}
const pack = (balls, groups) => ({ balls, groups });
/** Eight single clouds on a 4 by 2 sheet, for the banks that drift past the island. */
export function bank() {
  const out = []; for (let k = 0; k < 8; k++) { const h = heaps(91 + k * 13, [[0, 0, k < 5 ? 2.1 : 1.7, k < 5 ? 1.25 + k * .22 : .8]], 0); const ox = (k % 4) * 8, oz = -Math.floor(k / 4) * 8, from = out.length; out.push(...h.balls.map(([x, y, z, q]) => [x + ox, y, z + oz, q])); (out.groups ??= []).push([ox, oz, 4, 5, from, out.length]); }
  return { balls: [...out], groups: out.groups };
}

const volume = (sun, n) => `#version 300 es
precision highp float; precision highp sampler3D; layout(location = 0) out vec4 o; uniform sampler3D uBig; uniform sampler3D uFine; uniform sampler2D uBalls; uniform sampler2D uGroups; uniform vec2 uSize; uniform vec2 uAt; uniform float uSeed;
${sun ? `const vec3 SUN = vec3(${sun.map((v) => v.toFixed(5))});` : 'uniform vec3 SUN;'} const float RE = 900., BASE = 1.05; const int GROUPS = ${n};
float sat(float x) { return clamp(x, 0., 1.); } float remap(float v, float a, float b) { return (v - a) / (b - a); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float alt(vec3 p) { return length(p + vec3(0., RE, 0.)) - RE; }
// distance to the heaps before their surface is roughened
float body(vec3 p) { float y = alt(p) - BASE, d = 6.; for (int g = 0; g < GROUPS; g++) { vec4 a = texelFetch(uGroups, ivec2(0, g), 0); float e = max(length(p.xz - a.xy) - a.z, y - a.w); if (e > d) continue; if (e > .35) { d = min(d, e); continue; } vec2 r = texelFetch(uGroups, ivec2(1, g), 0).xy;
    float h = 6.; for (int i = int(r.x); i < int(r.y); i++) { vec4 b = texelFetch(uBalls, ivec2(i & 255, i >> 8), 0); float q = length(vec3(p.x - b.x, (y - b.y) * (y < b.y ? 1.25 : 1.), p.z - b.z)) - b.w, k = .10; float m = max(k - abs(h - q), 0.) / k; h = min(h, q) - m * m * k * .25; } d = min(d, h); }
  return d; }
float heap(vec3 p, float d, bool fine) { float y = alt(p) - BASE; if (y < -.12) return 0.;
  vec3 b = texture(uBig, p * .27 + vec3(uSeed, 0., .3)).gba; float e = (b.x * .52 + b.y * .30 + b.z * .18 - .42) * .62;
  if (fine) { vec3 c = texture(uBig, p * 1.13 + vec3(.2, uSeed, 0.)).gba; float w = c.x * .5 + c.y * .3 + c.z * .2; e += (w - .44) * .20; }
  float q = d - e, soft = mix(.34, .085, sat(y * 1.6)); return sat(-q / soft) * smoothstep(-.10 + .12 * b.x, .10 + .12 * b.x, y); }
// loose far fields of small clouds, down to the horizon
float cover(vec3 p) { vec2 q = p.xz; float n = ns(q * .17 + 3.1) * .55 + ns(q * .39 + 7.7) * .30 + ns(q * .83) * .15, far = length(q); return smoothstep(.40, .74, n) * smoothstep(15., 25., far) * .66; }
float field(vec3 p, bool fine) { float h = (alt(p) - 1.) / 1.5; if (h < 0. || h > 1.) return 0.; float cv = cover(p); if (cv < .02) return 0.;
  vec4 b = texture(uBig, p * .115 + vec3(uSeed, 0., .3)); float f = b.g * .625 + b.b * .25 + b.a * .125, base = remap(b.r, f - 1., 1.), shape = smoothstep(0., .1, h) * (1. - smoothstep(.3, 1., h)), d = sat(remap(base, 1. - cv * shape, 1.)) * (.35 + cv);
  if (d <= 0.) return 0.; if (!fine) return sat(remap(d, .14, 1.)); vec3 w = texture(uFine, p * .55).rgb; return sat(remap(d, (w.r * .6 + w.g * .4) * .55, 1.)) * 1.2; }
float veil(vec3 p) { float h = (alt(p) - 5.6) / .7; if (h < 0. || h > 1.) return 0.; float n = ns(p.xz * .11 + 31.) * .6 + ns(p.xz * .27 + 5.) * .4, c = smoothstep(.44, .78, n) * .8; if (c < .02) return 0.;
  vec4 b = texture(uBig, p * vec3(.16, .2, .11) + .4); float f = b.g * .5 + b.b * .3 + b.a * .2; return sat(remap(f * (1. - abs(h * 2. - 1.)), 1. - c * .86, 1.)) * .32; }
float shell(float r, vec3 d) { float R = RE + r, b = RE * d.y; return -b + sqrt(max(0., b * b + R * R - RE * RE)); }
float shadeHeap(vec3 p) { float s = 0., t = .015; const float st[9] = float[9](.035, .06, .10, .17, .28, .45, .8, 1.5, 2.6); for (int i = 0; i < 9; i++) { vec3 q = p + SUN * (t + st[i] * .5); s += heap(q, body(q), i < 4) * st[i]; t += st[i]; } return s; }
float shadeField(vec3 p) { float s = 0., t = 0.; const float st[5] = float[5](.08, .16, .32, .6, 1.1); for (int i = 0; i < 5; i++) { s += field(p + SUN * (t + st[i] * .5), i < 2) * st[i]; t += st[i]; } return s; }
void add(float ext, float tau, float dt, float s, float h, float t, inout float T, inout vec3 acc) { float a = 1. - exp(-ext * dt), lit = (exp(-tau) + .46 * exp(-tau * .30) + .26 * exp(-tau * .08)) / 1.72; lit *= mix(1., 1. - exp(-s * 7. - .25), .35);   // light that bounced once, twice, often
  float sky = mix(.10, 1., smoothstep(-.05, .8, h)) * mix(1., .80, sat(s)); acc += T * a * vec3(lit, sky, exp(-t / 75.)); T *= 1. - a; }`;

export const clouds = (sun, n) => `${volume(sun, n)}
void main() {
  vec2 px = uAt + gl_FragCoord.xy; vec3 acc = vec3(0.); float A = 0.; const int N = 3;
  for (int s = 0; s < N; s++) { float q = float(s), j = h21(px + q * 7.1); vec2 uv = (px - .5 + vec2(fract(.5 + q * .7549), fract(.5 + q * .5698))) / uSize;
    float az = (uv.x - .5) * 6.2831853, el = (uv.y * uv.y * 90.5 - .5) * .01745329; el = max(el, .004); vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); float T = 1.;
    float t = shell(BASE - .1, d) + j * .05, end = min(shell(BASE + 5.2, d), 36.);
    for (int i = 0; i < 300; i++) { if (t > end || T < .01) break; vec3 p = d * t; float b = body(p), fine = .028 * max(1., t / 11.); if (b > .36) { t += max(b - .30, .05); continue; } float k = heap(p, b, true); if (k > .004) add(k * 26., shadeHeap(p) * 26., fine, k, (alt(p) - BASE) / 2.6, t, T, acc); t += k > .004 ? fine : max(fine, b * .55); }
    t = max(shell(1., d), 14.) + j * .2; end = min(shell(2.5, d), 62.);
    for (int i = 0; i < 260; i++) { if (t > end || T < .01) break; vec3 p = d * t; float fine = .07 * max(1., t / 20.), k = field(p, false); if (k <= 0.) { t += fine * 2.4; continue; } k = field(p, true); if (k > .003) add(k * 15., shadeField(p) * 15., fine, k, (alt(p) - 1.) / 1.5, t, T, acc); t += fine; }
    t = shell(5.6, d) + j * .1; end = min(shell(6.3, d), 70.);
    for (int i = 0; i < 90; i++) { if (t > end || T < .01) break; vec3 p = d * t; float fine = .07 * max(1., t / 11.), k = veil(p); if (k > .003) add(k * 12., veil(p + SUN * .15) * 6. + veil(p + SUN * .4) * 8., fine, k, .8, t, T, acc); t += fine; }
    A += 1. - T; }
  acc /= max(A, 1e-3); A /= float(N); o = vec4(sqrt(acc.x), acc.y * mix(.35, 1., acc.z), 0., A);
}`;

// Shafts of light: how freely the sun shines along the way from here to it, seen across the sky.
export const shafts = (sun) => `#version 300 es
precision highp float; layout(location = 0) out vec4 o; uniform sampler2D uSky; uniform vec2 uSize; uniform vec2 uAt; const vec3 SUN = vec3(${sun.map((v) => v.toFixed(5))});
float cov(vec3 d) { float el = degrees(asin(clamp(d.y, -1., 1.))); return texture(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + .5, sqrt(max(el + .5, 0.) / 90.5))).a; }
void main() { vec2 uv = (uAt + gl_FragCoord.xy) / uSize; float az = (uv.x - .5) * 6.2831853, el = (uv.y * uv.y * 90.5 - .5) * .01745329; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); vec4 c = texelFetch(uSky, ivec2(uAt + gl_FragCoord.xy), 0);
  float ang = acos(clamp(dot(d, SUN), -1., 1.)), s = 0., w = 0.; for (int i = 0; i < 96; i++) { float k = (float(i) + .5) / 96.; vec3 q = normalize(mix(SUN, d, k)); float f = mix(1., .35, k); s += (1. - smoothstep(.1, .9, cov(q))) * f; w += f; } o = vec4(c.rg, s / w, c.a); }`;

// One bank seen from the side, lit from one direction at a time; the website mixes the five lights to suit where the cloud stands.
export const banks = (n) => `${volume(null, n)}
void main() { vec2 cell = (uAt + gl_FragCoord.xy) / uSize * vec2(4., 2.), k = floor(cell), f = fract(cell); float A = 0., L = 0.; const int N = 4;
  for (int s = 0; s < N; s++) { float q = float(s), j = h21(gl_FragCoord.xy + uAt + q * 3.1); vec2 g = f + (vec2(fract(q * .7549), fract(q * .5698)) - .5) * 4. / uSize; vec3 p = vec3(k.x * 8. + (g.x - .5) * 7.2, BASE - .25 + g.y * 3.6, -k.y * 8. + 4.); float T = 1.; vec3 acc = vec3(0.); float t = j * .05;
    for (int i = 0; i < 260; i++) { if (t > 8. || T < .01) break; vec3 w = p - vec3(0., 0., t); w.y += dot(w.xz, w.xz) * 0.; float b = body(w); if (b > .36) { t += max(b - .30, .05); continue; } float d = heap(w, b, true); if (d > .004) add(d * 14., shadeHeap(w) * 14., .035, d, (alt(w) - BASE) / 2., 0., T, acc); t += d > .004 ? .035 : max(.035, b * .55); }
    A += 1. - T; L += acc.x; }
  float e = smoothstep(0., .06, f.x) * smoothstep(1., .94, f.x); o = vec4(sqrt(L / max(A, 1e-3)), 0., 0., A / float(N) * e); }`;

// The sea of clouds from above: height, sunlight and open sky. Tiles in both directions. Heads upon heads, five sizes of them, shaded by the same low sun as the rest.
export const sea = (sun) => `#version 300 es
precision highp float; precision highp sampler3D; layout(location = 0) out vec4 o; uniform sampler3D uBig; uniform sampler3D uFine; uniform vec2 uSize; uniform vec2 uAt; const vec3 SUN = vec3(${sun.map((v) => v.toFixed(5))});
vec3 rnd(ivec2 c, int F, int s) { c = ((c % F) + F) % F; uvec3 v = uvec3(c.x, c.y, s + F * 7) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v & 65535u) / 65535.; }
float heads(vec2 p, int F, int s) { vec2 q = p * float(F); ivec2 c = ivec2(floor(q)); float m = 0., a = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 g = c + ivec2(i, j); vec3 r = rnd(g, F, s); vec2 d = q - vec2(g) - .5 - (r.xy - .5) * .85; float R = .62 + .36 * r.z, b = sqrt(max(R * R - dot(d, d), 0.)) * (.55 + .5 * r.z); float k = exp(b * 9.); m += b * k; a += k; } return m / a; }
float hgt(vec2 p, int fine) { vec3 w = texture(uBig, vec3(p, .37)).rgb; vec2 q = p + (w.rg - .5) * .045; float deep = smoothstep(.22, .72, texture(uBig, vec3(q, .8)).r);
  float h = heads(q, 5, 1) * .50 * mix(.25, 1., deep) + heads(q, 11, 2) * .27 * mix(.45, 1., deep); q += (texture(uFine, vec3(p * 3., .3)).rg - .5) * .012; h += heads(q, 23, 3) * .135; if (fine > 0) h += heads(q, 47, 4) * .046; if (fine > 1) h += heads(q, 97, 5) * .011; return h; }
void main() { vec2 p = (uAt + gl_FragCoord.xy) / uSize; float h = hgt(p, 2), tall = .070, lit = 0., open = 0., e = 3.2 / uSize.x; vec2 dir = normalize(SUN.xz); float rise = SUN.y / length(SUN.xz);
  vec3 n = normalize(vec3((h - hgt(p + vec2(e, 0.), 2)) * tall / e, 1., (h - hgt(p + vec2(0., e), 2)) * tall / e));
  float top = -9.; for (int i = 1; i <= 56; i++) { float t = .0012 + pow(float(i) / 56., 1.7) * .21, k = (hgt(p + dir * t, 1) - h) * tall / t; top = max(top, k); }
  lit = smoothstep(rise * 2.3, rise * .25, top) * clamp(.42 + dot(n, SUN) * 1.15, 0., 1.);
  for (int a = 0; a < 14; a++) { float an = float(a) * .4488; vec2 v = vec2(cos(an), sin(an)); float m = 0.; for (int i = 1; i <= 9; i++) { float t = .002 + pow(float(i) / 9., 1.6) * .075; m = max(m, (hgt(p + v * t, 1) - h) * tall / t); } open += (1. - m / sqrt(1. + m * m)) / 14.; }
  o = vec4(clamp(h * 1.12, 0., 1.), lit, pow(open, 1.3), 1.); }`;
