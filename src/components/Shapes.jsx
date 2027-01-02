// The organic shapes of the interface: a colour in each corner of a card, and the pair of blobs its picture stands on.
// Drawn once as plain SVG. They follow the pointer by a few pixels (see Dialog in Panel.jsx) and never move by themselves.
import { useId } from 'react';
import { asset } from '../systems/asset.js';
import { Glyph } from './Icons.jsx';

const TL = ['M0 0H176C192 44 172 90 132 108 98 124 84 134 70 166 54 204 36 226 0 232Z', 'M216 0C232 62 204 112 146 120 96 127 84 142 78 186 70 240 40 262 0 272'];
const TR = ['M64 0C46 44 54 92 96 110 138 126 158 138 172 172 186 206 208 226 240 232V0Z', 'M26 0C10 62 40 112 98 120 150 126 166 146 172 190 178 236 206 262 240 272'];
const BR = ['M200 64C158 58 134 78 128 108 122 136 104 146 78 154 52 162 36 178 32 200H200Z', 'M0 200C10 160 40 150 76 144 112 138 122 120 128 88 136 44 164 24 200 18'];
const Corner = ({ at, box, d: [fill, line] }) => <svg className={`corner corner--${at}`} viewBox={box}><path className="corner__fill" d={fill} /><path className="corner__line" d={line} /></svg>;
const Bean = ({ className }) => <svg className={`bean ${className}`} viewBox="0 0 48 44"><path d="M6 20C2 8 12 0 24 3 38 6 48 18 46 32 44 44 32 46 28 36 24 26 10 32 6 20Z" /></svg>;

/** Goes behind the content of a card, clipped to its rounded edge. */
export function Corners({ quiet }) {
  return (
    <div className="corners" aria-hidden="true">
      <Corner at="tl" box="0 0 240 290" d={TL} /><Corner at="tr" box="0 0 240 290" d={TR} /><Corner at="br" box="0 0 200 200" d={BR} />
      {!quiet && <><i className="dot dot--a" /><i className="dot dot--b" /><i className="dot dot--c" /><Bean className="bean--a" /></>}
    </div>
  );
}

const MAIN = 'M262 96C318 40 424 62 436 156 446 232 384 262 356 318 326 380 268 446 176 436 84 426 22 360 44 284 66 214 150 232 186 186 212 152 228 130 262 96Z';
const PALE = 'M92 118C142 62 232 78 262 142 286 196 344 214 398 262 452 312 442 392 376 402 300 414 262 372 196 344 110 306 34 202 92 118Z';
const PAD = 'M26 14C34 8 42 12 50 12H66C74 12 82 8 90 14 102 24 108 48 106 64 104 76 92 78 86 68L80 58H36L30 68C24 78 12 76 10 64 8 48 14 24 26 14Z';
// Everything a picture stands on: grid paper, two blobs, a loose line. `children` is drawn on top, `front` over that.
function Ground({ children, label, tall = 0 }) {
  return (
    <svg className="art" viewBox={`0 ${-tall} 480 ${480 + tall}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g className="art__grid">{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${368 + i * 18} 20V130M356 ${32 + i * 18}H470M${368 + i * 18} 366V476M356 ${378 + i * 18}H470`} />)}</g>
      <path className="art__pale" d={PALE} /><path className="art__main" d={MAIN} />
      {children}
    </svg>
  );
}
const Doodles = () => (
  <g className="art__ink">
    <g transform="translate(34 72) rotate(-12) scale(.78)"><path d={PAD} /><path d="M36 28V42M29 35H43" /><circle cx="78" cy="29" r="2.5" /><circle cx="86" cy="36" r="2.500" /><circle cx="70" cy="36" r="2.500" /><circle cx="78" cy="43" r="2.500" /></g>
    <path d="M376 98 418 128 372 146ZM452 226 468 244 446 250Z" /><path d="M206 176C168 216 92 206 50 250 14 290 24 356 66 388" />
  </g>
);

/** The portrait. It stands in front of the blobs and is cut off along their lower edge, so it rises out of the shape. */
export function Portrait({ name }) {
  const id = useId();
  return (
    <Ground label={`Portrait of ${name}`} tall={36}>
      <clipPath id={id}><path d="M0-60H480V250C420 262 384 262 356 318 326 380 268 446 176 436 84 426 22 360 44 284L0 250Z" /></clipPath>
      <Doodles />
      <g clipPath={`url(#${id})`}><image className="art__photo" href={asset('/images/simant.webp')} x="42" y="-18" width="336" height="479" preserveAspectRatio="xMidYMin slice" /></g>
      <path className="art__bean" d="M372 420C370 408 384 398 400 398 412 398 414 412 404 422 394 432 374 436 372 420Z" />
    </Ground>
  );
}

/** A picture or a player in a rounded frame, standing on the blobs. */
export const Framed = ({ tall, children }) => <div className="framed"><Ground><Doodles /><path className="art__bean" d="M372 452C370 440 384 430 400 430 412 430 414 444 404 454 394 464 374 468 372 452Z" /></Ground><div className={`framed__window${tall ? ' is-tall' : ''}`}>{children}</div></div>;

/** One large sign of the section, for the cards that have no picture of their own. */
export const Emblem = ({ icon }) => <div className="emblem"><Ground><Doodles /></Ground><i><Glyph name={icon} size={24} /></i></div>;
