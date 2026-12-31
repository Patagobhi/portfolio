// What goes inside each information panel. One component per section; nothing here knows about the 3D world.
import { useStore } from '../systems/store.js';
import { run, clock } from '../climb/run.js';
import { HEIGHT, TOTAL_SHARDS } from '../data/climb.js';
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

/** Before a climb: what it is. After one: how it went. */
export function ClimbBody() {
  const { last, best } = run, close = useStore((s) => s.closePanel);
  const row = (k, v, note) => <div key={k}><dt>{k}</dt><dd>{v}{note && <em>{note}</em>}</dd></div>;
  return (
    <>
      {last ? <dl className="score">{row('Your time', clock(last.t), last.record ? 'New best' : `Best ${clock(best.t)}`)}{row('Sky crystals', `${last.shards} of ${TOTAL_SHARDS}`)}{row('Falls', last.falls)}</dl> : <p className="lead">A route round the old signal mast, {HEIGHT} metres to the top. It is optional, and you can ride the wind down from any checkpoint.</p>}
      {last && <p>The crystal that follows you now is yours to keep. Press <kbd>E</kbd> up here to ride the wind back down to the island.</p>}
      {!last && best.t && <dl className="score">{row('Best time', clock(best.t))}{row('Sky crystals', `${best.shards} of ${TOTAL_SHARDS}`)}</dl>}
      <h3>What you are testing</h3>
      <ul className="tests"><li><b>Jump</b>A short grace period after leaving an edge, a buffer before landing, and a softer top to the arc.</li><li><b>Ledges</b>Jump at an edge you cannot quite reach and he pulls himself up. His hands are placed on the real edge.</li><li><b>Moving floors</b>Lifts, sliding decks and turning gears carry you, and pass their speed on when you jump.</li><li><b>Falling</b>Three checkpoints. A fall costs seconds, not the climb.</li></ul>
      {!last && <button className="button" onClick={close}>Start climbing</button>}
    </>
  );
}
