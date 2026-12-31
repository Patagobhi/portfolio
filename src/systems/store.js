import { create } from 'zustand';

const wantsPortfolio = () => /^#(projects|reel|about|skills|achievements|lab|contact|portfolio)/.test(window.location.hash);

/**
 * phase: entry -> entering -> world,  or portfolio at any time.
 * Per-frame values (positions, velocities) never go in here: they live in systems/runtime.js.
 */
export const useStore = create((set, get) => ({
  phase: wantsPortfolio() ? 'portfolio' : 'entry',
  worldReady: false,
  loadProgress: 0,
  loadError: null,
  sound: false,
  panel: null, // { type: 'about' | 'project' | 'achievement' | 'contact' | 'welcome' | 'experiment', id? }
  menu: null, // 'travel' | 'pause' | null
  prompt: null, // { label, id }
  location: null,
  travelling: null,
  quality: null,
  hintsSeen: false,

  set,
  enter: () => get().phase === 'entry' && set({ phase: 'entering' }),
  openPortfolio: (section = 'projects') => {
    window.history.pushState(null, '', `#${section}`);
    set({ phase: 'portfolio', panel: null, menu: null, prompt: null });
  },
  leavePortfolio: () => {
    window.history.pushState(null, '', window.location.pathname);
    set({ phase: get().worldReady ? 'world' : 'entry', panel: null, menu: null });
  },
  openPanel: (panel) => set({ panel, menu: null }),
  closePanel: () => set({ panel: null }),
  toggleMenu: (menu) => set({ menu: get().menu === menu ? null : menu, panel: null }),
  toggleSound: () => set({ sound: !get().sound }),
}));

/** True while the player should not receive movement input. */
export const isBlocked = (s) => s.phase !== 'world' || !!s.panel || !!s.menu || !!s.travelling;

window.addEventListener('popstate', () => {
  const s = useStore.getState();
  if (wantsPortfolio()) s.set({ phase: 'portfolio', panel: null, menu: null });
  else if (s.phase === 'portfolio') s.set({ phase: s.worldReady ? 'world' : 'entry' });
});
