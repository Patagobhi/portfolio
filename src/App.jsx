import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import gsap from 'gsap';
import { useStore } from './systems/store.js';
import { player, view, fx } from './systems/runtime.js';
import { ENTRY } from './data/entry.js';
import { emit } from './systems/audio.js';
import EntryScreen from './components/EntryScreen.jsx';
import Loading from './ui/Loading.jsx';
import WorldBoundary from './ui/WorldBoundary.jsx';

const WorldCanvas = lazy(() => import('./scenes/WorldCanvas.jsx'));
const PortfolioPage = lazy(() => import('./ui/PortfolioPage.jsx'));
const WorldUI = lazy(() => import('./ui/WorldUI.jsx'));
const LOOK = import.meta.env.DEV && new URLSearchParams(location.search).has('look');

export default function App() {
  const phase = useStore((s) => s.phase);
  const worldReady = useStore((s) => s.worldReady);
  const set = useStore((s) => s.set);
  const [mounted, setMounted] = useState(LOOK);
  const [handoff, setHandoff] = useState(false);
  const onRevealed = useCallback(() => setMounted(true), []);

  // Downloads start on the click, while the light is still spreading; the renderer mounts once the reveal is done.
  useEffect(() => {
    if (phase !== 'entering') return;
    emit('enter');
    Promise.all([import('./scenes/WorldCanvas.jsx'), import('./ui/WorldUI.jsx')]).catch(() => set({ loadError: 'The 3D world could not be downloaded.' }));
    import('./scenes/assets.js').then((m) => m.loadAssets((p) => set({ loadProgress: p }))).catch(() => {});
  }, [phase, set]);

  // The live camera begins in the exact pose of the artwork, then he runs in and it swings round behind him.
  const onReady = useCallback(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, [x, , z] = ENTRY.figure;
    if (reduced || useStore.getState().phase !== 'entering') fx.intro = 1;
    else {
      Object.assign(player, { x, z, y: 0.36, yaw: Math.PI - 0.3, auto: { x: 0.5, z: 5.9, speed: 6.2 }, teleport: player.teleport + 1 }); view.yaw = 0; view.pitch = 0.16; fx.intro = 0;
      gsap.to(fx, { intro: 1, duration: 2.7, ease: 'none', delay: 0.25 });
    }
    const go = useStore.getState().phase === 'entering';
    set({ worldReady: true, ...(go ? { phase: 'world', location: 'plaza' } : {}) });
    setHandoff(true); setTimeout(() => setHandoff(false), 750);
  }, [set]);

  const entry = !LOOK && (phase === 'entry' || phase === 'entering' || (phase === 'world' && handoff));
  return (
    <>
      {mounted && <WorldBoundary><Suspense fallback={null}><div className="stage" inert={phase === 'portfolio'}><WorldCanvas onReady={onReady} paused={worldReady && phase === 'portfolio'} /></div></Suspense></WorldBoundary>}
      {phase === 'world' && !LOOK && <Suspense fallback={null}><WorldUI /></Suspense>}
      {phase === 'portfolio' && <Suspense fallback={null}><PortfolioPage /></Suspense>}
      {entry && <EntryScreen onRevealed={onRevealed} leaving={phase === 'world'} />}
      {phase === 'entering' && <Loading show={mounted} />}
    </>
  );
}
