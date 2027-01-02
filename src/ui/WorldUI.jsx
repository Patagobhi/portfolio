// Everything drawn over the 3D world. Each piece subscribes only to what it shows.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../systems/store.js';
import { useSettings } from '../systems/settings.js';
import { press } from '../systems/controls.js';
import { fx } from '../systems/runtime.js';
import { byId } from '../data/locations.js';
import { HEIGHT, TOTAL_SHARDS } from '../data/climb.js';
import { checks, clock } from '../climb/run.js';
import SoundToggle from '../components/SoundToggle.jsx';
import { ArrowOut, MenuLines } from '../components/Icons.jsx';
import Minimap from './Minimap.jsx';
import { PagePictures } from './Panel.jsx';
import TouchControls from './TouchControls.jsx';
import { HelpMenu, Keys, MapMenu, MapPicture, PauseMenu, SettingsMenu, controlsFor } from './Menus.jsx';

/** Names a place as you arrive, then gets out of the way. */
function PlaceName() {
  const id = useStore((s) => s.location), [show, setShow] = useState(null), busy = useStore((s) => !!(s.panel || s.menu));
  useEffect(() => { if (!id) return; const a = setTimeout(() => setShow(id), 350), b = setTimeout(() => setShow(null), 3400); return () => { clearTimeout(a); clearTimeout(b); }; }, [id]);
  const l = byId[show ?? id];
  return <div className={`place-name${show && !busy ? ' is-on' : ''}`} aria-live="polite">{l && <><strong>{l.place}</strong><span>{l.blurb}</span></>}</div>;
}

/** The climb's own readout: time, height, crystals, checkpoints. Only there while you climb. */
function ClimbHud() {
  const c = useStore((s) => (s.panel || s.menu ? null : s.climb)); if (!c) return null;
  return <div className="climb-hud" role="timer" aria-label="Sky Climb"><strong>{clock(c.t)}</strong><span><i style={{ '--at': Math.min(1, c.high / HEIGHT) }} />{Math.round(c.high)} m</span><span className="climb-hud__marks">{checks.map((k, i) => <b key={k.i} className={c.check >= i ? 'is-on' : ''} />)}</span><span>{c.shards}/{TOTAL_SHARDS} crystals</span></div>;
}

/** Frames drawn per second, twice a second. Written straight into the page, so counting costs nothing. */
function Fps() {
  const ref = useRef();
  useEffect(() => {
    let n = 0, from = performance.now(), id = 0;
    const tick = (t) => { const ms = t - from; n++; if (ms > 2000) { n = 0; from = t; } else if (ms >= 500) { ref.current.textContent = `${((n * 1000) / ms).toFixed(2)} fps`; n = 0; from = t; } id = requestAnimationFrame(tick); }; // a gap of seconds means the tab was hidden, not slow
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, []);
  return <div className="fps" ref={ref} aria-hidden="true">0.00 fps</div>;
}

function Prompt() {
  const p = useStore((s) => (s.panel || s.menu ? null : s.prompt)), device = useStore((s) => s.device), last = useRef(p); if (p) last.current = p;
  return <button className={`prompt${p ? ' is-on' : ''}`} onClick={() => press('interact')} tabIndex={p ? 0 : -1} aria-hidden={!p}>{device !== 'touch' && <kbd>{device === 'pad' ? 'X' : 'E'}</kbd>}<span>{last.current?.label}</span></button>;
}

function Toast() {
  const toast = useStore((s) => s.toast), set = useStore((s) => s.set);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => set({ toast: null }), toast.url ? 9000 : 3600); return () => clearTimeout(t); }, [toast, set]);
  return <div className={`toast${toast ? ' is-on' : ''}`} role="status">{toast && <><span>{toast.text}</span>{toast.url && <a href={toast.url} target="_blank" rel="noreferrer">Open it <ArrowOut /></a>}</>}</div>;
}

function Tutorial() {
  const seen = useStore((s) => s.hintsSeen), device = useStore((s) => s.device), key = useSettings((s) => s.scooterKey), [gone, setGone] = useState(false);
  useEffect(() => { if (!seen) return; const t = setTimeout(() => setGone(true), 7500); return () => clearTimeout(t); }, [seen]);
  return gone ? null : <div className={`tutorial${seen ? ' is-leaving' : ''}`} aria-label="Controls"><Keys list={controlsFor(device, key).slice(0, 7)} /></div>;
}

/**
 * The browser prepares its own drawing the first time it meets a shape, which held up the opening flight and the first look at the map.
 * So each kind of window is drawn once behind the loading screen: too faint to see, out of reach of pointer, keyboard and screen reader.
 */
export function Rehearsal() {
  const [over, setOver] = useState(false); useEffect(() => { const t = setTimeout(() => setOver(true), 1100); return () => clearTimeout(t); }, []); // gone again before the world's own shaders are prepared
  return over ? null : <div className="rehearsal" inert aria-hidden="true">
    <div className="hud"><div className="hud-tools"><SoundToggle compact /><button className="chip-button"><MenuLines /></button></div><div className="fps">0.00 fps</div><div className="place-name is-on"><strong>{byId.plaza.place}</strong><span>{byId.plaza.blurb}</span></div><Minimap /><div className="tutorial"><Keys list={controlsFor('keys', useSettings.getState().scooterKey).slice(0, 7)} /></div><div className="prompt is-on"><kbd>E</kbd><span>{byId.plaza.place}</span></div></div>
    <MapPicture /><PagePictures />
  </div>;
}

const MENUS = { map: MapMenu, pause: PauseMenu, settings: SettingsMenu, help: HelpMenu };
export default function WorldUI() {
  const menu = useStore((s) => s.menu), under = useStore((s) => !!(s.menu || s.panel)), touch = useStore((s) => s.device === 'touch'), [delay] = useState(() => (fx.intro < 1 ? '2.2s' : '0s')), Menu = MENUS[menu];
  return (
    <>
      <div className={`hud${touch ? ' hud--touch' : ''}${under ? ' is-under' : ''}`} style={{ animationDelay: delay }}>
        <div className="hud-tools"><SoundToggle compact /><button className="chip-button" onClick={() => press('pause')} aria-label="Menu" title="Menu (Esc)"><MenuLines /></button></div>
        <Fps /><PlaceName /><ClimbHud /><Minimap />{touch ? <TouchControls /> : <Tutorial />}<Prompt /><Toast />
      </div>
      {Menu && <Menu key={menu} />}
    </>
  );
}
