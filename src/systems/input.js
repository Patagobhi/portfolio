// Keyboard, mouse-look (pointer lock, with drag as a fallback), touch-look, tap to walk, and wheel zoom.
import { view } from './runtime.js';
import { useStore, isBlocked } from './store.js';
import { settings } from './settings.js';
import { halt, look, press, steer, using } from './controls.js';
import { tapMove } from './tapmove.js';

const held = new Set();
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const refresh = () => {
  let x = 0, y = 0; for (const k of held) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; }
  steer('keys', { x: Math.sign(x), y: Math.sign(y), run: held.has('ShiftLeft') || held.has('ShiftRight') });
};

/** Attach to the canvas; returns a cleanup function. */
export function attachInput(el) {
  let finger = null, drag = false, wanted = false, moved = 0, at = 0, px = 0, py = 0;
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  const down = (e) => {
    const s = useStore.getState(); if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || s.phase !== 'world') return; using('keys');
    if (e.code === 'KeyM' && !e.repeat) return press('map');
    if (e.code === 'Escape' && !e.repeat) return press('pause'); // open dialogs close themselves
    if (isBlocked(s)) return;
    if (e.code === 'KeyE' && !e.repeat) return press('interact');
    if (e.code === settings().scooterKey && !e.repeat) return press('scooter');
    // Space on a focused button should press the button, not jump
    if (e.code === 'Space') { if (e.target.closest?.('button, a')) return; e.preventDefault(); if (!e.repeat) press('jump'); return; }
    if (MOVE[e.code] || e.code.startsWith('Shift')) { if (e.code.startsWith('Arrow')) e.preventDefault(); held.add(e.code); refresh(); }
  };
  const up = (e) => { if (held.delete(e.code)) refresh(); };
  const letGo = () => { held.clear(); halt(); };
  const pDown = (e) => {
    if (e.pointerType !== 'mouse') using('touch'); if (isBlocked(useStore.getState()) || finger !== null) return;
    finger = e.pointerId; drag = true; moved = 0; at = e.timeStamp; px = e.clientX; py = e.clientY; try { el.setPointerCapture?.(e.pointerId); } catch { /* the pointer is already gone */ }
    if (e.pointerType === 'mouse' && document.pointerLockElement !== el) { wanted = true; try { el.requestPointerLock?.()?.catch?.(() => { wanted = false; }); } catch { wanted = false; } }
  };
  const pMove = (e) => {
    const locked = document.pointerLockElement === el; if (!(locked || (drag && e.pointerId === finger)) || isBlocked(useStore.getState())) return;
    const mouse = e.pointerType === 'mouse', dx = mouse ? e.movementX : e.clientX - px, dy = mouse ? e.movementY : e.clientY - py; px = e.clientX; py = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy); if (Math.abs(dx) < 250) look(dx * (mouse ? 0.0026 : 0.0056), dy * (mouse ? 0.0026 : 0.0056));
  };
  const pUp = (e) => {
    if (e.pointerId !== finger) return;
    if (drag && e.type === 'pointerup' && e.pointerType !== 'mouse' && moved < 12 && e.timeStamp - at < 300 && !isBlocked(useStore.getState())) { tapMove(e.clientX, e.clientY, el.getBoundingClientRect()); useStore.getState().set({ hintsSeen: true }); }
    drag = false; finger = null;
  };
  const wheel = (e) => { view.dist = Math.min(9, Math.max(2.6, view.dist * (1 + Math.sign(e.deltaY) * 0.1))); };
  const lock = () => {
    const s = useStore.getState();
    // The browser swallows the Esc that ends mouse-look, so losing the lock is our cue to pause.
    if (document.pointerLockElement !== el && wanted) { wanted = false; if (!isBlocked(s) && document.hasFocus()) s.set({ menu: 'pause' }); }
  };
  const unsub = useStore.subscribe((s) => { if (isBlocked(s)) { letGo(); drag = false; finger = null; if (document.pointerLockElement === el) { wanted = false; document.exitPointerLock(); } } });
  const on = [[window, 'keydown', down], [window, 'keyup', up], [window, 'blur', letGo], [el, 'pointerdown', pDown], [el, 'pointermove', pMove], [window, 'pointerup', pUp], [window, 'pointercancel', pUp], [el, 'wheel', wheel], [document, 'pointerlockchange', lock]];
  for (const [t, n, f] of on) t.addEventListener(n, f, n === 'wheel' ? { passive: true } : undefined);
  return () => { for (const [t, n, f] of on) t.removeEventListener(n, f); unsub(); letGo(); };
}
