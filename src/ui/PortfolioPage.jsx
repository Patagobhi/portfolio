import { useEffect } from 'react';
import { profile } from '../data/profile.js';
import { asset } from '../systems/asset.js';
import { useStore } from '../systems/store.js';
import { Mark, Arrow } from '../components/Icons.jsx';
import { About, AchievementList, Contact, ExperimentList, ItchButton, ProjectBody, Skills, projects } from './Content.jsx';
import Reel from './Reel.jsx';
import { linkById } from '../data/links.js';
import '../styles/ui.css';
import '../styles/content.css';
import '../styles/portfolio.css';

const sections = [['projects', 'Projects'], ['reel', 'Gameplay Reel'], ['about', 'About'], ['skills', 'Skills'], ['achievements', 'Achievements'], ['contact', 'Contact']];

export default function PortfolioPage() {
  const leave = useStore((s) => s.leavePortfolio);
  const worldReady = useStore((s) => s.worldReady);

  useEffect(() => {
    const go = () => {
      const id = window.location.hash.slice(1);
      if (id && id !== 'projects' && id !== 'portfolio') document.getElementById(id)?.scrollIntoView();
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);

  return (
    <div className="folio">
      <header className="folio__top">
        <button className="folio__brand" onClick={leave} aria-label="Back to the start screen"><Mark /><span>{profile.siteName}</span></button>
        <nav aria-label="Sections">{sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</nav>
        <button className="folio__enter" onClick={leave}>{worldReady ? 'Back to the world' : 'Play the world'} <Arrow /></button>
      </header>

      <main>
        <section className="folio__hero">
          <h1>{profile.name}</h1>
          <p>{profile.role}. {profile.about}</p>
          <div className="link-row link-row--top"><a className="pill pill--solid" href="#reel">Watch the gameplay reel</a>{linkById.resume.url && <a className="pill" href={linkById.resume.url} target="_blank" rel="noreferrer">Resume</a>}<a className="pill" href="#contact">Get in touch</a></div>
        </section>

        <section id="projects" className="shelf" aria-label="Projects">
          {projects.map((p) => (
            <article key={p.id} id={p.id} style={{ '--c': p.color }}>
              <div className="shelf__art"><img src={asset(`/images/exhibits/${p.id}.webp`)} alt={`The ${p.title} arcade machine from the Project Arcade`} loading="lazy" /></div>
              <div className="shelf__text">
                <h2>{p.title}</h2>
                <p className="shelf__kind">{p.kind}</p>
                <ProjectBody project={p} />
              </div>
            </article>
          ))}
        </section>

        <div className="folio__itch"><ItchButton /></div>

        <section id="reel" className="folio__block folio__reel">
          <p className="folio__over">Beyond the screen</p><h2>Gameplay Reel</h2>
          <p className="folio__note">A glimpse into the worlds, systems, and experiences I’ve been building.</p>
          <Reel />
        </section>

        <section id="about" className="folio__block"><h2>About me</h2><About /></section>
        <section id="skills" className="folio__block"><h2>What I work with</h2><Skills /></section>
        <section id="achievements" className="folio__block"><h2>Achievements and community</h2><AchievementList /></section>
        <section id="lab" className="folio__block"><h2>In the prototype laboratory</h2><p className="folio__note">Four working systems you can play with inside the world.</p><ExperimentList /></section>
        <section id="contact" className="folio__block"><h2>{profile.contact.title}</h2><Contact /></section>
      </main>
      <footer className="folio__foot"><span>{profile.copyright}</span>{linkById.itch.url && <a href={linkById.itch.url} target="_blank" rel="noreferrer">itch.io</a>}<span>{profile.tagline}</span></footer>
    </div>
  );
}
