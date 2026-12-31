// Everything drawn over the 3D world. Each piece subscribes only to what it shows.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../systems/store.js';
import { interact } from '../systems/interactions.js';
import { travelTo } from '../systems/travel.js';
import { isTouch } from '../systems/input.js';
import { player, fx } from '../systems/runtime.js';
import { locations, byId, REEL_SPOT } from '../data/locations.js';
import { profile } from '../data/profile.js';
import { achievements } from '../data/achievements.js';
import { experiments } from '../data/experiments.js';
import { coast, pathLines } from '../world/terrain.js';
import SoundToggle from '../components/SoundToggle.jsx';
import { Mark, Arrow } from '../components/Icons.jsx';
import { About, Skills, Contact, ProjectBody, projects } from './Content.jsx';
import Reel from './Reel.jsx';
import '../styles/ui.css';
import '../styles/content.css';

export const NAV = [['about', 'About'], ['projects', 'Projects'], ['reel', 'Gameplay Reel'], ['skills', 'Skills'], ['achievements', 'Achievements'], ['contact', 'Contact']];

function TopBar() {
  const open = useStore((s) => s.openPortfolio), toggle = useStore((s) => s.toggleMenu);
  return (
    <header className="hud-top">
      <button className="hud-brand" onClick={() => toggle('pause')} aria-label="Menu"><Mark /></button>
      <nav aria-label="Portfolio sections">{NAV.map(([id, l]) => <button key={id} onClick={() => open(id)}>{l}</button>)}</nav>
      <div className="hud-tools"><SoundToggle /><button className="pill" onClick={() => toggle('travel')}>Map <kbd>M</kbd></button></div>
    </header>
  );
}

/** Names a place as you arrive, then gets out of the way. */
function PlaceName() {
  const id = useStore((s) => s.location), [show, setShow] = useState(null);
  useEffect(() => { if (!id) return; const a = setTimeout(() => setShow(id), 350), b = setTimeout(() => setShow(null), 3600); return () => { clearTimeout(a); clearTimeout(b); }; }, [id]);
  const l = byId[show ?? id];
  const busy = useStore((s) => !!(s.panel || s.menu));
  return <div className={`place-name${show && !busy ? ' is-on' : ''}`} aria-live="polite">{l && <><strong>{l.name}</strong><span>{l.blurb}</span></>}</div>;
}

function Prompt() {
  const p = useStore((s) => (s.panel || s.menu ? null : s.prompt)), last = useRef(p); if (p) last.current = p;
  return <button className={`prompt${p ? ' is-on' : ''}`} onClick={interact} tabIndex={p ? 0 : -1} aria-hidden={!p}><kbd>E</kbd><span>{last.current?.label}</span></button>;
}

function Tutorial() {
  const seen = useStore((s) => s.hintsSeen), [gone, setGone] = useState(false);
  useEffect(() => { if (!seen) return; const t = setTimeout(() => setGone(true), 4500); return () => clearTimeout(t); }, [seen]);
  if (gone) return null;
  return (
    <dl className={`tutorial${seen ? ' is-leaving' : ''}`} aria-label="Controls">
      <div><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Move</dd></div>
      <div><dt><kbd>Mouse</kbd></dt><dd>Look</dd></div>
      <div><dt><kbd>Shift</kbd></dt><dd>Sprint</dd></div>
      <div><dt><kbd>Space</kbd></dt><dd>Jump</dd></div>
      <div><dt><kbd>E</kbd></dt><dd>Interact</dd></div>
    </dl>
  );
}

/** Phones get a guided tour: tap a place, drag to look around. No thumbsticks. */
function TourStrip() {
  const here = useStore((s) => s.location);
  const seen = useStore((s) => s.hintsSeen);
  return <><p className={`tour-hint${seen ? ' is-leaving' : ''}`}>Tap to walk. Drag to look around.</p><nav className="tour" aria-label="Places">{locations.map((l) => <button key={l.id} aria-current={here === l.id} onClick={() => travelTo(l.id)}>{l.name}</button>)}</nav></>;
}

