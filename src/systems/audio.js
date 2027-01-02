// Sound effects and ambience are synthesised here with Web Audio. The music is one recorded piece (tools/music), played once and never looped;
// when it ends the wind and the water carry on alone. Nothing can sound before the visitor's first click, tap or key.
import { useStore } from './store.js';
import { useSettings, settings } from './settings.js';
import { asset } from './asset.js';
import { create } from 'zustand';

let ctx = null, master, world, windGain, water, wheel;
const noise = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2; } return b; };
let buf;
function tone(f, t, len, vol, type = 'sine', to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(world); o.start(t); o.stop(t + len + 0.05);
}
function puff(t, len, vol, freq, q = 1, to = freq) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(world); s.start(t, Math.random()); s.stop(t + len);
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

const loop = (rate, type, freq, q, gain, offset = 0) => { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = buf; n.loop = true; n.playbackRate.value = rate; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain; n.connect(f).connect(g); n.start(0, offset); return g; };
const sway = (target, hz, depth) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(target); o.start(); };
function startAmbience() {
  windGain = ctx.createGain(); windGain.gain.value = 1; windGain.connect(world); const low = loop(1, 'lowpass', 420, 0.7, 0.2), high = loop(1.35, 'bandpass', 1500, 0.4, 0.035, 0.9); sway(low.gain, 0.09, 0.09); sway(high.gain, 0.053, 0.03); low.connect(windGain); high.connect(windGain); // gusts, and leaves moving in them
  water = ctx.createGain(); water.gain.value = 0; water.connect(world); loop(1.7, 'bandpass', 900, 0.5, 1).connect(water); loop(3.1, 'highpass', 2600, 0.7, 2.4, 0.7).connect(water);
  wheel = ctx.createGain(); wheel.gain.value = 0; wheel.connect(world); const hum = loop(0.8, 'bandpass', 150, 3, 0.9, 0.4), creak = loop(1.1, 'bandpass', 620, 14, 0.5, 1.2); sway(hum.gain, 0.8, 0.35); sway(creak.gain, 0.42, 0.5); hum.connect(wheel); creak.connect(wheel);
}

// ---- the music ----
export const useMusic = create(() => 'idle'); // idle -> playing -> done
let song = null, songGain = null, stopping = 0, film = null; // film: the last video somebody started
const ramp = (param, to, s) => { const t = ctx.currentTime; param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(to, t + s); };
const loud = () => settings().music * (useStore.getState().panel?.type === 'reel' ? 0.15 : 1);
function playSong(fade) {
  if (!ctx || film?.paused === false || useMusic.getState() === 'done' || !useStore.getState().sound || document.hidden || !['entering', 'world'].includes(useStore.getState().phase)) return; clearTimeout(stopping);
  if (!song) {
    song = new Audio(); song.preload = 'auto'; song.loop = false; song.src = asset(`/audio/lanterns-at-dusk.${song.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3'}`);
    songGain = ctx.createGain(); songGain.gain.value = 0; ctx.createMediaElementSource(song).connect(songGain).connect(master); song.addEventListener('ended', () => useMusic.setState('done', true)); song.addEventListener('error', () => useMusic.setState('done', true)); // without the file the world still has its wind and water
  }
  song.play().then(() => { useMusic.setState('playing', true); ramp(songGain.gain, loud(), fade); }).catch(() => { /* the browser wants another gesture; the next one tries again */ });
}
function hushSong(fade, after) { clearTimeout(stopping); if (!song) return; ramp(songGain.gain, 0, fade); stopping = setTimeout(() => { song.pause(); after?.(); }, fade * 1000 + 60); }
// The music waits while a video plays. Its stop is heard on the video itself: closing the card takes it off the page, and then nothing reaches the document.
document.addEventListener('play', (e) => { film = e.target; hushSong(0.5); film.addEventListener('pause', () => playSong(1.5), { once: true }); }, true);

/** First gesture: build the graph. Later calls only bring it back. */
function wake() {
  if (!useStore.getState().sound) return;
  if (!ctx) { ctx = new (window.AudioContext ?? window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); world = ctx.createGain(); world.gain.value = settings().world; world.connect(master); buf = noise(); startAmbience(); }
  ctx.resume(); ramp(master.gain, 0.6, 0.8); if (!song || song.paused) playSong(useMusic.getState() === 'idle' ? 5 : 1.5);
}
const gesture = () => { if (useStore.getState().sound && (!ctx || ctx.state !== 'running' || (song?.paused && useMusic.getState() === 'playing'))) wake(); };
for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, gesture, true); document.addEventListener('click', gesture);
useStore.subscribe((s, p) => {
  if (s.sound !== p.sound) { settings().change({ muted: !s.sound }); if (s.sound) wake(); else if (ctx) { ramp(master.gain, 0, 0.3); hushSong(0.3); setTimeout(() => !useStore.getState().sound && ctx.suspend(), 420); } }
  if (s.phase !== p.phase && ctx) { if (s.phase === 'entering') playSong(5); if (s.phase === 'entry') hushSong(1.6, () => { song.currentTime = 0; useMusic.setState('idle', true); }); }
  if (s.panel !== p.panel && songGain && useMusic.getState() === 'playing') ramp(songGain.gain, loud(), 0.8);
});
useSettings.subscribe((s, p) => { if (!ctx) return; if (s.world !== p.world) ramp(world.gain, s.world, 0.1); if (s.music !== p.music && songGain) ramp(songGain.gain, loud(), 0.1); });
// Every button and link gets the same quiet feedback
document.addEventListener('pointerdown', (e) => e.target.closest?.('button, a') && emit('click'));
document.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button, a'); if (b && !b.contains(e.relatedTarget)) emit('hover'); });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { song?.pause(); ctx.suspend(); } else if (useStore.getState().sound) wake(); });
/** Distances to the fountain and the wheel, whether he is indoors, and how high he is: that is the whole mix. */
export function ambience(d, inside, toWheel, height) {
  if (!water || ctx.state !== 'running') return; const t = ctx.currentTime;
  water.gain.setTargetAtTime((1.1 / (1 + (d / 6) ** 2)) * (inside ? 0.25 : 1), t, 0.25); wheel.gain.setTargetAtTime((0.5 / (1 + (toWheel / 9) ** 2)) * (inside ? 0.2 : 1), t, 0.3); windGain.gain.setTargetAtTime((inside ? 0.3 : 1) * (1 + Math.min(1.4, Math.max(0, height) * 0.05)), t, 0.5);
}
export const audioState = () => ({ on: useStore.getState().sound, ctx: ctx?.state ?? 'none', music: useMusic.getState(), at: song?.currentTime, gain: songGain?.gain.value, loop: song?.loop, paused: song?.paused });
export const songElement = () => song; // for checks
