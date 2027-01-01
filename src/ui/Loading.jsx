import { useStore } from '../systems/store.js';
import '../styles/ui.css';

/** `again`: the world was there before and is being set up once more. */
export default function Loading({ show, again }) {
  const p = useStore((s) => s.loadProgress), error = useStore((s) => s.loadError), browse = useStore((s) => s.browse);
  const pct = Math.round(p * 100), word = again ? 'Setting up the graphics' : pct < 35 ? 'Raising the island' : pct < 80 ? 'Filling the fountain' : 'Unlocking the doors';
  return (
    <div className={`loading${show || error ? ' is-on' : ''}${error ? ' is-error' : again ? ' is-again' : ''}`} role="status">
      {error
        ? <><p>{error}</p><button className="button button--big" onClick={browse}>View my work instead</button></>
        : again ? <><div className="loading__bar"><i /></div><p>{word}</p></>
        : <><div className="loading__bar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label="Loading the world"><i style={{ transform: `scaleX(${p})` }} /></div><p>{word} <span>{pct}%</span></p></>}
    </div>
  );
}
