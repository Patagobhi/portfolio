export const Mark = (p) => (
  <svg viewBox="0 0 40 34" width="38" height="32" fill="none" aria-hidden="true" {...p}>
    <path d="M3 18c5-3 29-3 34 0-3 6-10 12-17 14C12 30 6 24 3 18Z" stroke="currentColor" strokeWidth="1.700" strokeLinejoin="round" />
    <path d="M9 23c2 1.500 4 .5 6 2s4 .5 5 2" stroke="currentColor" strokeWidth="1.400" strokeLinecap="round" />
    <path d="M15 1.500v13l3.500-2.900 2.100 4.400 2.600-1.200-2.100-4.300 4.600-.5Z" fill="var(--lamp)" />
  </svg>
);
export const Arrow = () => (
  <svg viewBox="0 0 24 12" width="26" height="13" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 6h21M17 1l5 5-5 5" /></svg>
);
export const ArrowOut = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1.500 10.500 10.500 1.500M3.500 1.500h7v7" /></svg>
);
export const SoundBars = ({ on }) => (
  <span className={`bars${on ? ' bars--on' : ''}`} aria-hidden="true">{[7, 12, 16, 9, 13, 6].map((h, i) => <i key={i} style={{ height: h, animationDelay: `${i * -0.17}s` }} />)}</span>
);
