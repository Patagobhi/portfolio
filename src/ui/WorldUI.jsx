// Everything drawn over the 3D world. Each piece subscribes only to what it shows.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../systems/store.js';
import { interact } from '../systems/interactions.js';
import { toggleScooter } from '../systems/scooter.js';
import { travelTo } from '../systems/travel.js';
import { isTouch } from '../systems/input.js';
import { player, fx } from '../systems/runtime.js';
import { locations, byId } from '../data/locations.js';
import { coast, pathLines } from '../world/terrain.js';
import SoundToggle from '../components/SoundToggle.jsx';
import { Arrow, ArrowOut, Glyph, MenuLines } from '../components/Icons.jsx';
import Panel, { Dialog } from './Panel.jsx';
import Minimap from './Minimap.jsx';

/** Names a place as you arrive, then gets out of the way. */
function PlaceName() {
  const id = useStore((s) => s.location), [show, setShow] = useState(null), busy = useStore((s) => !!(s.panel || s.menu));
  useEffect(() => { if (!id) return; const a = setTimeout(() => setShow(id), 350), b = setTimeout(() => setShow(null), 3400); return () => { clearTimeout(a); clearTimeout(b); }; }, [id]);
  const l = byId[show ?? id];
  return <div className={`place-name${show && !busy ? ' is-on' : ''}`} aria-live="polite">{l && <><strong>{l.name}</strong><span>{l.blurb}</span></>}</div>;
}

function Prompt() {
  const p = useStore((s) => (s.panel || s.menu ? null : s.prompt)), last = useRef(p); if (p) last.current = p;
  return <button className={`prompt${p ? ' is-on' : ''}`} onClick={() => interact()} tabIndex={p ? 0 : -1} aria-hidden={!p}><kbd>E</kbd><span>{last.current?.label}</span></button>;
}

function Toast() {
  const toast = useStore((s) => s.toast), set = useStore((s) => s.set);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => set({ toast: null }), toast.url ? 9000 : 3600); return () => clearTimeout(t); }, [toast, set]);
  return <div className={`toast${toast ? ' is-on' : ''}`} role="status">{toast && <><span>{toast.text}</span>{toast.url && <a href={toast.url} target="_blank" rel="noreferrer">Open it <ArrowOut /></a>}</>}</div>;
}

const KEYS = [[['W', 'A', 'S', 'D'], 'Move'], [['Mouse'], 'Look'], [['E'], 'Interact'], [['R'], 'Scooter'], [['Shift'], 'Sprint'], [['Space'], 'Jump'], [['M'], 'Map']];
const KeyList = () => <dl className="keys">{KEYS.map(([k, what]) => <div key={what}><dt>{k.map((x) => <kbd key={x}>{x}</kbd>)}</dt><dd>{what}</dd></div>)}</dl>;

function Tutorial() {
  const seen = useStore((s) => s.hintsSeen), [gone, setGone] = useState(false);
  useEffect(() => { if (!seen) return; const t = setTimeout(() => setGone(true), 8500); return () => clearTimeout(t); }, [seen]);
  return gone ? null : <div className={`tutorial${seen ? ' is-leaving' : ''}`} aria-label="Controls"><KeyList /></div>;
}

function TouchControls() {
  const seen = useStore((s) => s.hintsSeen), riding = useStore((s) => s.riding), inside = useStore((s) => s.room);
  return <><p className={`tour-hint${seen ? ' is-leaving' : ''}`}>Tap to walk. Drag to look around.</p>{!inside && <button className="chip-button scooter-button" onClick={toggleScooter}>{riding ? 'Hop off' : 'Scooter'}</button>}</>;
}

const HALF = 70, pct = (v) => `${((v + HALF) / (HALF * 2)) * 100}%`;
/** The full map: the minimap, opened out. Choosing a place takes you there. */
function MapMenu() {
  const close = useStore((s) => s.toggleMenu), here = useStore((s) => s.location);
  const { shore, roads } = useMemo(() => ({
    shore: `M${Array.from({ length: 140 }, (_, i) => { const a = (i / 140) * Math.PI * 2, r = coast(a); return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('L')}Z`,
    roads: pathLines.map((l) => `M${l.pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`).join(''),
  }), []);
  return (
    <Dialog label="Map" className="map" onClose={() => close('map')}>
      <h2>Where to?</h2>
      <div className="map__board">
        <svg viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`} aria-hidden="true"><path d={shore} className="map__cliff" transform="translate(0 3.500)" /><path d={shore} className="map__land" /><path d={roads} className="map__road" />
          <g transform={`translate(${player.x.toFixed(1)} ${player.z.toFixed(1)}) rotate(${(180 - (player.yaw * 180) / Math.PI).toFixed(0)}) scale(.42)`} className="map__you"><path d="M0-11 8 8 0 4-8 8Z" /></g></svg>
        {locations.map((l) => <button key={l.id} className="map__pin" style={{ left: pct(l.x), top: pct(l.z), '--c': l.color }} aria-current={here === l.id} onClick={() => travelTo(l.id)}><i><Glyph name={l.icon} size={20} /></i><b>{l.name}</b></button>)}
      </div>
    </Dialog>
  );
}

function PauseMenu() {
  const s = useStore.getState(), touch = isTouch();
  return (
    <Dialog label="Paused" className="pause" onClose={() => s.toggleMenu('pause')}>
      <h2>Paused</h2>
      {touch ? <p>Tap the ground to walk there, tap an object to walk up to it, and drag to look around.</p> : <KeyList />}
      <div className="row"><button className="button button--big" onClick={() => s.toggleMenu('pause')}><span>Keep exploring</span><Arrow /></button><SoundToggle /></div>
    </Dialog>
  );
}

export default function WorldUI() {
  const menu = useStore((s) => s.menu), panel = useStore((s) => s.panel), toggle = useStore((s) => s.toggleMenu), touch = useMemo(isTouch, []), [delay] = useState(() => (fx.intro < 1 ? '2.2s' : '0s'));
  return (
    <div className={`hud${touch ? ' hud--touch' : ''}`} style={{ animationDelay: delay }}>
      <div className="hud-tools"><SoundToggle compact /><button className="chip-button" onClick={() => toggle('pause')} aria-label="Menu" title="Menu (Esc)"><MenuLines /></button></div>
      <PlaceName /><Prompt /><Toast /><Minimap />
      {touch ? <TouchControls /> : <Tutorial />}
      {menu === 'map' && <MapMenu />}{menu === 'pause' && <PauseMenu />}{panel && <Panel />}
    </div>
  );
}
