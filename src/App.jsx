import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import gsap from 'gsap';
import { useStore } from './systems/store.js';
import { player, view, fx } from './systems/runtime.js';
import { ENTRY } from './data/entry.js';
import { emit } from './systems/audio.js';
import { calm, useSettings } from './systems/settings.js';
import EntryScreen from './components/EntryScreen.jsx';
import Loading from './ui/Loading.jsx';
import WorldBoundary from './ui/WorldBoundary.jsx';

const WorldCanvas = lazy(() => import('./scenes/WorldCanvas.jsx'));
const Browse = lazy(() => import('./ui/Browse.jsx'));
const WorldUI = lazy(() => import('./ui/WorldUI.jsx'));
const Panel = lazy(() => import('./ui/Panel.jsx'));
const LOOK = import.meta.env.DEV && new URLSearchParams(location.search).has('look');

export default function App() {
  const phase = useStore((s) => s.phase);
  const set = useStore((s) => s.set), panel = useStore((s) => s.panel), quality = useSettings((s) => s.quality);
  const [mounted, setMounted] = useState(LOOK);
  const [handoff, setHandoff] = useState(false);
  const onRevealed = useCallback(() => setMounted(true), []);

  // Downloads start on the click, while the light is still spreading; the renderer mounts once the reveal is done.
  useEffect(() => {
    if (phase === 'entry' && !LOOK) { setMounted(false); return; } // back on the title screen: let the world go
    if (phase !== 'entering') return;
    emit('enter');
    Promise.all([import('./scenes/WorldCanvas.jsx'), import('./ui/WorldUI.jsx')]).catch(() => set({ loadError: 'The 3D world could not be downloaded.' }));
    import('./scenes/assets.js').then((m) => m.loadAssets((p) => set({ loadProgress: p }))).catch(() => {});
  }, [phase, set]);

  // The live camera starts in the exact pose of the still, he drops out of the light onto the plaza, and it glides in behind him.
  const onReady = useCallback(() => {
    const { skip } = useStore.getState(), [x, y, z] = ENTRY.drop;
    if (skip || calm() || useStore.getState().phase !== 'entering') fx.intro = 1;
    else {
      Object.assign(player, { x, y, z, vy: 0, grounded: false, yaw: Math.PI, auto: null, teleport: player.teleport + 1 }); view.yaw = 0; view.pitch = 0.16; fx.intro = 0;
      gsap.to(fx, { intro: 1, duration: 2.9, ease: 'none', delay: 0.35 });
    }
    const go = useStore.getState().phase === 'entering';
    set({ worldReady: true, ...(go ? { phase: 'world', location: skip ? 'arcade' : 'plaza' } : {}) });
    if (go) { setHandoff(true); setTimeout(() => setHandoff(false), 750); }
  }, [set]);

  const entry = !LOOK && (phase === 'entry' || phase === 'entering' || (phase === 'world' && handoff));
  return (
    <>
      {mounted && phase !== 'browse' && <WorldBoundary><Suspense fallback={null}><div className="stage"><WorldCanvas key={quality} onReady={onReady} /></div></Suspense></WorldBoundary>}
      {phase === 'world' && !LOOK && <Suspense fallback={null}><WorldUI /></Suspense>}
      {phase === 'browse' && <Suspense fallback={null}><Browse /></Suspense>}
      {entry && <EntryScreen onRevealed={onRevealed} leaving={phase === 'world'} />}
      {phase === 'entering' && <Loading show={mounted} />}
      {panel && phase !== 'browse' && <Suspense fallback={null}><Panel /></Suspense>}
    </>
  );
}
