import { useEffect, useRef } from 'react';
import { vertex, fragment } from './veilShader.js';

const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));

function createProgram(gl) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, make(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, make(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  return program;
}

/**
 * The dark veil with a feathered pool of light that follows the pointer.
 * `control.reveal` (0..1) is tweened by the entry timeline; `onFrame` receives the smoothed pointer so the
 * artwork can parallax with exactly the same motion.
 */
export default function SpotlightVeil({ control, focalX, onFrame }) {
  const ref = useRef();

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' });
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let program = null;
    let u = {};
    if (gl) {
      try {
        program = createProgram(gl);
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.bindAttribLocation(program, 0, 'p');
        const loc = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        for (const n of ['uRes', 'uMouse', 'uTail', 'uFigure', 'uRadius', 'uTime', 'uScale', 'uReveal', 'uMotion']) u[n] = gl.getUniformLocation(program, n);
      } catch (e) {
        console.warn('Veil shader unavailable, using CSS fallback', e);
        program = null;
      }
    }
    if (!program) canvas.classList.add('veil--css');

    let w = 0, h = 0, scale = 1, raf = 0, last = performance.now(), start = last;
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      scale = Math.min(1, 1500 / w); // the veil is soft, so it never needs retina resolution
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      gl?.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    const target = { x: w * 0.3, y: h * 0.52 };
    const head = { ...target }, tail = { ...target };
    let lastMove = -1e9;
    const move = (e) => { target.x = e.clientX; target.y = e.clientY; lastMove = performance.now(); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', move, { passive: true });
    window.addEventListener('resize', resize);

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      // Until the visitor moves (and on touch screens) the light wanders by itself.
      if (now - lastMove > 6000 && !reduced) {
        target.x = w * (0.5 + 0.33 * Math.sin(t * 0.33 - 0.75));
        target.y = h * (0.5 + 0.2 * Math.sin(t * 0.47));
      }
      const wander = now - lastMove > 6000;
      head.x = damp(head.x, target.x, wander ? 2 : 13, dt); head.y = damp(head.y, target.y, wander ? 2 : 13, dt);
      tail.x = damp(tail.x, target.x, wander ? 1.5 : 4.5, dt); tail.y = damp(tail.y, target.y, wander ? 1.5 : 4.5, dt);

      const reveal = control.reveal;
      const base = Math.min(Math.max(150, Math.min(w, h) * 0.31), 330);
      const radius = base * (1 + 0.025 * Math.sin(t * 1.3)) + reveal * reveal * Math.hypot(w, h) * 1.6;
      onFrame?.(head.x / w - 0.5, head.y / h - 0.5, t);

      if (program) {
        gl.uniform2f(u.uRes, w, h);
        gl.uniform2f(u.uMouse, head.x, head.y);
        gl.uniform2f(u.uTail, tail.x, tail.y);
        gl.uniform2f(u.uFigure, w > h ? w * focalX : w * 0.5, h * 0.42);
        gl.uniform1f(u.uRadius, radius);
        gl.uniform1f(u.uTime, t);
        gl.uniform1f(u.uScale, scale);
        gl.uniform1f(u.uReveal, reveal);
        gl.uniform1f(u.uMotion, reduced ? 0 : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        canvas.style.setProperty('--x', `${head.x}px`);
        canvas.style.setProperty('--y', `${head.y}px`);
        canvas.style.setProperty('--r', `${radius}px`);
        canvas.style.opacity = String(1 - reveal);
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
      window.removeEventListener('resize', resize);
      if (program) gl.deleteProgram(program);
    };
  }, [control, focalX, onFrame]);

  return <canvas ref={ref} className="veil" aria-hidden="true" />;
}
