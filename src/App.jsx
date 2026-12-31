import { lazy, Suspense, useCallback, useState } from 'react';
import { useStore } from './systems/store.js';
import EntryScreen from './components/EntryScreen.jsx';
import PortfolioPage from './ui/PortfolioPage.jsx';

const WorldCanvas = lazy(() => import('./scenes/WorldCanvas.jsx'));

export default function App() {
  const phase = useStore((s) => s.phase);
  const worldReady = useStore((s) => s.worldReady);
  const set = useStore((s) => s.set);
  const [mounted, setMounted] = useState(false);
  const onRevealed = useCallback(() => setMounted(true), []);
  const onReady = useCallback(() => set({ worldReady: true, phase: 'world' }), [set]);
  const dev = import.meta.env.DEV && location.search.includes('look');
  return (
    <>
      {(mounted || dev) && <Suspense fallback={null}><div className="stage"><WorldCanvas onReady={onReady} /></div></Suspense>}
      {phase === 'portfolio' && <PortfolioPage />}
      {!dev && (phase === 'entry' || (phase === 'entering' && !worldReady)) && <EntryScreen onRevealed={onRevealed} />}
    </>
  );
}
