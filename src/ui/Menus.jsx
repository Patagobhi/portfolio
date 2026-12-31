// The menus: pause (with every section one press away), quick travel, settings and controls.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../systems/store.js';
import { useSettings, keyName, calm } from '../systems/settings.js';
import { travelTo } from '../systems/travel.js';
import { player } from '../systems/runtime.js';
import { locations, sections } from '../data/locations.js';
import { useMusic } from '../systems/audio.js';
import { coast, pathLines } from '../world/terrain.js';
import { Arrow, Glyph, Prev } from '../components/Icons.jsx';
import { Dialog } from './Panel.jsx';

const show = (menu) => useStore.getState().set({ menu });
const Back = () => <button className="text-button menu__back" onClick={() => show('pause')}><Prev /> Menu</button>;

export const Keys = ({ list }) => <dl className="keys">{list.map(([k, what]) => <div key={what}><dt>{k.map((x) => <kbd key={x}>{x}</kbd>)}</dt><dd>{what}</dd></div>)}</dl>;
export const controlsFor = (device, scooterKey) => ({
  keys: [[['W', 'A', 'S', 'D'], 'Move'], [['Mouse'], 'Look'], [['E'], 'Interact'], [['Space'], 'Jump'], [['Shift'], 'Sprint'], [[keyName(scooterKey)], 'Scooter'], [['M'], 'Quick travel'], [['Esc'], 'Menu']],
  touch: [[['Stick'], 'Move'], [['Drag'], 'Look'], [['Tap'], 'Walk to a spot or an object'], [['Hand'], 'Interact'], [['Minimap'], 'Quick travel']],
  pad: [[['Left stick'], 'Move'], [['Right stick'], 'Look'], [['X'], 'Interact'], [['A'], 'Jump'], [['B'], 'Sprint'], [['Y'], 'Scooter'], [['View'], 'Quick travel'], [['Menu'], 'Menu']],
})[device];

export function PauseMenu() {
  const { leave, openPanel } = useStore.getState();
  return (
    <Dialog label="Menu" className="pause" onClose={() => show(null)}>
      <h2>Paused</h2>
      <div className="pause__cols">
        <nav className="menu">
          <button onClick={() => show(null)}>Keep exploring <Arrow /></button>
          <button onClick={() => show('map')}>Quick travel</button>
          <button onClick={() => show('settings')}>Settings</button>
          <button onClick={() => show('help')}>Controls</button>
          <button onClick={leave}>Title screen</button>
        </nav>
        <div className="shelf"><h3>Open a section directly</h3><ul>{sections.map((l) => <li key={l.id}><button style={{ '--c': l.color }} onClick={() => openPanel(l.panel)}><i><Glyph name={l.icon} size={22} /></i>{l.name}</button></li>)}</ul></div>
      </div>
    </Dialog>
  );
}

const Switch = ({ label, note, on, onChange }) => <div className="setting"><span id={`s-${label}`}>{label}{note && <small>{note}</small>}</span><button className="switch" role="switch" aria-checked={on} aria-labelledby={`s-${label}`} onClick={() => onChange(!on)}><i /></button></div>;
const Slider = ({ id, label, note, min, max, step, value, onChange }) => <div className="setting"><label htmlFor={`s-${id}`}>{label}{note && <small>{note}</small>}</label><input id={`s-${id}`} type="range" min={min} max={max} step={step} value={value} style={{ '--v': `${((value - min) / (max - min)) * 100}%` }} onInput={(e) => onChange(Number(e.target.value))} onChange={() => {}} /></div>;
const PLAYING = { idle: 'One original piece, played once', playing: 'Playing now, once through', done: 'The piece has ended. Leave and re-enter to hear it again' };
const GRAPHICS = { high: 'Sharpest picture, soft shadows, contact shading', medium: 'Balanced for laptops', low: 'Simple shadows, less grass, no glow' };
const QUALITY = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], TAKEN = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyM', 'Space', 'Escape', 'Tab', 'Enter'];
export function SettingsMenu() {
  const s = useSettings(), sound = useStore((q) => q.sound), toggleSound = useStore((q) => q.toggleSound), device = useStore((q) => q.device), tier = useStore((q) => q.quality), [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const key = (e) => { e.preventDefault(); e.stopImmediatePropagation(); setAsking(false); if (!TAKEN.includes(e.code) && /^(Key|Digit)/.test(e.code)) s.change({ scooterKey: e.code }); };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  }, [asking, s]);
  return (
    <Dialog label="Settings" className="settings" onClose={() => show(null)}>
      <h2>Settings</h2>
      <div className="settings__list">
        <Switch label="Sound" on={sound} onChange={toggleSound} />
        <Slider id="music" label="Music" note={PLAYING[useMusic()]} min={0} max={1} step={0.05} value={s.music} onChange={(music) => s.change({ music })} />
        <Slider id="world" label="World sounds" note="Wind, water, footsteps" min={0} max={1} step={0.05} value={s.world} onChange={(world) => s.change({ world })} />
        <div className="setting"><span id="s-quality">Graphics<small>{GRAPHICS[s.quality] ?? `Auto chose ${tier ?? 'medium'} for this device`}</small></span><div className="segments" role="radiogroup" aria-labelledby="s-quality">{QUALITY.map(([id, name]) => <button key={id} role="radio" aria-checked={s.quality === id} onClick={() => s.change({ quality: id, fit: null })}>{name}</button>)}</div></div>
        <Slider id="look" label="Camera speed" min={0.4} max={2} step={0.1} value={s.look} onChange={(look) => s.change({ look })} />
        <Switch label="Invert vertical look" on={s.invert} onChange={(invert) => s.change({ invert })} />
        <Switch label="Motion blur" note="Only at speed: sprinting, long jumps, the scooter" on={s.blur && !s.lean} onChange={(blur) => s.change({ blur, ...(blur ? { lean: false } : {}) })} />
        <Switch label="Reduced effects" note="Turns off contact shading, blur and glow" on={s.lean} onChange={(lean) => s.change({ lean })} />
        <Switch label="Reduce motion" note="Shorter transitions, calmer title screen" on={calm()} onChange={(v) => s.change({ calm: v })} />
        {device === 'keys' && <div className="setting"><span>Scooter key</span><button className="rebind" onClick={() => setAsking(true)} aria-live="polite">{asking ? 'Press a letter or number' : <kbd>{keyName(s.scooterKey)}</kbd>}</button></div>}
      </div>
      <footer className="menu__foot"><Back /></footer>
    </Dialog>
  );
}

