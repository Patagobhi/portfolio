"""Lanterns at Dusk: the island's only piece of music. Original, written for this project.

D major with a borrowed minor four and flat seven, 6/8, about 2:50. It is played once and then stops: there is no loop point.
The score is the data at the top; everything below turns notes into sound. No samples and no third-party material.
Run with a Python that has numpy (Blender's own works):  python tools/music/lanterns_at_dusk.py out.wav
"""
import sys, wave
import numpy as np

SR, E8 = 44100, 0.355                       # sample rate; one eighth note in seconds
rng = np.random.default_rng(404)

# ---------------------------------------------------------------- score
N = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'])}
def m(n): return N[n[:-1]] + 12 * (int(n[-1]) + 1)
CH = {  # bass, then the voicing the harp and strings share
    'D': 'D2 A2 D3 F#3 A3 D4', 'Dadd9': 'D2 A2 D3 F#3 A3 E4', 'A/C#': 'C#3 A2 E3 A3 C#4 E4', 'Bm7': 'B2 F#2 D3 F#3 A3 D4', 'Bm': 'B2 F#2 B2 D3 F#3 B3',
    'G': 'G2 D3 G3 B3 D4 G4', 'Gmaj7': 'G2 D3 G3 B3 D4 F#4', 'Gm6': 'G2 D3 G3 Bb3 D4 E4', 'D/F#': 'F#2 A2 D3 F#3 A3 D4', 'D/A': 'A2 D3 F#3 A3 D4 F#4', 'Em7': 'E2 B2 E3 G3 B3 D4', 'Em9': 'E2 B2 G3 B3 D4 F#4',
    'A': 'A2 E3 A3 C#4 E4 A4', 'A7sus': 'A2 E3 G3 A3 D4 E4', 'F#m': 'F#2 C#3 F#3 A3 C#4 F#4', 'C': 'C3 G2 E3 G3 C4 E4', 'A/G': 'G2 E3 A3 C#4 E4 A4', 'G|A': 'G2 D3 G3 B3 D4 G4'}
A = 'D A/C# Bm7 G D/F# G Em7 A D F#m G Gm6 D/A Bm7 G|A D'.split()
B = 'Bm F#m G D Em7 Bm C A G A/G Em7 A7sus'.split()
FORM = [('intro', 'Dadd9 D Gmaj7 G Dadd9 Bm7 Gmaj7 A7sus'.split()), ('A1', A), ('A2', A), ('B', B), ('A3', A), ('outro', 'G D/F# Em9 A7sus Bm7 Gmaj7 Dadd9 D'.split())]
TUNE = """D5 2 E5 1 A5 3 | G5 1 F#5 1 E5 1 C#5 3 | D5 2 F#5 1 A5 2 F#5 1 | G5 4 D5 2 | F#5 2 E5 1 D5 2 A4 1 | B4 3 D5 3 | E5 2 G5 1 F#5 2 D5 1 | E5 5 - 1 |
D5 2 E5 1 A5 3 | B5 2 A5 1 F#5 3 | G5 2 D5 1 B4 2 D5 1 | Bb5 3 G5 3 | A5 2 F#5 1 D5 3 | B4 2 D5 1 F#5 2 A5 1 | G5 2 E5 1 E5 2 C#5 1 | D5 5 - 1"""
BRIDGE = """F#5 3 D5 3 | C#5 2 E5 1 A4 3 | B4 2 C#5 1 D5 3 | A4 5 - 1 | G5 3 E5 3 | D5 2 F#5 1 B5 3 | G5 2 E5 1 C5 3 | C#5 2 D5 1 E5 3 | B5 3 G5 3 | A5 2 G5 1 E5 3 | D5 2 E5 1 G5 3 | A5 5 - 1"""
HUM = """- 6 | - 3 A4 3 | D5 2 E5 1 A5 3 | G5 6 | - 6 | - 3 F#5 3 | D5 2 E5 1 A5 3 | E5 6"""       # the piano remembers the tune before anyone plays it
LAST = """B4 3 D5 3 | F#5 2 E5 1 D5 3 | E5 2 G5 1 F#5 3 | E5 6 | D5 2 E5 1 A5 3 | G5 3 F#5 3 | D5 6 | - 6"""
UNDER = """F#3 3 A3 3 | E3 3 C#4 3 | D4 3 A3 3 | B3 3 D4 3 | A3 3 F#3 3 | G3 3 B3 3 | G3 3 B3 3 | C#4 3 E4 3 | F#4 3 D4 3 | C#4 3 A3 3 | B3 3 D4 3 | D4 3 Bb3 3 | A3 3 F#3 3 | D4 3 F#3 3 | B3 3 A3 3 | F#3 6"""   # cello line under the second and third verse

