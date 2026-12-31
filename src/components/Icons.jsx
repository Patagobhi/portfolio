import { glyphs } from './glyphs.js';

export const Glyph = ({ name, size = 20 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={glyphs[name]} /></svg>;
const Stroke = ({ d, w = 16, h = w, box = `0 0 ${w} ${h}`, sw = 1.8 }) => <svg viewBox={box} width={w} height={h} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const Arrow = () => <Stroke w={24} h={12} d="M1 6h21M17 1l5 5-5 5" />;
export const ArrowOut = () => <Stroke w={12} d="M1.500 10.500 10.500 1.500M3.500 1.500h7v7" sw={1.7} />;
export const Close = () => <Stroke w={16} d="m3 3 10 10M13 3 3 13" />;
export const Prev = () => <Stroke w={16} d="M10 3 5 8l5 5" />;
export const Next = () => <Stroke w={16} d="m6 3 5 5-5 5" />;
export const MenuLines = () => <Stroke w={18} d="M3 5.500h12M3 12.500h12" />;
export const SoundBars = ({ on }) => (
  <span className={`bars${on ? ' bars--on' : ''}`} aria-hidden="true">{[7, 13, 16, 9, 12].map((h, i) => <i key={i} style={{ height: h, animationDelay: `${i * -0.17}s` }} />)}</span>
);
