// The entry sky, and the world hidden under it.
// The opening is a chain of soft bodies on springs: the first one chases the pointer, the rest chase each other. A shader melts
// them into one ragged shape, sets its rim alight and refracts the world inside. Fast strokes stretch it until droplets tear off;
// rest, and it closes. The name is painted by the same shader, so it turns from ink to cream exactly where the world shows.
import { useEffect, useRef } from 'react';
import { asset } from '../systems/asset.js';
import { calm } from '../systems/settings.js';
import { profile } from '../data/profile.js';

const N = 9, CLOUDS = [640, 360];
const vertex = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const noise = `precision highp float;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
`;
// Clouds are soft, so they are drawn small, once per frame, and stretched: most of the cost of the sky disappears.
const cloudShader = `${noise}uniform vec2 uRes; uniform float uT, uAspect;
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+17.; a*=.5; } return s; }
void main(){ vec2 uv = gl_FragCoord.xy/uRes; uv.y = 1.-uv.y; vec2 w = vec2(uv.x*uAspect,uv.y)*vec2(1.2,2.); float t = uT;
  float warp = fbm(w*1.2+vec2(t*.012,0.)), a = fbm(w*1.6+warp*1.3+vec2(t*.018,-t*.004)), b = fbm(w*3.1-warp+vec2(-t*.011,4.));
  vec3 sky = mix(vec3(.86,.905,1.), vec3(.965,.972,1.), smoothstep(0.,.6,uv.y)); sky = mix(sky, vec3(1.,.955,.90), smoothstep(.62,1.05,uv.y));
  float cloud = smoothstep(.34,.62,a*.72+b*.34); vec3 c = mix(sky, vec3(.984,.988,1.), .52+cloud*.48); c -= vec3(.05,.042,.02)*smoothstep(.52,.72,a)*smoothstep(.62,.40,b);
  c += vec3(.05,.03,0.)*exp(-dot(uv-vec2(.5,.42),uv-vec2(.5,.42))*7.); gl_FragColor = vec4(c,1.); }`;
