// All sound is synthesised here with Web Audio: no files to download, nothing plays until the visitor turns it on.
import { useStore } from './store.js';
import { player } from './runtime.js';

let ctx = null, master, bed, water, timer = 0;
const noise = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2; } return b; };
let buf;
function tone(f, t, len, vol, type = 'sine', to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.05);
}
function puff(t, len, vol, freq, q = 1, to = freq) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + len);
}
const sounds = {
  hover: (t) => tone(1180, t, 0.05, 0.025), click: (t) => { tone(620, t, 0.09, 0.09, 'triangle', 880); },
  interact: (t) => { tone(523, t, 0.16, 0.1, 'triangle'); tone(784, t + 0.07, 0.24, 0.09, 'triangle'); },
  switch: (t) => { puff(t, 0.12, 0.7, 900, 2); tone(180, t + 0.05, 0.3, 0.14, 'square', 90); },
  travel: (t) => { puff(t, 1.1, 1.1, 300, 1.4, 2600); [392, 523, 659, 988].forEach((f, i) => tone(f, t + 0.1 + i * 0.09, 0.8, 0.055)); },
  enter: (t) => [262, 392, 523, 659, 784].forEach((f, i) => tone(f, t + i * 0.13, 1.6, 0.06)),
  doorOpen: (t) => { puff(t, 0.08, 0.9, 1400, 3); puff(t + 0.05, 0.75, 0.5, 260, 5, 520); tone(96, t + 0.06, 0.6, 0.05, 'sawtooth', 128); }, doorClose: (t) => { puff(t, 0.5, 0.35, 480, 5, 260); puff(t + 0.52, 0.2, 1.3, 170, 1); },
  mount: (t) => { puff(t, 0.1, 0.6, 1500, 3); tone(1568, t + 0.05, 0.3, 0.05); tone(2093, t + 0.14, 0.4, 0.045); }, dismount: (t) => { puff(t, 0.16, 0.7, 520, 2); tone(420, t + 0.04, 0.12, 0.05, 'triangle', 300); }, push: (t) => puff(t, 0.26, 0.42, 700, 1.1, 1500),
  climb: (t) => { puff(t, 0.2, 0.6, 700, 1.4, 380); puff(t + 0.26, 0.16, 0.5, 340, 1); }, wind: (t) => puff(t, 1.6, 0.9, 380, 0.8, 1500), back: (t) => { puff(t, 0.4, 0.5, 900, 1, 300); tone(392, t + 0.1, 0.5, 0.05); }, knock: (t) => { puff(t, 0.14, 1.2, 260, 1.2); tone(150, t, 0.2, 0.12, 'triangle', 80); },
  shard: (t) => [1318, 1760, 2349].forEach((f, i) => tone(f, t + i * 0.06, 0.7, 0.045)), check: (t) => [587, 880].forEach((f, i) => tone(f, t + i * 0.13, 1.4, 0.07, 'triangle')), win: (t) => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, t + i * 0.12, 2.2, 0.06, 'triangle')),
  step: (t) => puff(t, 0.09, 0.34, 420 + Math.random() * 260, 0.9), jump: (t) => { puff(t, 0.18, 0.4, 500, 1, 1100); tone(260, t, 0.16, 0.05, 'sine', 420); }, land: (t) => { puff(t, 0.16, 0.8, 240, 0.8); },
};
export function emit(name) { if (ctx && useStore.getState().sound && ctx.state === 'running') sounds[name]?.(ctx.currentTime); }

const scale = [293.7, 349.2, 392, 440, 523.3, 587.3, 698.5], chords = [[146.8, 220, 349.2], [116.5, 174.6, 293.7], [130.8, 196, 329.6], [110, 164.8, 261.6]];
function startBed() {
  bed = ctx.createGain(); bed.gain.value = 1; bed.connect(master);
  const wind = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  wind.buffer = buf; wind.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.2; lfo.frequency.value = 0.09; lg.gain.value = 0.09; lfo.connect(lg).connect(g.gain); wind.connect(f).connect(g).connect(bed); wind.start(); lfo.start();
  const ws = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), hiss = ctx.createBufferSource(), hf = ctx.createBiquadFilter(), hg = ctx.createGain(); water = ctx.createGain(); water.gain.value = 0;
  ws.buffer = hiss.buffer = buf; ws.loop = hiss.loop = true; ws.playbackRate.value = 1.7; hiss.playbackRate.value = 3.1; wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.5; hf.type = 'highpass'; hf.frequency.value = 2600; hg.gain.value = 2.4; ws.connect(wf).connect(water); hiss.connect(hf).connect(hg).connect(water); water.connect(master); ws.start(); hiss.start(0, 0.7);
  let bar = 0;
  const play = () => {
    if (!useStore.getState().sound || document.hidden) return;
    const t = ctx.currentTime + 0.05;
    for (const n of chords[bar % 4]) { const o = ctx.createOscillator(), v = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = n; o.detune.value = Math.random() * 8 - 4; lp.frequency.value = 700; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(0.035, t + 2.6); v.gain.linearRampToValueAtTime(0, t + 8.4); o.connect(lp).connect(v).connect(bed); o.start(t); o.stop(t + 8.6); }
    for (let i = 0; i < 4; i++) if (Math.random() < 0.62) tone(scale[(Math.random() * scale.length) | 0], t + i * 1.6 + Math.random() * 0.2, 2.2, 0.028);
    bar++;
  };
  play(); timer = setInterval(play, 6600);
}
useStore.subscribe((s, p) => {
  if (s.sound === p.sound) return;
  if (s.sound) {
    if (!ctx) { ctx = new (window.AudioContext ?? window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); buf = noise(); startBed(); }
    ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.8);
  } else if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25); setTimeout(() => !useStore.getState().sound && ctx.suspend(), 350); }
});
// Every button and link gets the same quiet feedback
document.addEventListener('pointerdown', (e) => e.target.closest?.('button, a') && emit('click'));
document.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button, a'); if (b && !b.contains(e.relatedTarget)) emit('hover'); });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (useStore.getState().sound) ctx.resume(); });
/** The fountain gets louder as you come closer, and is muffled indoors. */
export function ambience(d, inside) { if (water && ctx.state === 'running') water.gain.setTargetAtTime((1.1 / (1 + (d / 6) ** 2)) * (inside ? 0.25 : 1), ctx.currentTime, 0.25); }
export const audioState = () => ({ on: useStore.getState().sound, ctx: ctx?.state ?? 'none', timer: !!timer, y: player.y });
