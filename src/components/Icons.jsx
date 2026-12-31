import { glyphs } from './glyphs.js';
import { brands } from './brands.js';

export const Glyph = ({ name, size = 20 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={glyphs[name]} /></svg>;
export const Brand = ({ name, size = 24 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={brands[name]} /></svg>;
const Stroke = ({ d, w = 16, h = w, box = `0 0 ${w} ${h}`, sw = 1.8 }) => <svg viewBox={box} width={w} height={h} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const Arrow = () => <Stroke w={24} h={12} d="M1 6h21M17 1l5 5-5 5" />;
export const ArrowOut = () => <Stroke w={12} d="M1.500 10.500 10.500 1.500M3.500 1.500h7v7" sw={1.7} />;
export const Close = () => <Stroke w={16} d="m3 3 10 10M13 3 3 13" />;
export const Prev = () => <Stroke w={16} d="M10 3 5 8l5 5" />;
export const Next = () => <Stroke w={16} d="m6 3 5 5-5 5" />;
export const MenuLines = () => <Stroke w={18} d="M3 5.500h12M3 12.500h12" />;
export const Hand = () => <Stroke w={24} sw={2} d="M8 12.500V5.200a1.700 1.700 0 0 1 3.400 0V11m0-1.200a1.700 1.700 0 0 1 3.400 0V12m0-.8a1.700 1.700 0 0 1 3.400 0v3.600c0 3.900-2.300 6.200-5.800 6.200-2.700 0-4.300-1.200-5.500-3.300L4.600 13.600c-.9-1.700 1.300-2.900 2.400-1.500l1 1.400" />;
export const JumpUp = () => <Stroke w={24} sw={2.2} d="m5 12 7-7 7 7M12 5.500V15M6 20h12" />;
export const Boot = () => <Stroke w={24} sw={2} d="m4 6 6 6-6 6M12 6l6 6-6 6" />;
export const ScooterIcon = () => <Stroke w={24} sw={2} d="M13 4h3.500l2.300 11.200M5 17.500h9.300c.4-2.500 2.200-4 4.500-4.200M5.200 19.800a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400ZM19 19.800a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z" />;
export const SoundBars = ({ on }) => (
  <span className={`bars${on ? ' bars--on' : ''}`} aria-hidden="true">{[7, 13, 16, 9, 12].map((h, i) => <i key={i} style={{ height: h, animationDelay: `${i * -0.17}s` }} />)}</span>
);
