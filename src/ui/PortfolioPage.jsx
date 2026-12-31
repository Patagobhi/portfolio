import { useEffect } from 'react';
import { profile } from '../data/profile.js';
import { useStore } from '../systems/store.js';
import { Mark, Arrow } from '../components/Icons.jsx';
import { About, AchievementList, ExperimentList, LinkList, ProjectBody, projects } from './Content.jsx';
import '../styles/content.css';
import '../styles/portfolio.css';

const sections = [['projects', 'Projects'], ['about', 'About'], ['achievements', 'Achievements'], ['contact', 'Contact']];

export default function PortfolioPage() {
  const leave = useStore((s) => s.leavePortfolio);
  const worldReady = useStore((s) => s.worldReady);

  useEffect(() => {
    const go = () => {
      const id = window.location.hash.slice(1);
      if (id && id !== 'projects') document.getElementById(id)?.scrollIntoView();
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);

  return (
    <div className="folio">
      <header className="folio__top">
        <button className="folio__brand" onClick={leave} aria-label="Back to the start screen"><Mark /></button>
        <nav aria-label="Sections">{sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</nav>
        <button className="folio__enter" onClick={leave}>{worldReady ? 'Back to the world' : 'Play the world'} <Arrow /></button>
      </header>

      <main>
        <section className="folio__hero">
          <h1>{profile.name}</h1>
          <p>{profile.role}. {profile.about}</p>
        </section>

        <section id="projects" className="shelf" aria-label="Projects">
          {projects.map((p) => (
            <article key={p.id} id={p.id} style={{ '--c': p.color }}>
              <div className="shelf__art"><img src={`/images/exhibits/${p.id}.webp`} alt={`The ${p.title} arcade machine from the Project Arcade`} loading="lazy" /></div>
              <div className="shelf__text">
                <h2>{p.title}</h2>
                <p className="shelf__kind">{p.kind}</p>
                <ProjectBody project={p} />
              </div>
            </article>
          ))}
        </section>

        <section id="about" className="folio__block"><h2>About me</h2><About /></section>
        <section id="achievements" className="folio__block"><h2>Achievements and community</h2><AchievementList /></section>
        <section id="lab" className="folio__block"><h2>In the prototype laboratory</h2><p className="folio__note">Four working systems you can play with inside the world.</p><ExperimentList /></section>
        <section id="contact" className="folio__block"><h2>Contact</h2><LinkList /></section>
      </main>
      <footer className="folio__foot"><span>{profile.copyright}</span><span>{profile.tagline}</span></footer>
    </div>
  );
}
