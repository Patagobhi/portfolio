import { create } from 'zustand';

/**
 * phase: entry -> entering -> world. `browse` is the plain fallback for browsers that cannot run the 3D world.
 * Per-frame values (positions, velocities) never go in here: they live in systems/runtime.js.
 */
export const useStore = create((set, get) => ({
  phase: 'entry',
  worldReady: false,
  loadProgress: 0,
  loadError: null,
  sound: false,
  panel: null, // { type: 'about' | 'skills' | 'project' | 'achievement' | 'experiment' | 'reel' | 'contact', id? }
  menu: null, // 'map' | 'pause' | null
  prompt: null, // { label, id }
  toast: null, // { text, url?, key }
  location: null,
  room: null, // id of the building the player is standing in
  riding: false,
  travelling: null,
  quality: null,
  hintsSeen: false,

  set,
  enter: () => get().phase === 'entry' && set({ phase: 'entering' }),
  browse: () => set({ phase: 'browse', panel: null, menu: null, prompt: null }),
  openPanel: (panel) => set({ panel, menu: null }),
  closePanel: () => set({ panel: null }),
  toggleMenu: (menu) => set({ menu: get().menu === menu ? null : menu, panel: null }),
  toggleSound: () => set({ sound: !get().sound }),
  notify: (text, url) => set({ toast: { text, url, key: Date.now() } }),
}));

/** True while the player should not receive movement input. */
export const isBlocked = (s) => s.phase !== 'world' || !!s.panel || !!s.menu || !!s.travelling;
