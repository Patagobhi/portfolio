import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { profile } from '../data/profile.js';
import { useStore } from '../systems/store.js';
import { calm as isCalm } from '../systems/settings.js';
import { watchGraphics } from '../systems/graphics.js';
import SkyPortal from './SkyPortal.jsx';
import SoundToggle from './SoundToggle.jsx';
import { Arrow } from './Icons.jsx';
import { Corners } from './Shapes.jsx';
import '../styles/entry.css';

const EntryScene = lazy(() => import('../scenes/EntryScene.jsx'));
/** If the 3D objects cannot load, the name, the sky and the buttons still work. */
class Quiet extends Component { state = { off: false }; static getDerivedStateFromError() { return { off: true }; } render() { return this.state.off ? null : this.props.children; } }

export default function EntryScreen({ onRevealed, leaving }) {
  const root = useRef(), phase = useStore((s) => s.phase), enter = useStore((s) => s.enter), skip = useStore((s) => s.skipToProjects), [painted, setPainted] = useState(false), [open, setOpen] = useState(false), [build, setBuild] = useState(0);
  // One plain object drives both canvases: smoothed pointer, arrival (in), the name (ink), departure (fly) and the opening world (reveal).
  const control = useMemo(() => ({ mx: 0, my: 0, sx: 0, sy: 0, in: 0, band: [0.2, 0.84], ink: 0, fly: 0, reveal: 0, hover: 0, label: null }), []);
  const calm = useMemo(isCalm, []);
  const onReady = useCallback(() => gsap.to(control, { in: 1, duration: calm ? 0 : 2.2, ease: 'power2.out' }), [control, calm]);
  const onPainted = useCallback(() => { setPainted(true); gsap.to(control, { ink: 1, duration: calm ? 0 : 2, ease: 'power1.inOut', delay: calm ? 0 : 0.15 }); }, [control, calm]);

  useEffect(() => watchGraphics(root.current, { back: () => setBuild((n) => n + 1) }), []);
  useEffect(() => {
    if (calm) return;
    const ctx = gsap.context(() => gsap.from('.entry__fade', { autoAlpha: 0, y: 16, duration: 1.1, ease: 'power3.out', stagger: 0.09, delay: 0.7 }), root);
    return () => ctx.revert();
  }, [calm]);

  // Departure: the opening swells, the controller turns and comes at you, and the world takes the whole screen.
  useEffect(() => {
    if (phase !== 'entering') return;
    const tl = gsap.timeline();
    gsap.killTweensOf('.entry__fade'); gsap.killTweensOf(control);
    tl.to('.entry__fade', { autoAlpha: 0, y: 18, duration: 0.45, ease: 'power2.in', stagger: 0.03 }, 0).to(control, { ink: 0, duration: calm ? 0.2 : 1.1, ease: 'power1.in' }, 0).set(control, { in: 1 }, 0)
      .to(control, { fly: 1, duration: calm ? 0.2 : 1.75, ease: 'power1.in' }, 0.1).to(control, { reveal: 1, duration: calm ? 0.4 : 1.9, ease: 'power2.inOut' }, calm ? 0.1 : 0.45)
      .to('.entry__copy', { autoAlpha: 0, duration: 0.3, ease: 'none' }, 0.1).set('.entry__stage', { autoAlpha: 0 }, calm ? 0.25 : 1.87) // solid until it has flown past the camera: a see-through controller would ghost over the world
      .call(() => { setOpen(true); onRevealed(); }, null, calm ? 0.6 : 2.4); // from here only the still of the world is left on this screen
    return () => tl.kill();
  }, [phase, control, onRevealed, calm]);

  return (
    <main className={`entry${painted ? ' is-painted' : ''}${phase === 'entering' || leaving ? ' is-going' : ''}${leaving ? ' is-leaving' : ''}`} ref={root} onPointerMove={(e) => { if (calm || e.pointerType === 'touch') return; root.current.style.setProperty('--px', ((e.clientX / innerWidth) * 2 - 1).toFixed(2)); root.current.style.setProperty('--py', ((e.clientY / innerHeight) * 2 - 1).toFixed(2)); }}>
      <SkyPortal key={build} control={control} onPainted={onPainted} />
      {!open && <>
      <Corners quiet />
      <h1 className="entry__name"><span>{profile.first}</span> <span>{profile.last}</span></h1>
      <Quiet><Suspense fallback={null}><EntryScene key={build} control={control} onReady={onReady} /></Suspense></Quiet>
      <div className="entry__label" ref={(el) => { control.label = el; }} aria-hidden="true" />
      <header className="entry__top"><strong className="entry__fade">{profile.siteName}</strong><span className="entry__fade"><SoundToggle /></span></header>
      <section className="entry__copy">
        <p className="entry__fade entry__role">{profile.role}</p>
        <p className="entry__fade entry__tag">{profile.tagline}</p>
        <div className="entry__fade entry__actions"><button className="button button--big" onClick={enter}><span>Enter my world</span><Arrow /></button><button className="text-button" onClick={skip}>Skip to projects</button></div>
      </section>
      </>}
    </main>
  );
}
