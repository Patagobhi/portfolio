// Portfolio content, rendered identically in the world panels and on the plain portfolio page.
import { useState } from 'react';
import { asset } from '../systems/asset.js';
import { profile } from '../data/profile.js';
import { projects } from '../data/projects.js';
import { achievements } from '../data/achievements.js';
import { links, linkById } from '../data/links.js';
import { experiments } from '../data/experiments.js';
import { ArrowOut } from '../components/Icons.jsx';

const external = (url) => (/^https?:/.test(url) ? { target: '_blank', rel: 'noreferrer' } : {});

export function About() {
  const { education: e } = profile;
  return (
    <div className="about">
      <p className="lead">{profile.about}</p>
      <div className="about__cols">
        <section>
          <h3>Education</h3>
          <p className="strong">{e.school}</p>
          <p>{e.place}</p>
          <p>{e.degree}, {e.years}</p>
        </section>
      </div>
    </div>
  );
}

export function Skills() {
  return <section className="skillset"><h3>Technical skills</h3><ul className="skills">{profile.skills.map((s) => <li key={s}>{s}</li>)}</ul></section>;
}

/** The one link that matters most. Becomes a live button the moment ITCH_IO_URL is set in data/config.js. */
export function ItchButton() {
  const { url } = linkById.itch;
  return url
    ? <a className="ember itch" href={url} target="_blank" rel="noreferrer"><span>Explore my games on itch.io</span><ArrowOut /></a>
    : <span className="ember itch itch--soon" role="link" aria-disabled="true"><span>Explore my games on itch.io</span><small>Link coming soon</small></span>;
}

export function Contact({ focus }) {
  return (
    <div className="contact">
      <p className="lead">{profile.contact.body}</p>
      <div className="link-row link-row--top"><ItchButton />{linkById.email.url && <a className="link-pill" href={linkById.email.url}>Email me</a>}</div>
      <LinkList focus={focus} />
    </div>
  );
}

function ProjectLink({ url, label }) {
  return url
    ? <a className="link-pill" href={url} {...external(url)}>{label} <ArrowOut /></a>
    : <span className="link-pill link-pill--empty">{label}: link coming soon</span>;
}

function Media({ project }) {
  const [i, setI] = useState(0);
  const shots = project.screenshots.map(asset);
  return (
    <div className="media">
      {project.video && (/\.(mp4|webm)$/.test(project.video)
        ? <video src={project.video} controls preload="none" />
        : <iframe src={project.video} title={`${project.title} gameplay video`} loading="lazy" allowFullScreen />)}
      {shots.length > 0 && (
        <figure>
          <img src={shots[i]} alt={`${project.title} screenshot ${i + 1}`} loading="lazy" />
          {shots.length > 1 && <div className="media__dots">{shots.map((s, n) => <button key={s} aria-label={`Screenshot ${n + 1}`} aria-current={n === i} onClick={() => setI(n)} />)}</div>}
        </figure>
      )}
      {!project.video && !shots.length && <p className="media__empty" style={{ '--c': project.color }}>Screenshots and gameplay video coming soon</p>}
    </div>
  );
}

export function ProjectBody({ project }) {
  return (
    <div className="project-body">
      <p className="lead">{project.description}</p>
      <Media project={project} />
      <dl>
        <div><dt>My contribution</dt><dd>{project.contribution || <em>To be added</em>}</dd></div>
        <div><dt>Built with</dt><dd>{project.technologies.length ? project.technologies.join(', ') : <em>To be added</em>}</dd></div>
      </dl>
      <div className="link-row">
        <ProjectLink url={project.play} label={project.playLabel ?? 'Play'} />
        {project.github && <ProjectLink url={project.github} label="Source code" />}
      </div>
    </div>
  );
}

export function AchievementList() {
  return (
    <ul className="feats">
      {achievements.map((a) => (
        <li key={a.id}><p className="feats__sys">{a.kind}</p><h3>{a.title}</h3><p>{a.summary}</p>{a.detail && <p>{a.detail}</p>}</li>
      ))}
    </ul>
  );
}

export function LinkList({ focus }) {
  return (
    <ul className="links">
      {links.map((l) => (
        <li key={l.id} className={focus === l.id ? 'is-focus' : ''}>
          {l.url
            ? <a href={l.url} {...external(l.url)}><b>{l.label}</b><span>{l.note}</span><ArrowOut /></a>
            : <div className="links__empty"><b>{l.label}</b><span>Link coming soon</span></div>}
        </li>
      ))}
    </ul>
  );
}

export function ExperimentList() {
  return (
    <ul className="feats feats--lab">
      {experiments.map((x) => <li key={x.id}><h3>{x.title}</h3><p className="feats__sys">{x.system}</p><p>{x.text}</p></li>)}
    </ul>
  );
}

export { projects };
