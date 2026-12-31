// The bright sky of the entry screen: drifting clouds, and a portal that shows the island behind them.
// The portal rests behind the controller, leans toward the pointer, and a smaller opening follows the pointer itself.
import { useEffect, useRef } from 'react';
import { asset } from '../systems/asset.js';

const vertex = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const fragment = `precision highp float;
uniform vec2 uRes, uC, uM; uniform float uR, uRm, uT, uGrow, uHas, uAspect; uniform sampler2D uW;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+17.; a*=.5; } return s; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y), uv = px/uRes, q = px/uRes.y; float t = uT;
  // sky: mostly white, tinted where the clouds turn away from the light
  vec2 w = q*vec2(1.25,2.1); float warp = fbm(w*1.2+vec2(t*.012,0.)); float c1 = fbm(w*1.6+warp*1.3+vec2(t*.018,-t*.004)), c2 = fbm(w*3.1-warp+vec2(-t*.011,4.));
  vec3 sky = mix(vec3(.80,.86,1.), vec3(.95,.90,.99), smoothstep(.0,.75,uv.y)); sky = mix(sky, vec3(1.,.925,.90), smoothstep(.62,1.05,uv.y));
  float cloud = smoothstep(.36,.62,c1*.72+c2*.34); vec3 col = mix(sky, vec3(1.), .42+cloud*.58); col -= vec3(.075,.07,.03)*smoothstep(.52,.72,c1)*smoothstep(.62,.40,c2);
  // the opening: soft wisps of cloud cling to its edge
  float edge = (fbm(q*3.4+vec2(t*.05,-t*.03))-.5);
  float d = length(px-uC)/uR + edge*.34*(1.-uGrow*.6), dm = length(px-uM)/max(uRm,1.) + edge*.4;
  float open = max(smoothstep(1.02,.62,d), smoothstep(1.05,.35,dm)*step(2.,uRm)*.92);
  vec2 iv = uv-.5; float a = uRes.x/uRes.y; iv *= a>uAspect ? vec2(1.,uAspect/a) : vec2(a/uAspect,1.);
  vec2 bend = (px-uC)/uRes.y*(1.-uGrow)*-.06; vec3 world = texture2D(uW, iv+.5+bend).rgb;
  world = mix(world, vec3(1.), (1.-uGrow)*(.10+.30*smoothstep(.35,1.,min(d,dm))));
  col = mix(col, world, open*uHas);
  // a thin line of light runs round the portal
  vec2 r = px-uC; float ang = atan(r.y,r.x), rd = length(r)/uR, line = exp(-pow((rd-1.02)*uR/2.2,2.)), glow = exp(-abs(rd-1.02)*9.);
  float run = .55+.45*sin(ang*2.-t*.9); vec3 lc = mix(vec3(1.,.62,.36), vec3(.45,.60,1.), .5+.5*sin(ang+t*.4)); float k = (1.-uGrow);
  col = mix(col, lc, line*(.45+.5*run)*k); col = mix(col, vec3(1.), glow*.42*k*(1.-open*.5)); 
  col = mix(col, vec3(1.), smoothstep(.0,.30,uGrow)*smoothstep(.72,.34,uGrow)*.85*(1.-smoothstep(.0,.9,rd*.7)));
  col += (h21(px+fract(t))-.5)*.008; gl_FragColor = vec4(col,1.);
}`;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export default function SkyPortal({ control }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current, gl = el.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, vertex)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, fragment)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return; gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(['uRes', 'uC', 'uM', 'uR', 'uRm', 'uT', 'uGrow', 'uHas', 'uAspect', 'uW'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    let has = 0, aspect = 16 / 9, w = 0, h = 0, k = 1, raf = 0, last = performance.now(), t0 = last, moved = -1e9, live = true; const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255]));
    const img = new Image(); img.onload = () => { if (!live) return; aspect = img.width / img.height; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); has = 0.001; }; img.src = asset('/images/entry/world.webp');
    const size = () => { w = el.clientWidth; h = el.clientHeight; k = Math.min(1, 1600 / w); el.width = Math.round(w * k); el.height = Math.round(h * k); gl.viewport(0, 0, el.width, el.height); }; size();
    const aim = { x: w / 2, y: h * 0.45 }, m = { ...aim }; let rm = 0;
    const move = (e) => { aim.x = e.clientX; aim.y = e.clientY; moved = performance.now(); control.mx = (e.clientX / w) * 2 - 1; control.my = (e.clientY / h) * 2 - 1; };
    const draw = (now) => {
      raf = requestAnimationFrame(draw); const dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000; last = now; const g = control.reveal, tall = h > w;
      m.x = damp(m.x, aim.x, 9, dt); m.y = damp(m.y, aim.y, 9, dt); if (has) has = damp(has, 1, 2.5, dt); rm = damp(rm, now - moved < 2600 && g < 0.02 ? Math.min(w, h) * 0.15 : 0, 4, dt);
      const cx = w / 2 + (m.x - w / 2) * 0.035 * (1 - g), cy = h * (tall ? 0.4 : 0.45) + (m.y - h / 2) * 0.035 * (1 - g), base = tall ? w * 0.4 : Math.min(h * 0.35, w * 0.21);
      gl.uniform2f(u.uRes, w * k, h * k); gl.uniform2f(u.uC, cx * k, cy * k); gl.uniform2f(u.uM, m.x * k, m.y * k); gl.uniform1f(u.uR, (base * (1 + 0.015 * Math.sin(t * 0.9)) + g * g * Math.hypot(w, h) * 1.15) * k); gl.uniform1f(u.uRm, rm * k); gl.uniform1f(u.uT, still ? 12 : t + 12); gl.uniform1f(u.uGrow, g); gl.uniform1f(u.uHas, has); gl.uniform1f(u.uAspect, aspect); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(draw); window.addEventListener('pointermove', move, { passive: true }); window.addEventListener('resize', size);
    return () => { live = false; cancelAnimationFrame(raf); window.removeEventListener('pointermove', move); window.removeEventListener('resize', size); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, [control]);
  return <canvas ref={ref} className="entry__sky" aria-hidden="true" />;
}
