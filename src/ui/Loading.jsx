import { useStore } from '../systems/store.js';
import '../styles/ui.css';

export default function Loading({ show }) {
  const p = useStore((s) => s.loadProgress), error = useStore((s) => s.loadError), open = useStore((s) => s.openPortfolio);
  const pct = Math.round(p * 100), word = pct < 35 ? 'Raising the island' : pct < 80 ? 'Lighting the lanterns' : 'Opening the gates';
  return (
    <div className={`loading${show || error ? ' is-on' : ''}${error ? ' is-error' : ''}`} role="status">
      {error
        ? <><p>{error}</p><button className="pill pill--solid" onClick={() => open('projects')}>View the portfolio instead</button></>
        : <><div className="loading__bar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label="Loading the world"><i style={{ transform: `scaleX(${p})` }} /></div><p>{word} <span>{pct}%</span></p></>}
    </div>
  );
}