def line(text, bar):
    out = []
    for i, b in enumerate(text.replace('\n', ' ').split('|')):
        t, q = 0, b.split()
        for n, d in zip(q[::2], q[1::2]):
            d = int(d)
            if n != '-': out.append((bar + i, t, m(n), d))
            t += d
        assert t == 6, (i, b)
    return out

# ---------------------------------------------------------------- instruments: each returns a mono note
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def env(n, a, r, sus=1.0):
    e = np.ones(n) * sus; a, r = max(1, int(a * SR)), max(1, int(r * SR)); a = min(a, n // 2); r = min(r, n // 2)
    e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2; e[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2; return e
def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x); g = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); return np.fft.irfft(X * g, len(x))
def pluck(n, d, v, pos=0.28, roll=1.02, life=2.6, bright=1.0):          # harp and guitar: a string plucked `pos` of the way along
    f, L = hz(n), int(SR * life); t = np.arange(L) / SR; y = np.zeros(L)
    for k in range(1, 15):
        fk = f * k * np.sqrt(1 + 0.00012 * k * k)
        if fk > 13000: break
        y += np.sin(np.pi * k * pos) / k ** roll * bright ** (k - 1) * np.exp(-t * (0.9 + f / 420 + 0.30 * k)) * np.sin(2 * np.pi * fk * t + 0.3 * k)
    y[:260] *= np.linspace(0, 1, 260); return y * v * env(L, 0.001, 0.25)
def piano(n, d, v):                                                    # soft felt piano: three strings, two-stage decay
    f, L = hz(n), int(SR * (d * E8 + 1.9)); t = np.arange(L) / SR; y = np.zeros(L)
    for k in range(1, 12):
        fk = f * k * np.sqrt(1 + 0.00035 * k * k); a = np.exp(-0.42 * (k - 1) * (1.25 - v * 0.4)) * (1 if k % 7 else .3)
        if fk > 9000: break
        dec = 0.62 * np.exp(-t * (1.7 + 0.5 * k + f / 900)) + 0.38 * np.exp(-t * (0.42 + 0.16 * k))
        for c in (-0.5, 0.1, 0.6): y += a * dec * np.sin(2 * np.pi * fk * 2 ** (c / 1200) * t + k + c) / 3
    y += band(rng.normal(0, 1, L), 90, 700) * np.exp(-t * 60) * 0.10; y[:180] *= np.linspace(0, 1, 180); return y * v * env(L, 0.002, 0.7)
def wind(n, d, v, h=(1, .42, .20, .07, .03), breath=0.05, vib=0.0045, a=0.07):  # flute and clarinet by their harmonics
    f, L = hz(n), int(SR * (d * E8 + 0.16)); t = np.arange(L) / SR; late = np.clip((t - 0.22) / 0.5, 0, 1); w = 2 * np.pi * 4.9 * t + rng.uniform(0, 6)
    ph = 2 * np.pi * np.cumsum(f * (1 + vib * late * np.sin(w) - 0.006 * np.exp(-t * 40))) / SR; swell = 0.82 + 0.18 * np.sin(np.pi * np.clip(t / (d * E8), 0, 1)); y = np.zeros(L)
    for k, g in enumerate(h, 1): y += g * (1 + 0.16 * late * np.sin(w + 0.6)) * np.sin(ph * k + k * 0.7)
    y += band(rng.normal(0, 1, L), f * 0.9, f * 3.2) * breath * (1 + 2.2 * np.exp(-t * 18)); return y * v * swell * env(L, a, 0.13)
flute = wind
clarinet = lambda n, d, v: wind(n, d, v, h=(1, .06, .46, .05, .20, .03, .09), breath=0.018, vib=0.0018, a=0.06)
horn = lambda n, d, v: wind(n, d, v, h=(1, .62, .36, .19, .09, .04), breath=0.008, vib=0.0015, a=0.14)
_tables = {}
def table(f, dark, k0):                                                  # one bow stroke's cycle, drawn once per pitch
    key = (round(f, 2), dark, int(k0))
    if key not in _tables: x = np.arange(2049) / 2048 * 2 * np.pi; g = np.random.default_rng(int(k0) + 7); _tables[key] = sum(np.sin(x * k + g.uniform(0, 6.283)) / k / (1 + (f * k / dark) ** 1.7) for k in range(1, 25) if f * k < 12000)
    return _tables[key]
