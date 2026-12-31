import { useCallback } from 'react';
import { useStore } from './systems/store.js';
import EntryScreen from './components/EntryScreen.jsx';
import PortfolioPage from './ui/PortfolioPage.jsx';

export default function App() {
  const phase = useStore((s) => s.phase);
  const onRevealed = useCallback(() => {}, []);
  if (phase === 'portfolio') return <PortfolioPage />;
  return <EntryScreen onRevealed={onRevealed} />;
}
