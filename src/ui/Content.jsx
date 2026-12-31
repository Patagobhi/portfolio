// What goes inside each information panel. One component per section; nothing here knows about the 3D world.
import { useState } from 'react';
import { asset } from '../systems/asset.js';
import { profile } from '../data/profile.js';
import { links } from '../data/links.js';
import { ArrowOut } from '../components/Icons.jsx';

const external = (url) => (/^https?:/.test(url) ? { target: '_blank', rel: 'noreferrer' } : {});

export function About() {
  const { education: e } = profile;
  return (
    <div className="about">
      <p className="quote">{profile.about}</p>
      <p>{profile.more}</p>
      <dl className="facts">
        <div><dt>Studying</dt><dd><b>{e.degree}, {e.years}</b></dd></div>
        <div><dt>At</dt><dd><b>{e.school}</b><br />{e.place}</dd></div>
      </dl>
    </div>
  );
}

/** Every group is visible at once; the workstation you opened is the one lit up. */
export function Skills({ focus }) {
  return (
    <div className="skills">
      {profile.skills.map((g) => (
        <section key={g.id} className={!focus || focus === g.id ? 'is-lit' : ''}>
          <h3>{g.title}</h3>
          <ul>{g.items.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}

function ProjectLink({ url, label }) {
  return url ? <a className="button" href={url} {...external(url)}>{label} <ArrowOut /></a> : <span className="button button--empty">{label}: link coming soon</span>;
}

function Media({ project }) {
  const [i, setI] = useState(0), shots = project.screenshots.map(asset);
  if (project.video) return <div className="media">{/\.(mp4|webm)$/.test(project.video) ? <video src={asset(project.video)} controls preload="none" /> : <iframe src={project.video} title={`${project.title} gameplay video`} loading="lazy" allowFullScreen />}</div>;
  if (!shots.length) return <div className="media media--empty"><strong>{project.title}</strong><span>Screenshots coming soon</span></div>;
  return (
    <figure className="media">
      <img src={shots[i]} alt={`${project.title} screenshot ${i + 1}`} />
      {shots.length > 1 && <div className="media__dots">{shots.map((s, n) => <button key={s} aria-label={`Screenshot ${n + 1}`} aria-current={n === i} onClick={() => setI(n)} />)}</div>}
    </figure>
  );
}

export function ProjectBody({ project }) {
  return (
    <div className="split">
      <Media project={project} />
      <div>
        <p className="lead">{project.description}</p>
        <dl className="facts">
          <div><dt>My part</dt><dd>{project.contribution || <em>To be added</em>}</dd></div>
          <div><dt>Built with</dt><dd>{project.technologies.length ? project.technologies.join(', ') : <em>To be added</em>}</dd></div>
        </dl>
        <div className="row"><ProjectLink url={project.play} label={project.playLabel ?? 'Play'} />{project.github && <ProjectLink url={project.github} label="Source code" />}</div>
      </div>
    </div>
  );
}

/** Only used by the no-3D fallback. In the world, each object in the Contact building opens its link directly. */
export function LinkList() {
  return (
    <ul className="links">
      {links.map((l) => <li key={l.id}>{l.url ? <a href={l.url} {...external(l.url)}><b>{l.label}</b><span>{l.note}</span><ArrowOut /></a> : <div><b>{l.label}</b><span>Coming soon</span></div>}</li>)}
    </ul>
  );
}
