import { create } from 'zustand';
import { settings } from './settings.js';
import { projects } from '../data/projects.js';

/**
 * phase: entry -> entering -> world. `browse` is the plain fallback for browsers that cannot run the 3D world.
 * Per-frame values (positions, velocities) never go in here: they live in systems/runtime.js.
 */
export const useStore = create((set, get) => ({
  phase: 'entry',
  skip: false, // came in through "skip to projects"
  worldReady: false,
  loadProgress: 0,
  loadError: null,
  sound: !settings().muted, // heard only after the first gesture
  panel: null, // { type: 'about' | 'skills' | 'project' | 'achievement' | 'climb' | 'reel' | 'contact', id? }
  menu: null, // 'map' | 'pause' | 'settings' | 'help' | null
  prompt: null, // { label, id }
  toast: null, // { text, url?, key }
  location: null,
  room: null, // id of the building the player is standing in
  riding: false,
  climb: null, // { t, check, shards, high } while an attempt at the Sky Climb is running
  champion: false, // has reached the top at least once
  travelling: null,
  quality: null,
  hintsSeen: false,
  device: matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) < 600) ? 'touch' : 'keys', // 'keys' | 'touch' | 'pad': whatever was used last

  set,
  enter: () => get().phase === 'entry' && set({ phase: 'entering', skip: false }),
  /** Straight to the work: the first project opens at once, and the world loads behind it with him already at the arcade. */
  skipToProjects: () => get().phase === 'entry' && set({ phase: 'entering', skip: true, panel: { type: 'project', id: projects[0].id } }),
  leave: () => set({ phase: 'entry', worldReady: false, skip: false, panel: null, menu: null, prompt: null, toast: null, location: null, room: null, riding: false }),
  browse: () => set({ phase: 'browse', panel: null, menu: null, prompt: null }),
  openPanel: (panel) => set({ panel, menu: null }),
  closePanel: () => set({ panel: null }),
  toggleMenu: (menu) => set({ menu: get().menu === menu ? null : menu, panel: null }),
  toggleSound: () => set({ sound: !get().sound }),
  notify: (text, url) => set({ toast: { text, url, key: Date.now() } }),
}));

/** True while the player should not receive movement input. */
export const isBlocked = (s) => s.phase !== 'world' || !s.worldReady || !!s.panel || !!s.menu || !!s.travelling;
