// On-screen controls for phones and tablets: stick on the left, actions on the right, everything in between looks around.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../systems/store.js';
import { press, steer } from '../systems/controls.js';
import { Boot, Hand, JumpUp, ScooterIcon } from '../components/Icons.jsx';

function Stick() {
  const base = useRef(), knob = useRef(), id = useRef(null);
  const move = (e) => {
    if (e.pointerId !== id.current) return; const r = base.current.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.72), y = (e.clientY - r.top - R) / (R * 0.72); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    knob.current.style.transform = `translate(${x * R * 0.62}px, ${y * R * 0.62}px)`; steer('touch', l < 0.16 ? { x: 0, y: 0 } : { x, y: -y });
  };
  const end = (e) => { if (e.pointerId !== id.current) return; id.current = null; knob.current.style.transform = ''; steer('touch', { x: 0, y: 0 }); };
  useEffect(() => () => steer('touch', { x: 0, y: 0, run: false }), []);
  return <div className="stick" ref={base} role="application" aria-label="Move" onPointerDown={(e) => { id.current = e.pointerId; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone */ } move(e); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}><i ref={knob} /></div>;
}

/** Acts the moment it is touched, like a real button. */
const Key = ({ name, label, onPress, children, ...rest }) => <button className={`key key--${name}`} aria-label={label} onPointerDown={(e) => { e.preventDefault(); onPress(); }} onClick={(e) => { if (e.detail === 0) onPress(); }} {...rest}>{children}</button>;

export default function TouchControls() {
  const seen = useStore((s) => s.hintsSeen), riding = useStore((s) => s.riding), inside = useStore((s) => s.room), prompt = useStore((s) => s.prompt), busy = useStore((s) => !!(s.menu || s.panel || s.travelling)), [run, setRun] = useState(false);
  useEffect(() => { steer('touch', { run: run && !busy }); }, [run, busy]);
  return (
    <div className={`touch${busy ? ' is-dim' : ''}`} inert={busy}>
      {!prompt && <p className={`touch__hint${seen ? ' is-leaving' : ''}`}>Stick to move. Drag anywhere else to look around.</p>}
      <Stick />
      <div className="touch__keys">
        <Key name="act" label={prompt?.label ?? 'Interact'} onPress={() => press('interact')} disabled={!prompt}><Hand /></Key>
        <Key name="jump" label="Jump" onPress={() => press('jump')}><JumpUp /></Key>
        <Key name="run" label="Sprint" aria-pressed={run} onPress={() => setRun((v) => !v)}><Boot /></Key>
        {!inside && <Key name="ride" label={riding ? 'Hop off the scooter' : 'Ride the scooter'} aria-pressed={riding} onPress={() => press('scooter')}><ScooterIcon /></Key>}
      </div>
    </div>
  );
}
