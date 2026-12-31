// The Gameplay Reel. Nothing is requested from YouTube, Vimeo or the video file until someone presses play.
import { useState } from 'react';
import { asset } from '../systems/asset.js';
import { GAMEPLAY_TRAILER_URL, TRAILER_POSTER } from '../data/config.js';
import { linkById } from '../data/links.js';
import { profile } from '../data/profile.js';
import { ArrowOut } from '../components/Icons.jsx';

export function parseVideo(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return { kind: 'frame', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0&modestbranding=1&playsinline=1` };
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { kind: 'frame', src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1&title=0&byline=0&portrait=0` };
  return /\.(mp4|webm)(\?|$)/i.test(url) ? { kind: 'file', src: asset(url) } : null;
}
const video = parseVideo(GAMEPLAY_TRAILER_URL);

export default function Reel() {
  const [state, setState] = useState('idle'), [ready, setReady] = useState(false); // idle | playing | ended
  return (
    <div className="reel">
      <div className="reel__screen">
        {state === 'playing' && video?.kind === 'frame' && <iframe src={video.src} title="Gameplay reel" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen onLoad={() => setReady(true)} />}
        {state === 'playing' && video?.kind === 'file' && <video onCanPlay={() => setReady(true)} src={video.src} poster={asset(TRAILER_POSTER)} controls autoPlay playsInline onEnded={() => setState('ended')} />}
        {state === 'playing' && !ready && <p className="reel__wait" role="status"><i />Loading the reel</p>}
        {state === 'idle' && (
          <>
            <img src={asset(TRAILER_POSTER)} alt="" loading="lazy" />
            {video
              ? <button className="reel__play" onClick={() => setState('playing')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.200v13.600L19 12Z" fill="currentColor" /></svg><span>Play the reel</span></button>
              : <p className="reel__soon"><b>Premiering soon</b><span>The gameplay trailer will play here once it is ready.</span></p>}
          </>
        )}
        {state === 'ended' && (
          <div className="reel__end">
            <strong>{profile.name}</strong><span>{profile.role}</span>
            <div>{['itch', 'github', 'linkedin'].map((k) => linkById[k].url && <a key={k} href={linkById[k].url} target="_blank" rel="noreferrer">{linkById[k].label} <ArrowOut /></a>)}</div>
            <button className="button button--quiet" onClick={() => setState('playing')}>Watch again</button>
          </div>
        )}
      </div>
    </div>
  );
}
