import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { profile } from '../data/profile.js';
import { useStore } from '../systems/store.js';
import SkyPortal from './SkyPortal.jsx';
import SoundToggle from './SoundToggle.jsx';
import { Arrow } from './Icons.jsx';
import '../styles/entry.css';

const EntryScene = lazy(() => import('../scenes/EntryScene.jsx'));
/** If the 3D objects cannot load, the name, the sky and the button still work. */
class Quiet extends Component { state = { off: false }; static getDerivedStateFromError() { return { off: true }; } render() { return this.state.off ? null : this.props.children; } }

export default function EntryScreen({ onRevealed, leaving }) {
  const root = useRef(), phase = useStore((s) => s.phase), enter = useStore((s) => s.enter);
  // One plain object drives both canvases: smoothed pointer, arrival (in), departure (fly) and the opening portal (reveal).
  const control = useMemo(() => ({ mx: 0, my: 0, sx: 0, sy: 0, in: 0, fly: 0, reveal: 0 }), []);
  const calm = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const onReady = useCallback(() => gsap.to(control, { in: 1, duration: calm ? 0 : 2.2, ease: 'power2.out' }), [control, calm]);

  useEffect(() => {
    if (calm) return;
    const ctx = gsap.context(() => {
      gsap.from('.entry__name i', { yPercent: 112, duration: 1.5, ease: 'expo.out', stagger: 0.05, delay: 0.15 });
      gsap.from('.entry__fade', { autoAlpha: 0, y: 16, duration: 1.1, ease: 'power3.out', stagger: 0.1, delay: 0.75 });
    }, root);
    return () => ctx.revert();
  }, [calm]);

  // Departure: he picks up the controller, so to speak. It turns, comes at you, and the portal behind it swallows the sky.
  useEffect(() => {
    if (phase !== 'entering') return;
    const tl = gsap.timeline();
    gsap.killTweensOf('.entry__fade');
    tl.to('.entry__fade', { autoAlpha: 0, y: 18, duration: 0.45, ease: 'power2.in', stagger: 0.03 }, 0)
      .to('.entry__name span:first-child', { xPercent: -60, autoAlpha: 0, duration: 1, ease: 'power3.in' }, 0.1).to('.entry__name span:last-child', { xPercent: 60, autoAlpha: 0, duration: 1, ease: 'power3.in' }, 0.1)
      .to(control, { fly: 1, duration: calm ? 0.2 : 1.75, ease: 'power1.in' }, 0.1).to(control, { reveal: 1, duration: calm ? 0.4 : 1.7, ease: 'power2.inOut' }, calm ? 0.1 : 0.65)
      .to('.entry__stage', { autoAlpha: 0, duration: 0.3 }, calm ? 0.1 : 1.6).call(onRevealed, null, calm ? 0.6 : 2.4);
    return () => tl.kill();
  }, [phase, control, onRevealed, calm]);

  return (
    <main className={`entry${leaving ? ' is-leaving' : ''}`} ref={root}>
      <SkyPortal control={control} />
      <h1 className="entry__name" aria-label={profile.name}>{[profile.first, profile.last].map((w) => <span key={w} aria-hidden="true">{[...w].map((c, i) => <i key={i}>{c}</i>)}</span>)}</h1>
      <Quiet><Suspense fallback={null}><EntryScene control={control} onReady={onReady} /></Suspense></Quiet>
      <header className="entry__top"><strong className="entry__fade">{profile.siteName}</strong><span className="entry__fade"><SoundToggle /></span></header>
      <section className="entry__copy">
        <p className="entry__fade entry__role">{profile.role}</p>
        <p className="entry__fade entry__tag">{profile.tagline}</p>
        <div className="entry__fade"><button className="button button--big" onClick={enter}><span>ENTER MY WORLD</span><Arrow /></button></div>
      </section>
    </main>
  );
}
