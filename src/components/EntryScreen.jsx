import { useCallback, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { profile } from '../data/profile.js';
import { ENTRY } from '../data/entry.js';
import { asset } from '../systems/asset.js';
import { useStore } from '../systems/store.js';
import SpotlightVeil from './SpotlightVeil.jsx';
import SoundToggle from './SoundToggle.jsx';
import { Mark, Arrow, ArrowOut } from './Icons.jsx';
import '../styles/entry.css';

const [left, right] = [profile.siteName.split('.')[0], `.${profile.siteName.split('.')[1]}`];

export default function EntryScreen({ onRevealed, leaving }) {
  const root = useRef();
  const world = useRef();
  const figure = useRef();
  const title = useRef();
  const phase = useStore((s) => s.phase);
  const enter = useStore((s) => s.enter);
  const openPortfolio = useStore((s) => s.openPortfolio);
  const control = useMemo(() => ({ reveal: 0, parallax: 1 }), []);

  // Arrival
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.title span i', { yPercent: 105, duration: 1.5, ease: 'expo.out', stagger: 0.045, delay: 0.15 });
      gsap.from('.entry__fade', { autoAlpha: 0, y: 14, duration: 1.1, ease: 'power3.out', stagger: 0.09, delay: 0.7 });
    }, root);
    return () => ctx.revert();
  }, []);

  // Departure: light floods out, type clears, then the live world takes over.
  useEffect(() => {
    if (phase !== 'entering') return;
    const tl = gsap.timeline();
    tl.to('.entry__fade', { autoAlpha: 0, y: 18, duration: 0.5, ease: 'power2.in', stagger: 0.03 }, 0)
      .to('.title span i', { yPercent: -110, duration: 0.95, ease: 'power3.in', stagger: 0.03 }, 0.1)
      .to(control, { reveal: 1, duration: 1.9, ease: 'power2.inOut' }, 0.1)
      .to(control, { parallax: 0, duration: 1.4, ease: 'power2.inOut' }, 0.1)
      .call(onRevealed, null, 1.9);
    return () => tl.kill();
  }, [phase, control, onRevealed]);

  const onFrame = useCallback((x, y, t) => {
    const k = control.parallax;
    const bob = Math.sin(t * 0.9) * 3 * k + 6 * k;
    if (!world.current) return;
    world.current.style.transform = `translate3d(${-x * 16 * k}px, ${-y * 10 * k}px, 0) scale(${1 + 0.03 * k})`;
    const w = world.current.style.transform;
    const f = `translate3d(${-x * 34 * k}px, ${-y * 18 * k + bob}px, 0)`;
    figure.current.style.transform = f;
    title.current.style.transform = w;
    title.current.firstChild.firstChild.style.transform = `translate3d(${x * 26 * k}px, ${y * 14 * k}px, 0)`;
  }, [control]);

  return (
    <main className={`entry${ENTRY.art ? ' entry--art' : ''}${leaving ? ' entry--leaving' : ''}`} ref={root} style={{ '--focal': `${ENTRY.focalX * 100}%` }}>
      <div className="plate plate--world" ref={world}>{ENTRY.art && <img src={asset('/images/entry/world.webp')} alt="" fetchPriority="high" />}</div>
      <div className="plate" ref={figure}>{ENTRY.art && <img src={asset('/images/entry/figure.webp')} alt="" fetchPriority="high" />}</div>

      <SpotlightVeil control={control} focalX={ENTRY.focalX} onFrame={onFrame} />

      <div className="title-sky" ref={title}><div className="title-mask">
        <h1 className="title" aria-label={profile.siteName}>
          <span aria-hidden="true">{[...left].map((c, i) => <i key={i}>{c}</i>)}</span>
          <span aria-hidden="true">{[...right].map((c, i) => <i key={i}>{c}</i>)}</span>
        </h1>
      </div></div>

      <header className="corner corner--top">
        <span className="entry__fade entry__mark"><Mark /><b>{profile.siteName}</b></span>
        <nav className="entry__fade corner__group" aria-label="Main">
          {[['about', 'About'], ['projects', 'Projects'], ['reel', 'Trailer'], ['contact', 'Contact']].map(([id, label]) => <button key={id} className="corner-link corner-link--nav" onClick={() => openPortfolio(id)}>{label}</button>)}
          <span className="corner__rule" />
          <SoundToggle />
        </nav>
      </header>

      <section className="entry__copy">
        <p className="entry__fade entry__name">{profile.name}</p>
        <p className="entry__fade entry__role">{profile.role}</p>
        <p className="entry__fade entry__tag">{profile.tagline}</p>
        <div className="entry__fade"><button className="ember" onClick={enter}><span>Enter my world</span><Arrow /></button></div>
        <button className="entry__fade corner-link entry__skip" onClick={() => openPortfolio('projects')}>Skip to projects <ArrowOut /></button>
      </section>

      <footer className="corner corner--bottom">
        <span className="entry__fade entry__copyright">{profile.copyright}</span>
        <span className="entry__fade entry__hint">Move your light around. This world is playable.</span>
      </footer>
    </main>
  );
}