const mainShader = `${noise}uniform vec2 uRes, uC, uTilt; uniform vec3 uB[${N}]; uniform float uT, uGrow, uHas, uAspect, uR, uDepth, uInk; uniform sampler2D uSky, uW, uZ, uName;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y), uv = px/uRes, q = px/uRes.y; float t = uT;
  // two sizes of turbulence push the edge about: slow billows and small licking tongues
  vec2 n1 = vec2(ns(q*2.6+vec2(t*.16,-t*.11)), ns(q*2.6+vec2(9.-t*.13,t*.15)))-.5, n2 = vec2(ns(q*8.5+vec2(-t*.42,t*.30)), ns(q*8.5+vec2(5.+t*.36,-t*.5)))-.5;
  float n3 = ns(q*24.+vec2(t*.9,-t*1.3)); vec2 p = px + (n1*.62+n2*.20)*uR*(1.+uGrow*1.6);
  float f = 1e-5; for(int i=0;i<${N};i++){ vec2 e = p-uB[i].xy; f += uB[i].z*uB[i].z/(dot(e,e)+1.); }
  vec2 e = p-uC; float big = uGrow*uGrow*length(uRes)*1.35; f += big*big/(dot(e,e)+1.);
  float d = 1./sqrt(f) + (n3-.5)*.05, open = smoothstep(1.05,.90,d)*uHas;                              // d is 1 along the edge
  // the world: covers the screen like a photograph, shifts with depth as the pointer moves, bends near the rim
  float a = uRes.x/uRes.y; vec2 k = a>uAspect ? vec2(1.,uAspect/a) : vec2(a/uAspect,1.), wv = (uv-.5)*k*(.95+.05*uGrow)+.5;
  float z = texture2D(uZ, wv).r; wv += uTilt*(z-.35)*uDepth*(1.-uGrow); wv += (n1+n2*.6)*.030*smoothstep(.45,1.02,d)*(1.-uGrow);
  vec3 world = texture2D(uW, wv).rgb; world *= mix(1.,1.07,1.-uGrow); world = mix(world, vec3(1.,.93,.80), .34*smoothstep(.72,1.02,d)*(1.-uGrow*.6));
  vec3 sky = texture2D(uSky, vec2(uv.x,1.-uv.y)).rgb, col = mix(sky, world, open);
  // the name: ink on the sky, cream on the world; it condenses out of the cloud and evaporates again
  vec4 nm = texture2D(uName, uv); float ink = nm.a; float form = smoothstep(0.,.32, uInk*1.45 - ns(q*7.+3.)*.62 - abs(uv.x-.5)*.35 + .06*step(.999,uInk)); ink *= clamp(form,0.,1.);
  col = mix(col, mix(nm.rgb, vec3(1.,.985,.96), smoothstep(.44,.58,open)), ink);
  // the rim: a white-hot thread inside a golden haze, broken by the turbulence
  float s = d-1., fil = .45+.9*smoothstep(.30,.75,ns(q*13.+vec2(-t*.8,t*.6))*.6+n3*.5), on = uHas*smoothstep(3.5,1.6,d);
  float thread = exp(-s*s/.000484), haze = exp(-pow(max(s,0.)/.17,1.25))*step(0.,s)+exp(-s*s/.0056)*step(s,0.);
  col = mix(col, vec3(1.,.80,.44), clamp(haze*.62*fil,0.,1.)*on*(1.-ink*.6)); col = mix(col, vec3(1.,.985,.90), clamp(thread*fil*1.15,0.,1.)*on);
  // embers: tiny specks thrown off the rim, rising and going out
  for(int i=0;i<2;i++){ float g = i==0?30.:52.; vec2 c = q*g+vec2(sin(t*.5+float(i))*1.4,t*(1.1+float(i)*.7)), id = floor(c), r = vec2(h21(id),h21(id+7.7)); vec2 o = fract(c)-.5-(r-.5)*.62;
    float life = sin(t*(1.4+r.x*2.)+r.y*40.)*.5+.5, sp = smoothstep(.13+.05*uGrow,.02,length(o))*step(.60-uGrow*.35,r.y)*life; sp *= smoothstep(.62+uGrow,.05,s)*smoothstep(-.42,-.02,s); col = mix(col, r.x>.4?vec3(1.,.72,.26):vec3(1.,.97,.86), clamp(sp*1.5,0.,1.)*on); }
  // departure: the light swells just before the world takes over
  col = mix(col, vec3(1.,.95,.84), smoothstep(.0,.34,uGrow)*smoothstep(.80,.40,uGrow)*.55*smoothstep(.55,1.15,d));
  col += (h21(px+fract(t))-.5)*.008; gl_FragColor = vec4(col,1.);
}`;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

const INK = '#151a3f', RASP = '#d81e5b';
/** Both words at the size and place the layout wants, as one transparent picture the size of the screen. Returns where the last line stands. */
function paintName(c, w, h, k) {
  c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = INK; g.textBaseline = 'alphabetic';
  const tall = h > w, font = (s) => { g.font = `700 ${s}px "Outfit Variable", "Segoe UI", sans-serif`; if ('letterSpacing' in g) g.letterSpacing = `${-0.03 * s}px`; };
  // The whole name stays clear: one line across the top on wide screens, two lines on tall ones. The controller hangs below it.
  if (tall) {
    let s = Math.min(w * 0.27, h * 0.15); font(s); const wide = Math.max(g.measureText(profile.first).width, g.measureText(profile.last).width); if (wide > w * 0.82) { s *= (w * 0.82) / wide; font(s); }
    g.textAlign = 'center'; g.fillText(profile.first, w / 2, h * 0.115 + s * 0.74); g.fillStyle = RASP; g.fillText(profile.last, w / 2, h * 0.115 + s * 1.66); return h * 0.115 + s * 1.66;
  } else {
    const text = `${profile.first} ${profile.last}`; let s = Math.min(w * 0.17, h * (h < 560 || w > h * 1.5 ? 0.2 : 0.34)); font(s); const wide = g.measureText(text).width; const most = h < 560 ? 0.6 : 0.68; if (wide > w * most) { s *= (w * most) / wide; font(s); }
    const y = h * (h < 560 ? 0.05 : w > h * 1.5 ? 0.045 : 0.105) + s * 0.8, full = g.measureText(text).width, left = (w - full) / 2; g.textAlign = 'left'; g.fillText(profile.first, left, y); g.fillStyle = RASP; g.fillText(profile.last, left + full - g.measureText(profile.last).width, y); return y;
  }
}

