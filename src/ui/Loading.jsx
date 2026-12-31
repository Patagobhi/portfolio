import { useStore } from '../systems/store.js';
import '../styles/ui.css';

export default function Loading({ show }) {
  const p = useStore((s) => s.loadProgress), error = useStore((s) => s.loadError), browse = useStore((s) => s.browse);
  const pct = Math.round(p * 100), word = pct < 35 ? 'Raising the island' : pct < 80 ? 'Filling the fountain' : 'Unlocking the doors';
  return (
    <div className={`loading${show || error ? ' is-on' : ''}${error ? ' is-error' : ''}`} role="status">
      {error
        ? <><p>{error}</p><button className="button button--big" onClick={browse}>View my work instead</button></>
        : <><div className="loading__bar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label="Loading the world"><i style={{ transform: `scaleX(${p})` }} /></div><p>{word} <span>{pct}%</span></p></>}
    </div>
  );
}