const TABS = [['keys', 'Keyboard'], ['touch', 'Touch'], ['pad', 'Gamepad']];
export function HelpMenu() {
  const [tab, setTab] = useState(useStore.getState().device), key = useSettings((s) => s.scooterKey);
  return (
    <Dialog label="Controls" className="help" onClose={() => show(null)}>
      <h2>Controls</h2>
      <div className="segments" role="radiogroup" aria-label="Device">{TABS.map(([id, name]) => <button key={id} role="radio" aria-checked={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
      <Keys list={controlsFor(tab, key)} />
      <footer className="menu__foot"><Back /></footer>
    </Dialog>
  );
}

const HALF = 70, pct = (v) => `${((v + HALF) / (HALF * 2)) * 100}%`;
/** Quick travel: the minimap, opened out into a chart of the island. Choosing a place takes you there. */
export function MapMenu() {
  const here = useStore((s) => s.location), [hot, setHot] = useState(null);
  const { shore, roads } = useMemo(() => ({
    shore: `M${Array.from({ length: 140 }, (_, i) => { const a = (i / 140) * Math.PI * 2, r = coast(a); return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('L')}Z`,
    roads: pathLines.map((l) => `M${l.pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`).join(''),
  }), []);
  const bind = (l) => ({ onClick: () => travelTo(l.id), onPointerEnter: () => setHot(l.id), onPointerLeave: () => setHot(null), onFocus: () => setHot(l.id), onBlur: () => setHot(null), 'aria-current': here === l.id || undefined });
  return (
    <Dialog label="Quick travel" className="map" onClose={() => show(null)}>
      <div className="map__side">
        <h2>Quick travel</h2>
        <ul>{locations.map((l) => <li key={l.id}><button className={hot === l.id ? 'is-hot' : ''} style={{ '--c': l.color }} {...bind(l)}><i><Glyph name={l.icon} size={20} /></i><span>{l.place}<small>{here === l.id ? 'You are here' : l.name}</small></span></button></li>)}</ul>
      </div>
      <div className="map__board">
        <svg viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`} aria-hidden="true">
          {[62, 66.5].map((r) => <circle key={r} r={r} className="map__ring" />)}{Array.from({ length: 36 }, (_, i) => <path key={i} d={`M0 ${-66.5}V${i % 9 ? -64.8 : -62}`} className="map__tick" transform={`rotate(${i * 10})`} />)}
          <path d={shore} className="map__cliff" transform="translate(0 3.500)" /><path d={shore} className="map__land" /><path d={shore} className="map__shoal" transform="scale(.93)" /><path d={roads} className="map__road" /><circle r="4.600" className="map__water" />
          <g transform={`translate(${player.x.toFixed(1)} ${player.z.toFixed(1)}) rotate(${(180 - (player.yaw * 180) / Math.PI).toFixed(0)}) scale(.42)`} className="map__you"><path d="M0-11 8 8 0 4-8 8Z" /></g>
        </svg>
        {locations.map((l) => <button key={l.id} className={`map__pin${hot === l.id ? ' is-hot' : ''}`} style={{ left: pct(l.x), top: pct(l.z), '--c': l.color }} {...bind(l)}><i><Glyph name={l.icon} size={20} /></i><b>{l.place}</b></button>)}
      </div>
    </Dialog>
  );
}