/** Starts the sky on a canvas. Returns what stops it. */
function sky(el, control, onPainted) {
  const gl = el.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return;
  const still = calm(), touch = matchMedia('(pointer: coarse)').matches;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = (src) => { const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, vertex)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, src)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p; };
  const ready = (p, names) => { if (gl.getProgramParameter(p, gl.LINK_STATUS)) return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) }; console.warn(gl.getProgramInfoLog(p)); return null; };
  const clouds = program(cloudShader), main = program(mainShader), side = gl.getExtension('KHR_parallel_shader_compile'); let raf = 0, stop = null;
  const start = () => {
    const A = ready(clouds, ['uRes', 'uT', 'uAspect']), B = ready(main, ['uRes', 'uC', 'uTilt', 'uB', 'uT', 'uGrow', 'uHas', 'uAspect', 'uR', 'uDepth', 'uInk', 'uSky', 'uW', 'uZ', 'uName']); if (!A || !B) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([90, 90, 90, 0])); return t; };
    const T = [0, 1, 2, 3].map(texture), put = (unit, src, fmt) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T[unit]); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src); };
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, ...CLOUDS, 0, gl.RGB, gl.UNSIGNED_BYTE, null); const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T[0], 0);

    let live = true, has = 0, depth = 0, aspect = 16 / 9, w = 0, h = 0, k = 1, last = performance.now(), frame = 0, t = 20; const t0 = last;
    const picture = (src, unit, done) => { const i = new Image(); i.onload = () => { if (live) { put(unit, i, gl.RGB); done(i); } }; i.src = asset(src); };
    picture('/images/entry/world.webp', 1, (i) => { aspect = i.width / i.height; has = 0.001; }); picture('/images/entry/depth.webp', 2, () => { depth = 0.045; });
    const name = document.createElement('canvas'), letters = () => { const foot = paintName(name, w, h, k), role = el.parentElement.querySelector('.entry__role'); control.band = [foot / h, role ? (role.offsetParent.offsetTop + role.offsetTop) / h : 0.84]; put(3, name, gl.RGBA); }; // band: the free space between name and copy
    const size = () => { w = el.clientWidth; h = el.clientHeight; k = Math.min(touch ? 1.25 : 1.5, window.devicePixelRatio || 1, (touch ? 1100 : 2200) / Math.max(w, h)); el.width = Math.round(w * k); el.height = Math.round(h * k); letters(); }; size();
    document.fonts.load('700 100px "Outfit Variable"', profile.name).then(() => { if (live) { letters(); onPainted?.(); } });

    const chain = Array.from({ length: N }, () => ({ x: w / 2, y: h * 0.56 })), blobs = new Float32Array(N * 3), aim = { x: w / 2, y: h * 0.56 }; let moved = -1e9, energy = 0, speed = 0;
    const move = (e) => { speed = Math.min(1, speed + Math.hypot(e.clientX - aim.x, e.clientY - aim.y) / 260); aim.x = e.clientX; aim.y = e.clientY; moved = performance.now(); control.mx = (e.clientX / w) * 2 - 1; control.my = (e.clientY / h) * 2 - 1; };
    const draw = (now) => {
      raf = requestAnimationFrame(draw); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!still) t += dt; const g = control.reveal, tall = h > w, R = Math.min(w, h) * (tall ? 0.34 : 0.27);
      const idle = (now - moved) / 1000, wander = idle > 5 && now - t0 > 1500, cx = w / 2, cy = h * (tall ? 0.52 : 0.55); if (has) has = damp(has, 1, 2.5, dt); speed = damp(speed, 0, 2.2, dt);
      // nobody at the controls: it drifts round the controller by itself, which also shows touch visitors what is there
      if (wander && !still) { aim.x = cx + Math.sin(t * 0.42) * w * (tall ? 0.10 : 0.045); aim.y = h * (control.band[0] + (control.band[1] - control.band[0]) * (tall ? 0.74 : 0.655)) + Math.sin(t * 0.63 + 1) * h * 0.02; } // at rest it glows under the controller
      else if (wander) { aim.x = cx; aim.y = cy; }
      energy = damp(energy, g > 0 ? 1 : wander ? 0.48 : idle < 1.1 ? 0.92 + speed * 0.3 : 0.34, idle < 1.1 || wander ? 3.4 : 1.5, dt) * (control.in > 0.01 ? 1 : 0);
      chain.forEach((c, i) => { const to = i ? chain[i - 1] : aim, s = i ? 9.5 - i * 0.55 : wander ? 1.6 : 8; c.x = damp(c.x, to.x, s, dt); c.y = damp(c.y, to.y, s, dt); const r = R * energy * (0.56 - i * 0.042) * (1 + 0.10 * Math.sin(t * 1.3 + i * 1.7)); blobs.set([c.x * k, c.y * k, r * k], i * 3); });
      if (frame++ % 2 === 0) { gl.useProgram(A.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, ...CLOUDS); gl.uniform2f(A.u.uRes, ...CLOUDS); gl.uniform1f(A.u.uT, t); gl.uniform1f(A.u.uAspect, w / h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      const u = B.u; gl.useProgram(B.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(u.uRes, el.width, el.height); gl.uniform2f(u.uC, cx * k, cy * k); gl.uniform2f(u.uTilt, -control.sx, control.sy); gl.uniform3fv(u.uB, blobs); gl.uniform1f(u.uT, t); gl.uniform1f(u.uGrow, g); gl.uniform1f(u.uHas, has); gl.uniform1f(u.uAspect, aspect); gl.uniform1f(u.uR, R * k); gl.uniform1f(u.uDepth, depth); gl.uniform1f(u.uInk, control.ink);
      gl.uniform1i(u.uSky, 0); gl.uniform1i(u.uW, 1); gl.uniform1i(u.uZ, 2); gl.uniform1i(u.uName, 3); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(draw); el.classList.add('is-on'); window.addEventListener('pointermove', move, { passive: true }); window.addEventListener('pointerdown', move, { passive: true }); window.addEventListener('resize', size);
    return () => { live = false; window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', move); window.removeEventListener('resize', size); };
  };
  // The sky is a long shader. Asking whether it is ready would hold the whole page until it is, so it is left to finish on the side: the buttons are there at once, and the sky fades in behind them.
  const wait = () => { if (side && ![clouds, main].every((p) => gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR))) raf = requestAnimationFrame(wait); else stop = start(); }; wait();
  return () => { cancelAnimationFrame(raf); stop?.(); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
}

export default function SkyPortal({ control, onPainted }) {
  const ref = useRef();
  // starting a graphics card can take a second: the name and the buttons are shown first
  useEffect(() => { let stop = null, next = requestAnimationFrame(() => { next = requestAnimationFrame(() => { stop = sky(ref.current, control, onPainted); }); }); return () => { cancelAnimationFrame(next); stop?.(); }; }, [control, onPainted]);
  return <canvas ref={ref} className="entry__sky" aria-hidden="true" />;
}
