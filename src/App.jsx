import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import gsap from 'gsap';
import { useStore } from './systems/store.js';
import { player, view, fx } from './systems/runtime.js';
import { ENTRY } from './data/entry.js';
import { asset } from './systems/asset.js';
import { emit } from './systems/audio.js';
import { calm, settings, useSettings } from './systems/settings.js';
import { later } from './systems/later.js';
import { watchGraphics } from './systems/graphics.js';
import { detectQuality } from './systems/quality.js';
import EntryScreen from './components/EntryScreen.jsx';
import Loading from './ui/Loading.jsx';
import WorldBoundary from './ui/WorldBoundary.jsx';

const WorldCanvas = lazy(() => import('./scenes/WorldCanvas.jsx'));
const Browse = lazy(() => import('./ui/Browse.jsx'));
const WorldUI = lazy(() => import('./ui/WorldUI.jsx'));
const Rehearsal = lazy(() => import('./ui/WorldUI.jsx').then((m) => ({ default: m.Rehearsal })));
const Panel = lazy(() => import('./ui/Panel.jsx'));
const LOOK = import.meta.env.DEV && new URLSearchParams(location.search).has('look');

/** The still and the live view are the same picture. For this long (ms) one dissolves into the other, and nothing moves until it is over: two moving pictures on top of each other would look double. */
const HANDOFF = 220;

export default function App() {
  const phase = useStore((s) => s.phase);
  const set = useStore((s) => s.set), panel = useStore((s) => s.panel), ready = useStore((s) => s.worldReady), quality = useSettings((s) => s.quality);
  const [mounted, setMounted] = useState(LOOK);
  const [handoff, setHandoff] = useState(false);
  const [build, setBuild] = useState(0); // counts up when the world has to be built again
  const onRevealed = useCallback(() => setMounted(true), []);

  // Downloads start on the click, while the light is still spreading; the renderer mounts once the reveal is done.
  useEffect(() => {
    if (phase === 'entry' && !LOOK) { setMounted(false); return; } // back on the title screen: let the world go
    if (phase !== 'entering') return;
    emit('enter');
    Promise.all([import('./scenes/WorldCanvas.jsx'), import('./ui/WorldUI.jsx')]).catch(() => set({ loadError: 'The 3D world could not be downloaded.' }));
    if (detectQuality().ao) import('n8ao').catch(() => {}); // the world asks for it last, and then waits for it
    import('./scenes/assets.js').then((m) => m.loadAssets((p) => set({ loadProgress: p }))).catch(() => {});
    import('./scenes/surface.js').then((m) => m.loadTextures(detectQuality().name === 'low')).catch(() => {});
  }, [phase, set]);

  // While the title screen is quiet, the world's files are fetched into the browser cache, so the click has little left to wait for. Nothing is unpacked yet.
  useEffect(() => {
    if (phase !== 'entry' || LOOK || navigator.connection?.saveData) return; let live = true;
    const t = setTimeout(async () => { try { const { ahead } = await import('./systems/files.js'); import('./scenes/WorldCanvas.jsx'); import('./ui/WorldUI.jsx'); const q = detectQuality(), list = ahead(q.name === 'low'); if (q.ao) import('n8ao'); await Promise.all([0, 1, 2].map(async () => { while (live && list.length) await (await fetch(asset(list.shift()), { priority: 'low' })).arrayBuffer(); })); if (live) later.cached = true; } catch { /* it will load on the click instead */ } }, 2600);
    return () => { live = false; clearTimeout(t); };
  }, [phase]);

  // The live camera starts in the exact pose of the still, he drops out of the light onto the plaza, and it glides in behind him.
  const onReady = useCallback(() => {
    const { skip } = useStore.getState(), [x, y, z] = ENTRY.drop;
    if (skip || calm() || useStore.getState().phase !== 'entering') fx.intro = 1;
    else {
      Object.assign(player, { x, y, z, vy: 0, grounded: false, yaw: Math.PI, auto: null, teleport: player.teleport + 1 }); view.yaw = 0; view.pitch = 0.16; fx.intro = 0;
      gsap.to(fx, { intro: 1, duration: 2.9, ease: 'none', delay: HANDOFF / 1000 + 0.05 }); // he only starts to fall, and the camera to move, once the still is gone
    }
    const go = useStore.getState().phase === 'entering';
    set({ worldReady: true, ...(go ? { phase: 'world', location: skip ? 'arcade' : 'plaza' } : {}) });
    if (go) { setHandoff(true); setTimeout(() => setHandoff(false), HANDOFF); }
  }, [set]);

  // A lost graphics card costs a few seconds, not the visit: he stands where he stood. If it keeps happening, the picture gets lighter.
  const stage = useCallback((el) => watchGraphics(el, {
    lost: () => set({ worldReady: false }),
    back: (times) => { const s = settings(), now = s.fit ?? useStore.getState().quality; if (times > 1 && s.quality === 'auto' && now !== 'low') s.change({ fit: now === 'high' ? 'medium' : 'low' }); setBuild((n) => n + 1); },
    dead: () => set({ loadError: 'The graphics card stopped answering. Reload the page to try again.', worldReady: false, phase: 'entering' }),
  }), [set]);

  const entry = !LOOK && (phase === 'entry' || phase === 'entering' || (phase === 'world' && handoff));
  return (
    <>
      {mounted && phase !== 'browse' && <WorldBoundary><Suspense fallback={null}><div className="stage" ref={stage}><WorldCanvas key={`${quality}${build}`} onReady={onReady} /></div></Suspense></WorldBoundary>}
      {phase === 'world' && !LOOK && <Suspense fallback={null}><WorldUI /></Suspense>}
      {phase === 'browse' && <Suspense fallback={null}><Browse /></Suspense>}
      {entry && <EntryScreen onRevealed={onRevealed} leaving={phase === 'world'} />}
      {phase === 'entering' && <Loading show={mounted} />}
      {phase === 'entering' && mounted && <Suspense fallback={null}><Rehearsal /></Suspense>}
      {phase === 'world' && !ready && !LOOK && <Loading show again />}
      {panel && phase !== 'browse' && <Suspense fallback={null}><Panel /></Suspense>}
    </>
  );
}
