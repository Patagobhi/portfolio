// The in-game information screen. Each object in the world opens exactly one of these.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../systems/store.js';
import { calm } from '../systems/settings.js';
import { profile } from '../data/profile.js';
import { projects } from '../data/projects.js';
import { achievements } from '../data/achievements.js';
import { experiments } from '../data/experiments.js';
import { byId, REEL_SPOT } from '../data/locations.js';
import { Close, Glyph, Next, Prev } from '../components/Icons.jsx';
import { About, LinkList, ProjectBody, Skills } from './Content.jsx';
import Reel from './Reel.jsx';
import '../styles/ui.css';
import '../styles/content.css';

/** Shared dialog behaviour: focus in, keep Tab inside, focus back out, play the closing animation before unmounting. */
export function Dialog({ label, className = '', style, onClose, children, footer }) {
  const ref = useRef(), [leaving, setLeaving] = useState(false), done = useRef(false);
  const close = () => { if (done.current) return; done.current = true; setLeaving(true); setTimeout(onClose, calm() ? 0 : 200); };
  const latest = useRef(close); latest.current = close;
  useEffect(() => {
    const before = document.activeElement, el = ref.current; el.focus({ preventScroll: true });
    const key = (e) => {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); latest.current(); return; }
      if (e.key !== 'Tab') return; const f = [...el.querySelectorAll('button, a[href], input, iframe, video, [tabindex="0"]')].filter((n) => !n.disabled); if (!f.length) return;
      const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === el)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    window.addEventListener('keydown', key, true); return () => { window.removeEventListener('keydown', key, true); before?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className={`scrim${leaving ? ' is-leaving' : ''}`} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <section className={`dialog ${className}`} style={style} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        <button className="dialog__close" onClick={close} aria-label="Close"><Close /></button>
        {children}
        {footer?.(close)}
      </section>
    </div>
  );
}

const series = { project: projects, achievement: achievements, experiment: experiments };
const place = { about: 'plaza', skills: 'studio', project: 'arcade', achievement: 'hall', experiment: 'lab', contact: 'tower' };

export default function Panel({ backLabel = 'Back to the world' }) {
  const panel = useStore((s) => s.panel), close = useStore((s) => s.closePanel), open = useStore((s) => s.openPanel);
  const { type, id } = panel, list = series[type], i = list ? list.findIndex((x) => x.id === id) : -1, item = list?.[i], from = byId[place[type]];
  const head = { section: from?.place ?? REEL_SPOT.name, icon: from?.icon ?? 'reel', color: item?.color ?? from?.color ?? REEL_SPOT.color };
  let title, sub, body;
  if (type === 'about') { title = profile.name; sub = profile.role; body = <About />; }
  if (type === 'skills') { title = profile.skills.find((g) => g.id === id)?.title ?? 'What I work with'; body = <Skills focus={id} />; }
  if (type === 'project') { title = item.title; sub = item.kind; body = <ProjectBody project={item} />; }
  if (type === 'achievement') { title = item.title; sub = item.kind; body = <><p className="quote">{item.summary}</p>{item.detail && <p>{item.detail}</p>}</>; }
  if (type === 'experiment') { title = item.title; sub = `Demonstrates: ${item.system.toLowerCase().replace('ai', 'AI')}`; body = <p className="lead">{item.text}</p>; }
  if (type === 'contact') { title = 'Say hello'; body = <LinkList />; }
  if (type === 'reel') { title = 'Gameplay Reel'; body = <Reel />; }
  const go = (d) => open({ type, id: list[(i + d + list.length) % list.length].id });
  return (
    <Dialog label={title} className={`panel panel--${type}`} style={{ '--accent': head.color }} onClose={close} footer={(leave) => (
      <footer className="panel__foot">
        <button className="text-button" onClick={leave}>{backLabel} <kbd>Esc</kbd></button>
        {list && <div className="panel__pager"><button className="round" onClick={() => go(-1)} aria-label="Previous"><Prev /></button><span>{i + 1} of {list.length}</span><button className="round" onClick={() => go(1)} aria-label="Next"><Next /></button></div>}
      </footer>
    )}>
      <p className="panel__section"><i><Glyph name={head.icon} size={16} /></i>{head.section}</p>
      <div className="panel__body" key={id ?? type}><h2>{title}</h2>{sub && <p className="panel__sub">{sub}</p>}{body}</div>
    </Dialog>
  );
}