def strings(n, d, v, voices=6, a=0.28, r=0.55, dark=2600):               # a section: several players, never quite together
    f, L = hz(n), int(SR * (d * E8 + r)); t = np.arange(L) / SR; y = np.zeros(L)
    for j in range(voices):
        det, rate, p0 = rng.normal(0, 5.5), rng.uniform(4.6, 5.8), rng.uniform(0, 6.283); ph = 2 * np.pi * np.cumsum(f * 2 ** (det / 1200) * (1 + 0.0038 * np.clip(t / 0.5, 0, 1) * np.sin(2 * np.pi * rate * t + p0))) / SR + p0
        y += np.interp((ph / (2 * np.pi)) % 1.0, np.arange(2049) / 2048, table(f, dark, rng.integers(0, 4)))
    return y * v / voices ** 0.62 * env(L, a, r)
def bell(n, d, v):
    f = hz(n); t = np.arange(int(SR * 2.4)) / SR; return v * env(len(t), 0.001, 0.4) * (np.sin(2 * np.pi * f * t) * np.exp(-t * 2.0) + 0.34 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 5) + 0.12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 11))
def drum(n, d, v):
    t = np.arange(int(SR * 0.7)) / SR; ph = 2 * np.pi * np.cumsum(66 + 44 * np.exp(-t * 32)) / SR; return v * (np.sin(ph) * np.exp(-t * 7.5) + 0.3 * np.sin(ph * 1.59) * np.exp(-t * 14) + 0.25 * band(rng.normal(0, 1, len(t)), 200, 2200) * np.exp(-t * 46))
def shaker(n, d, v):
    t = np.arange(int(SR * 0.13)) / SR; return v * band(rng.normal(0, 1, len(t)), 5200, 12500) * np.sin(np.pi * np.clip(t / 0.13, 0, 1)) ** 2
def swell(n, d, v):
    L = int(SR * d * E8); t = np.linspace(0, 1, L); return v * band(rng.normal(0, 1, L), 2600, 9500) * t ** 2.6 * env(L, 0.1, 0.35)

# ---------------------------------------------------------------- arrangement
BARS = sum(len(c) for _, c in FORM); LEN = 7500000; dry, wet = np.zeros((LEN, 2)), np.zeros((LEN, 2)); stems = {}
def when(bar, e):                                                       # the player breathes: a lean into phrases, a slowing at the end
    t = (bar * 6 + e) * E8 + 0.35; end = (BARS - 8) * 6 * E8; return t + (max(0, t - end) ** 2) * 0.0105 + 0.018 * np.sin(bar * np.pi / 4)
_notes = {}
def note(inst, n, d, v, kw):                                            # identical notes are worked out once, in two takes so repeats differ
    key = (inst, n, d, tuple(kw.items()), int(rng.integers(0, 2)) if inst in (strings, shaker) else 0)
    if key not in _notes: _notes[key] = (inst(n, d, v, **kw) / v).astype(np.float32)
    return _notes[key]
def play(name, inst, bar, e, n, d, v, pan=0.0, send=0.35, loose=0.007, **kw):
    y = note(inst, n, d, v, kw) * v * rng.uniform(0.92, 1.06); i = max(0, int((when(bar, e) + rng.normal(0, loose)) * SR)); y = y[:LEN - i]; L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); s = np.stack([y * L, y * R], 1); dry[i:i + len(y)] += s * (1 - send * 0.45); wet[i:i + len(y)] += s * send; stems[name] = stems.get(name, 0) + float((y ** 2).sum())