/** Shared dialog behaviour: focus in, keep Tab inside, focus back out. */
function Dialog({ label, className, onClose, children }) {
  const ref = useRef();
  useEffect(() => {
    const before = document.activeElement, el = ref.current; el.focus({ preventScroll: true });
    const tab = (e) => {
      if (e.key !== 'Tab') return; const f = [...el.querySelectorAll('button, a[href], iframe, video, [tabindex="0"]')].filter((n) => !n.disabled); if (!f.length) return;
      const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === el)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    el.addEventListener('keydown', tab); return () => { el.removeEventListener('keydown', tab); before?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className={`scrim ${className}`} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="dialog" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        {children}
        <button className="dialog__close" onClick={onClose} aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" /></svg></button>
      </section>
    </div>
  );
}

const K = 3.1, px = (x) => (x * K).toFixed(1);
function TravelMenu() {
  const close = useStore((s) => s.toggleMenu), openPanel = useStore((s) => s.openPanel), here = useStore((s) => s.location), [hot, setHot] = useState(null);
  const { shore, roads } = useMemo(() => ({
    shore: `M${Array.from({ length: 140 }, (_, i) => { const a = (i / 140) * Math.PI * 2, r = coast(a); return `${px(Math.cos(a) * r)} ${px(Math.sin(a) * r)}`; }).join('L')}Z`,
    roads: pathLines.map((l) => `M${l.pts.map((p) => `${px(p[0])} ${px(p[1])}`).join('L')}`).join(''),
  }), []);
  return (
    <Dialog label="Quick travel" className="scrim--travel" onClose={() => close('travel')}>
      <h2>The Devgrounds</h2>
      <div className="travel">
        <svg viewBox="-222 -222 444 444" className="travel__map" aria-hidden="true">
          <path d={shore} className="map-cliff" transform="translate(0 12)" /><path d={shore} className="map-land" /><path d={roads} className="map-road" />
          <circle cx={px(REEL_SPOT.point[0])} cy={px(REEL_SPOT.point[2])} r="4" className="map-reel" />
          {locations.map((l) => <g key={l.id} transform={`translate(${px(l.x)} ${px(l.z)})`} className={`map-pin${hot === l.id ? ' is-hot' : ''}`} onPointerEnter={() => setHot(l.id)} onPointerLeave={() => setHot(null)} onClick={() => travelTo(l.id)}><circle r="20" className="map-hit" /><circle r="9" /><text y="-17">{l.name}</text></g>)}
          <g transform={`translate(${px(player.x)} ${px(player.z)}) rotate(${(180 - (player.yaw * 180) / Math.PI).toFixed(0)})`} className="map-you"><path d="M0-11 7 7 0 3-7 7Z" /></g>
        </svg>
        <ul className="travel__list">
          {locations.map((l) => <li key={l.id}><button aria-current={here === l.id} onPointerEnter={() => setHot(l.id)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(l.id)} onClick={() => travelTo(l.id)}><b>{l.name}</b><span>{l.blurb}</span></button></li>)}
          <li><button className="travel__reel" onClick={() => openPanel({ type: 'reel' })}><b>Gameplay Reel</b><span>Watch it from here</span></button></li>
        </ul>
      </div>
    </Dialog>
  );
}

function PauseMenu() {
  const s = useStore.getState();
  return (
    <Dialog label="Menu" className="scrim--pause" onClose={() => s.toggleMenu('pause')}>
      <h2>Paused</h2>
      <div className="pause">
        <button className="ember" onClick={() => s.toggleMenu('pause')}><span>Keep exploring</span><Arrow /></button>
        <button className="pill" onClick={() => s.toggleMenu('travel')}>Quick travel</button>
        <SoundToggle />
      </div>
      <h3>Jump straight to</h3>
      <div className="pause__nav">{NAV.map(([id, l]) => <button key={id} className="pill" onClick={() => s.openPortfolio(id)}>{l}</button>)}</div>
      {!isTouch() && <p className="pause__keys">Move with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, sprint with <kbd>Shift</kbd>, jump with <kbd>Space</kbd>. Click the world to look with the mouse, scroll to zoom.</p>}
    </Dialog>
  );
}

function Panel() {
  const panel = useStore((s) => s.panel), close = useStore((s) => s.closePanel), open = useStore((s) => s.openPortfolio), openPanel = useStore((s) => s.openPanel);
  const { type, id } = panel;
  const find = (list) => list.find((x) => x.id === id);
  let title, sub, body, wide = false, accent;
  if (type === 'welcome') { title = profile.welcome.title; body = <><p className="lead">{profile.welcome.body}</p><div className="link-row link-row--top"><button className="ember ember--small" onClick={() => open('about')}><span>About me</span><Arrow /></button><button className="pill" onClick={() => openPanel({ type: 'reel' })}>Watch the reel</button><button className="pill" onClick={() => open('projects')}>All projects</button></div></>; }
  if (type === 'about') { title = profile.name; sub = profile.role; body = <><About /><Skills /></>; }
  if (type === 'project') { const p = find(projects); title = p.title; sub = p.kind; accent = p.color; body = <><ProjectBody project={p} /><div className="link-row link-row--top"><button className="pill" onClick={() => openPanel({ type: 'reel' })}>Watch the gameplay reel</button></div></>; }
  if (type === 'achievement') { const a = find(achievements); title = a.title; sub = a.kind; body = <><p className="lead">{a.summary}</p>{a.detail && <p>{a.detail}</p>}<div className="link-row link-row--top"><button className="pill" onClick={() => open('achievements')}>See everything in the hall</button></div></>; }
  if (type === 'experiment') { const e = find(experiments); title = e.title; sub = e.system; body = <p className="lead">{e.text}</p>; }
  if (type === 'contact') { title = profile.contact.title; body = <Contact focus={id} />; }
  if (type === 'reel') { title = 'Gameplay Reel'; sub = 'A glimpse into the worlds, systems, and experiences I’ve been building.'; wide = true; body = <Reel />; }
  return (
    <Dialog key={`${type}-${id}`} label={title} className={wide ? 'scrim--reel' : 'scrim--panel'} onClose={close}>
      <div className="panel" style={accent && { '--accent': accent }}><h2>{title}</h2>{sub && <p className="panel__sub">{sub}</p>}{body}</div>
    </Dialog>
  );
}

export default function WorldUI() {
  const menu = useStore((s) => s.menu), panel = useStore((s) => s.panel), touch = useMemo(isTouch, []), [delay] = useState(() => (fx.intro < 1 ? '1.9s' : '0s'));
  return (
    <div className={`hud${touch ? ' hud--touch' : ''}`} style={{ animationDelay: delay }}>
      <TopBar /><PlaceName /><Prompt />
      {touch ? <TourStrip /> : <Tutorial />}
      {menu === 'travel' && <TravelMenu />}{menu === 'pause' && <PauseMenu />}{panel && <Panel />}
    </div>
  );
}
