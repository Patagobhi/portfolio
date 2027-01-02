// The in-game information screen. Each object in the world opens exactly one of these.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../systems/store.js';
import { calm } from '../systems/settings.js';
import { profile } from '../data/profile.js';
import { projects } from '../data/projects.js';
import { achievements } from '../data/achievements.js';
import { byId, REEL_SPOT } from '../data/locations.js';
import { Close, Next, Prev } from '../components/Icons.jsx';
import { Corners, Emblem } from '../components/Shapes.jsx';
import { About, AchievementBody, ClimbBody, LinkList, Media, ProjectBody, Shots, Skills } from './Content.jsx';
import { Portrait } from '../components/Shapes.jsx';
import { run } from '../climb/run.js';
import Reel from './Reel.jsx';
import '../styles/ui.css';
import '../styles/content.css';

/** Shared dialog behaviour: focus in, keep Tab inside, focus back out, play the closing animation before unmounting. */
export function Dialog({ label, className = '', style, onClose, children, footer, quiet }) {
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
  // the shapes lean a few pixels toward the pointer; CSS reads these two numbers
  const lean = (e) => { if (e.pointerType === 'touch' || calm()) return; const el = ref.current, r = el.getBoundingClientRect(); el.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2)); el.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(2)); };
  return (
    <div className={`scrim${leaving ? ' is-leaving' : ''}`} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <section className={`dialog ${className}`} style={style} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref} onPointerMove={lean}>
        <Corners quiet={quiet} />
        <button className="dialog__close" onClick={close} aria-label="Close"><Close /></button>
        {children}
        {footer?.(close)}
      </section>
    </div>
  );
}

/** Titles come in two colours: the opening in ink, the rest in the accent. */
const TwoTone = ({ text, all }) => { const w = text.split(' '), k = all ? 0 : Math.ceil(w.length / 2); return <>{w.slice(0, k).join(' ')} <em>{w.slice(k).join(' ')}</em></>; };
const series = { project: projects, achievement: achievements };
const place = { about: 'plaza', skills: 'studio', project: 'arcade', achievement: 'hall', climb: 'lab', contact: 'tower' };

export default function Panel({ backLabel = 'Back to the world' }) {
  const panel = useStore((s) => s.panel), close = useStore((s) => s.closePanel), open = useStore((s) => s.openPanel);
  const { type, id } = panel, list = series[type], i = list ? list.findIndex((x) => x.id === id) : -1, item = list?.[i], from = byId[place[type]];
  const head = { icon: from?.icon ?? 'reel', color: item?.color ?? from?.color ?? REEL_SPOT.color };
  let title, sub, body, art = <Emblem icon={head.icon} />, hello = false;
  if (type === 'about') { title = profile.name; sub = profile.role; body = <About />; art = <Portrait name={profile.name} />; hello = true; }
  if (type === 'skills') { title = 'What I work with'; body = <Skills focus={id} />; art = null; }
  if (type === 'project') { title = item.title; sub = item.kind; body = <ProjectBody project={item} />; art = <Media project={item} />; }
  if (type === 'achievement') { title = item.title; sub = item.kind; body = <AchievementBody item={item} />; if (item.photos) art = <Shots noun="Photo" shots={item.photos} tall={item.tall} />; }
  if (type === 'climb') { title = run.last ? 'You made it to the top' : 'Sky Climb'; body = <ClimbBody />; }
  if (type === 'contact') { title = 'Say hello'; body = <LinkList />; }
  if (type === 'reel') { title = 'Gameplay Reel'; body = <Reel />; art = null; }
  const go = (d) => open({ type, id: list[(i + d + list.length) % list.length].id });
  return (
    <Dialog label={title} className={`panel panel--${type}`} style={{ '--accent': head.color }} onClose={close} footer={(leave) => (
      <footer className="panel__foot">
        <button className="text-button" onClick={leave}>{backLabel} <kbd>Esc</kbd></button>
        {list && <div className="panel__pager"><button className="round" onClick={() => go(-1)} aria-label="Previous"><Prev /></button><span>{i + 1} of {list.length}</span><button className="round" onClick={() => go(1)} aria-label="Next"><Next /></button></div>}
      </footer>
    )}>
      <div className="panel__body" key={id ?? type}>{art && <div className="panel__art">{art}</div>}<div className="panel__text"><h2>{hello && <>Hello, I’m<br /></>}<TwoTone text={title} all={hello} /></h2>{sub && <p className="panel__sub">{sub}</p>}{body}</div></div>
    </Dialog>
  );
}

const Picture = ({ type, art, children }) => <div className="scrim"><section className={`dialog panel panel--${type}`}><Corners /><div className="panel__body"><div className="panel__art">{art}</div><div className="panel__text">{children}</div></div></section></div>;
const sample = { ...(projects.find((p) => p.screenshots.length) ?? projects[0]), video: '' }; // never a video: nobody has asked for it yet
/** The two kinds of page as pictures, one with a screenshot and one with the portrait, for the rehearsal behind the loading screen. */
export const PagePictures = () => <><Picture type="project" art={<Media project={sample} />}><h2><TwoTone text={sample.title} /></h2><ProjectBody project={sample} /></Picture><Picture type="about" art={<Portrait name={profile.name} />}><h2><TwoTone text={profile.name} all /></h2><About /></Picture></>;