bar = 0
for part, chords in FORM:
    for i, c in enumerate(chords):
        v = [m(x) for x in CH[c].split()]; root, tones = v[0], sorted(v[1:]); half = c == 'G|A'; w = [m(x) for x in CH['A'].split()] if half else v; full = {'intro': .62, 'A1': .8, 'A2': .92, 'B': .86, 'A3': 1.0, 'outro': .7}[part]; last = part == 'outro' and i >= 6
        # harp: a rising and falling figure that changes direction every other bar
        fig = [0, 1, 2, 4, 3, 2] if i % 2 == 0 else [0, 2, 3, 4, 2, 1]
        if part == 'outro' and i == 7:
            for j, n in enumerate([m(x) for x in 'D2 A2 D3 F#3 A3 D4 E4 A4 D5'.split()]): play('harp', pluck, bar + i, j * 0.32, n, 6, 0.24, -0.3 + j * 0.06, 0.5, life=5)
        else:
            for e, j in enumerate(fig):
                t = sorted(w[1:]) if half and e >= 3 else tones; play('harp', pluck, bar + i, e, t[min(j, len(t) - 1)] + (12 if part in ('A3',) and e in (2, 4) else 0), 3, 0.23 * full * (1.18 if e in (0, 3) else 0.86), -0.34, 0.42)
        # bass: plucked cello, with a bowed floor in the fuller sections
        if part != 'intro' or i >= 4:
            play('bass', pluck, bar + i, 0, root if root >= 38 else root + 12, 3, 0.36 * full, 0.08, 0.2, pos=0.4, roll=1.7, life=2.2)
            if half: play('bass', pluck, bar + i, 3, m('A2'), 3, 0.30 * full, 0.08, 0.2, pos=0.4, roll=1.7, life=2.0)
            elif part in ('A2', 'A3', 'B'): play('bass', pluck, bar + i, 3 if i % 2 else 5, sorted(v)[1], 2, 0.21 * full, 0.08, 0.2, pos=0.4, roll=1.7, life=1.6)
        # strings: a pad that starts as two notes and opens out
        pad = tones[1:4] if part in ('A2', 'A3', 'B') else tones[1:3]; lift = 12 if part == 'A3' else 0; g = {'intro': .035, 'A1': .045, 'A2': .06, 'B': .066, 'A3': .078, 'outro': .05}[part]
        for j, n in enumerate(pad): play('strings', strings, bar + i, 0, n + (lift if j == 2 else 0), 3 if half else 6.2, g, -0.5 + j * 0.5, 0.55, 0.02, a=0.5, r=0.9)
        if half:
            for j, n in enumerate(sorted(w[1:])[1:4]): play('strings', strings, bar + i, 3, n, 3.2, g, -0.5 + j * 0.5, 0.55, 0.02, a=0.3, r=0.9)
        # guitar answers off the beat from the second verse on
        if part in ('A2', 'A3', 'B'):
            for e in ((1, 2, 4, 5) if part != 'B' else (2, 5)): play('guitar', pluck, bar + i, e, tones[(e * 2 + i) % 5] + 12 * (tones[(e * 2 + i) % 5] < 57), 2, 0.21 * full, 0.42, 0.3, pos=0.17, roll=1.05, life=1.5, bright=0.95)
        # hands on a frame drum, a shaker like footsteps in grass
        if part in ('A2', 'A3') or (part == 'B' and i >= 4):
            k = 1 if part != 'B' else 0.7; play('drum', drum, bar + i, 0, 0, 1, 0.26 * k, 0.04, 0.3); play('drum', drum, bar + i, 3 + (i % 4 == 3) * 1, 0, 1, 0.14 * k, 0.04, 0.3)
            for e in range(6): play('shaker', shaker, bar + i, e, 0, 1, (0.20 if e in (0, 3) else 0.11) * k, 0.3, 0.2, 0.005)
        if part == 'A3' and i % 4 == 0:
            for e, n in ((0, tones[-1] + 24), (3, tones[-2] + 24)): play('bell', bell, bar + i, e, n, 3, 0.13, 0.55, 0.6)
    if part == 'intro':
        for b, e, n, d in line(HUM, bar): play('piano', piano, b, e, n, d, 0.25, 0.1, 0.5)
    if part == 'A1':
        for b, e, n, d in line(TUNE, bar): play('tune', flute, b, e, n, d, 0.20, 0.14, 0.42, 0.01)
        for b, e, n, d in line(UNDER, bar)[14:]: play('cello', strings, b, e, n, d, 0.05, -0.2, 0.4, 0.015, voices=2, a=0.16, r=0.35, dark=2000)
    if part == 'A2':
        for b, e, n, d in line(TUNE, bar):
            play('piano', piano, b, e, n, d, 0.25, 0.06, 0.38)
            if b - bar >= 8: play('tune', clarinet, b, e, n - 12, d, 0.10, -0.3, 0.42, 0.012)
        for b, e, n, d in line(UNDER, bar): play('cello', strings, b, e, n, d, 0.12, -0.24, 0.4, 0.015, voices=2, a=0.14, r=0.35, dark=2000)
    if part == 'B':
        for b, e, n, d in line(BRIDGE, bar): play('tune', clarinet if b - bar < 6 else flute, b, e, n - (12 if b - bar < 4 else 0), d, 0.19, -0.08, 0.45, 0.012)
        for j, (b2, n) in enumerate([(2, 'D4'), (3, 'F#4'), (6, 'E4'), (7, 'E4'), (8, 'D4'), (9, 'C#4'), (10, 'B3'), (11, 'D4')]): play('horn', horn, bar + b2, 0, m(n), 5.6, 0.10, -0.4, 0.6, 0.02)
        play('swell', swell, bar + 10, 0, 0, 12, 0.14, 0.0, 0.5)
    if part == 'A3':
        for b, e, n, d in line(TUNE, bar): play('tune', flute, b, e, n, d, 0.20, 0.16, 0.42, 0.01); play('violins', strings, b, e, n, d, 0.125, -0.1, 0.5, 0.018, voices=7, a=0.11, r=0.32, dark=3600)
        for b, e, n, d in line(UNDER, bar): play('cello', strings, b, e, n, d, 0.14, -0.3, 0.4, 0.015, voices=3, a=0.14, r=0.35, dark=2000); (d == 3 and e == 0) and play('horn', horn, b, e, n + (12 if n < 55 else 0), 6, 0.055, -0.45, 0.6, 0.02)
    if part == 'outro':
        for b, e, n, d in line(LAST, bar): play('piano', piano, b, e, n, d, 0.24, 0.08, 0.5)
        play('tune', flute, bar + 4, 0, m('D5'), 2, 0.07, 0.2, 0.6); play('tune', flute, bar + 4, 2, m('E5'), 1, 0.07, 0.2, 0.6); play('tune', flute, bar + 4, 3, m('A5'), 5, 0.08, 0.2, 0.6)
    bar += len(chords)

