// What goes inside each information panel. One component per section; nothing here knows about the 3D world.
import { useStore } from '../systems/store.js';
import { run, clock } from '../climb/run.js';
import { HEIGHT, TOTAL_SHARDS } from '../data/climb.js';
import { useState } from 'react';
import { asset } from '../systems/asset.js';
import { profile } from '../data/profile.js';
import { links } from '../data/links.js';
import { ArrowOut, Brand, Next, Prev } from '../components/Icons.jsx';
import { Framed } from '../components/Shapes.jsx';

const external = (url) => (/^https?:/.test(url) ? { target: '_blank', rel: 'noreferrer' } : {});

/** Where to find you, as a row of icons. A link that has no address yet is left out. */
const IconRow = () => <ul className="icon-row">{links.filter((l) => l.url).map((l) => <li key={l.id}><a href={l.url} {...external(l.url)} aria-label={l.label} title={l.label}><Brand name={l.id} /></a></li>)}</ul>;

export function About() {
  const email = links.find((l) => l.id === 'email');
  return (
    <>
      <p className="lead">{profile.bio}</p>
      <p className="where">{email.url && <a href={email.url}>{email.note}</a>}<span>{profile.city}</span></p>
      <IconRow />
    </>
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

/** Pictures in a frame, with an arrow on each side and a dot for each. shots: [[file, what it shows, poster if it is a video], …] */
export function Shots({ shots, noun, tall }) {
  const [i, setI] = useState(0), many = shots.length > 1, step = (d) => setI((i + d + shots.length) % shots.length);
  return (
    <>
      <div className="shots">
        <Framed tall={tall}>{shots[i][2] ? <video key={shots[i][0]} src={asset(shots[i][0])} poster={asset(shots[i][2])} aria-label={shots[i][1]} controls playsInline preload="none" /> : <img src={asset(shots[i][0])} alt={shots[i][1]} />}</Framed>
        {many && <><button className="round shots__step" onClick={() => step(-1)} aria-label={`Previous ${noun.toLowerCase()}`}><Prev /></button><button className="round shots__step shots__step--next" onClick={() => step(1)} aria-label={`Next ${noun.toLowerCase()}`}><Next /></button></>}
      </div>
      {many && <div className="media__dots">{shots.map(([s], n) => <button key={s} aria-label={`${noun} ${n + 1}`} aria-current={n === i} onClick={() => setI(n)} />)}</div>}
    </>
  );
}

/** The pictures of a project: its video, then its screenshots, or a frame that says they are on the way. */
export function Media({ project: { title, video, poster, screenshots } }) {
  if (video && !poster) return <Framed><iframe src={video} title={`${title} gameplay video`} loading="lazy" allowFullScreen /></Framed>;
  if (!video && !screenshots.length) return <Framed><p className="framed__empty">Screenshots coming soon</p></Framed>;
  return <Shots noun="Screenshot" shots={[...(video ? [[video, `${title} gameplay video`, poster]] : []), ...screenshots.map((s, n) => [s, `${title} screenshot ${n + 1}`])]} />;
}

export function AchievementBody({ item: { summary, detail, link } }) {
  return (
    <>
      <p className="lead">{summary}</p>
      {detail && <p>{detail}</p>}
      {link && <div className="row"><a className="button" href={asset(link[0])} target="_blank" rel="noreferrer">{link[1]} <ArrowOut /></a></div>}
    </>
  );
}

export function ProjectBody({ project }) {
  return (
    <>
      <p className="lead">{project.description}</p>
      <dl className="facts">
        <div><dt>My part</dt><dd>{project.contribution || <em>To be added</em>}</dd></div>
        <div><dt>Built with</dt><dd>{project.technologies.length ? project.technologies.join(', ') : <em>To be added</em>}</dd></div>
      </dl>
      <div className="row">{project.status && <span className="button button--empty">{project.status}</span>}{(project.play || !project.status) && <ProjectLink url={project.play} label={project.playLabel ?? 'Play'} />}{project.github && <ProjectLink url={project.github} label="Source code" />}</div>
    </>
  );
}

/** The Contact card. In the world, each object in the Contact building also opens its link directly. */
export function LinkList() {
  return (
    <ul className="links">
      {links.map((l) => <li key={l.id}>{l.url ? <a href={l.url} {...external(l.url)}><i><Brand name={l.id} size={20} /></i><b>{l.label}</b><span>{l.note}</span><ArrowOut /></a> : <div><i><Brand name={l.id} size={20} /></i><b>{l.label}</b><span>Coming soon</span></div>}</li>)}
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
