// Keyboard, mouse-look (pointer lock, with drag as a fallback) and wheel zoom.
import { input, view } from './runtime.js';
import { useStore, isBlocked } from './store.js';
import { interact } from './interactions.js';
import { tapMove } from './tapmove.js';
import { toggleScooter } from './scooter.js';

export const isTouch = () => matchMedia('(pointer: coarse)').matches;
const held = new Set();
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const refresh = () => {
  let x = 0, y = 0;
  for (const k of held) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; }
  input.x = Math.sign(x); input.y = Math.sign(y); input.run = held.has('ShiftLeft') || held.has('ShiftRight');
};
export const releaseAll = () => { held.clear(); refresh(); input.jump = false; };

/** Attach to the canvas; returns a cleanup function. */
export function attachInput(el) {
  let drag = false, wanted = false, moved = 0, at = 0;
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  const down = (e) => {
    const s = useStore.getState();
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || s.phase !== 'world') return;
    if (e.code === 'KeyM' && !e.repeat) { if (!s.panel) s.toggleMenu('map'); return; }
    if (e.code === 'Escape' && !e.repeat) { if (!s.panel && !s.menu) s.toggleMenu('pause'); return; } // open dialogs close themselves
    if (isBlocked(s)) return;
    if (e.code === 'KeyE' && !e.repeat) { interact(); return; }
    if (e.code === 'KeyR' && !e.repeat) { toggleScooter(); return; }
    // Space on a focused button should press the button, not jump
    if (e.code === 'Space') { if (e.target.closest?.('button, a')) return; e.preventDefault(); if (!e.repeat) input.jump = true; return; }
    if (MOVE[e.code] || e.code.startsWith('Shift')) { if (e.code.startsWith('Arrow')) e.preventDefault(); held.add(e.code); refresh(); if (MOVE[e.code] && !s.hintsSeen) s.set({ hintsSeen: true }); }
  };
  const up = (e) => { held.delete(e.code); refresh(); };
  const look = (dx, dy, k) => { view.yaw -= dx * k; view.pitch = Math.min(1.15, Math.max(-0.32, view.pitch + dy * k * 0.8)); };
  const pDown = (e) => {
    const s = useStore.getState(); if (isBlocked(s)) return;
    drag = true; moved = 0; at = e.timeStamp; el.setPointerCapture?.(e.pointerId);
    if (e.pointerType === 'mouse' && document.pointerLockElement !== el) { wanted = true; try { el.requestPointerLock?.()?.catch?.(() => { wanted = false; }); } catch { wanted = false; } }
  };
  const pMove = (e) => {
    const locked = document.pointerLockElement === el;
    if (!(locked || drag) || isBlocked(useStore.getState())) return;
    moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (Math.abs(e.movementX) < 250) look(e.movementX, e.movementY, e.pointerType === 'mouse' ? 0.0026 : 0.0052);
  };
  const pUp = (e) => {
    if (drag && e.pointerType !== 'mouse' && moved < 12 && e.timeStamp - at < 350 && !isBlocked(useStore.getState())) { tapMove(e.clientX, e.clientY, el.getBoundingClientRect()); useStore.getState().set({ hintsSeen: true }); }
    drag = false;
  };
  const wheel = (e) => { view.dist = Math.min(9, Math.max(2.6, view.dist * (1 + Math.sign(e.deltaY) * 0.1))); };
  const lock = () => {
    const s = useStore.getState();
    // The browser swallows the Esc that ends mouse-look, so losing the lock is our cue to pause.
    if (document.pointerLockElement !== el && wanted) { wanted = false; if (!isBlocked(s) && document.hasFocus()) s.set({ menu: 'pause' }); }
  };
  const unsub = useStore.subscribe((s) => { if (isBlocked(s)) { releaseAll(); drag = false; if (document.pointerLockElement === el) { wanted = false; document.exitPointerLock(); } } });
  const on = [[window, 'keydown', down], [window, 'keyup', up], [window, 'blur', releaseAll], [el, 'pointerdown', pDown], [el, 'pointermove', pMove], [window, 'pointerup', pUp], [el, 'wheel', wheel], [document, 'pointerlockchange', lock]];
  for (const [t, n, f] of on) t.addEventListener(n, f, n === 'wheel' ? { passive: true } : undefined);
  return () => { for (const [t, n, f] of on) t.removeEventListener(n, f); unsub(); releaseAll(); };
}