# ---------------------------------------------------------------- a small wooden hall, then a light master
T = int(SR * 2.8); t = np.arange(T) / SR; out = dry.copy(); size = 2 ** int(np.ceil(np.log2(LEN + T)))
for ch in (0, 1):
    ir = band(rng.normal(0, 1, T), 180, 5200) * np.exp(-t * 2.5) * np.clip(t / 0.02, 0, 1); ir += 0.6 * band(rng.normal(0, 1, T), 120, 1400) * np.exp(-t * 1.7) * np.clip(t / 0.05, 0, 1); ir /= np.sqrt((ir ** 2).sum())
    for ms, g in ((11 + ch * 3, .5), (19 + ch * 4, .38), (31 - ch * 5, .27)): ir[int(ms * SR / 1000)] += g * 0.6
    out[:, ch] += np.fft.irfft(np.fft.rfft(wet[:, ch], size) * np.fft.rfft(ir, size), size)[:LEN] * 0.62
X = np.fft.rfft(out, axis=0); f = np.fft.rfftfreq(LEN, 1 / SR)[:, None]; X *= 1 / (1 + (32 / np.maximum(f, 1)) ** 4) * (1 - 0.22 * np.exp(-((np.log2(np.maximum(f, 1) / 320)) / 0.7) ** 2)) * (1 + 1.1 / (1 + (2600 / np.maximum(f, 1)) ** 2)); out = np.fft.irfft(X, LEN, axis=0)
out *= 0.74 / np.quantile(np.abs(out), 0.9997); out = np.where(np.abs(out) > 0.7, np.sign(out) * (0.7 + 0.25 * np.tanh((np.abs(out) - 0.7) / 0.25)), out); fade = np.ones(LEN); q = int(SR * 3.5); fade[-q:] = np.cos(np.linspace(0, np.pi / 2, q)) ** 2; out *= fade[:, None]

if __name__ == '__main__':
    with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
    rms = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1); print('seconds', round(LEN / SR, 1), 'peak', round(float(np.abs(out).max()), 3), 'rms dB', rms(out)); b = 0
    for part, c in FORM: s = out[int(when(b, 0) * SR):int(when(b + len(c), 0) * SR)]; P = np.abs(np.fft.rfft(s.mean(1))) ** 2; fr = np.fft.rfftfreq(len(s), 1 / SR); print(f'{part:6} starts {when(b, 0):6.1f}s  rms {rms(s)} dB  low<150 {P[fr < 150].sum() / P.sum():.2f}  mid {P[(fr >= 150) & (fr < 1200)].sum() / P.sum():.2f}  high>2k {P[fr > 2000].sum() / P.sum():.4f}  L/R corr {np.corrcoef(s.T)[0, 1]:.2f}'); b += len(c)
    tot = sum(stems.values()); print('energy', {k: f'{10 * np.log10(v / tot):.0f}dB' for k, v in sorted(stems.items(), key=lambda q: -q[1])})
    sung = [(b, e, n) for sec, start in ((TUNE, 0), (BRIDGE, 99)) for b, e, n, d in line(sec, start) if e in (0, 3)]; hit = sum((n % 12) in {m(x) % 12 for x in CH[(A if b < 99 else B)[b % 99] if not ((A if b < 99 else B)[b % 99] == 'G|A' and e == 3) else 'A'].split()} for b, e, n in sung); print('strong beats on chord tones', hit, 'of', len(sung))
