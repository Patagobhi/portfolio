"""Joiner's and smith's pieces shared by the buildings (50_places.py) and the treasures of the entry screen (60_entry.py)."""
import math, random
import numpy as np
from simkit import *
from joinery import *
from terra import *
WRED, IRON, STEEL, PURPLE, CYAN, PINK, GOLD, COPPER, TEAL = "#a33c35", "#47496f", "#8f97c4", ("#6a4a8f", "#775799", "#5c4182"), "#35d6e0", "#e05cff", "#ffc14d", "#b8683f", "#2a8d8a"
G = dict(group="glow"); disc = lambda b, x, y, z, r, c, n=24: b.lathe((x, y, z), [(r, 0), (r * .5, .004), (.001, .006)], c, PAINT, n, rot=(90, 0, 0), group="glow", jitter=0)

# ---- joiner's pieces for walls. A wall lies in xy, its face at z = 0, outside is +z
def boards(b, x0, x1, y0, y1, cols, w=.26, z=.02, t=.05, flat=False, m=WOOD):
    """Cladding: every board its own width, tone and a hair's breadth of depth."""
    a, e, c = (y0, y1, x0) if flat else (x0, x1, y0); p = a
    while p < e - .03:
        q = min(w * b.r.uniform(.82, 1.2), e - p); q = e - p if e - p - q < .08 else q; u = p + q / 2; d = z + b.r.uniform(-.008, .01)
        b.box(((x0 + x1) / 2, u, d) if flat else (u, (y0 + y1) / 2, d), (x1 - x0, q - .012, t) if flat else (q - .012, y1 - y0, t), b.r.choice(cols), m, .009, jitter=.12, skip=("-z",)); p += q
def porthole(b, x, y, r, glow, ring=COPPER, bars=2):
    b.lathe((x, y, -.02), [(r + .20, 0), (r + .20, .09), (r + .17, .13), (r + .10, .15), (r + .08, .11), (r, .11), (r - .015, .03)], WD, WOOD, 30, rot=(90, 0, 0)); b.lathe((x, y, .10), [(r + .075, 0), (r + .075, .035), (r + .05, .055), (r + .005, .05), (r - .01, .01)], ring, METAL, 30, rot=(90, 0, 0)); disc(b, x, y, .035, r, glow)
    for i in range(8): a = (i + .5) / 8 * TAU; b.ball((x + math.sin(a) * (r + .135), y + math.cos(a) * (r + .135), .125), .018, BRASS, METAL, 6)
    for i in range(bars): b.box((x, y, .065), (.035, 2 * r - .01, .035), IRON, METAL, .006, rot=(0, 0, 90 * i))
def tile(b, x, y, z, h, col):
    """One glazed tile: a face and four sloping edges, set a little crooked."""
    k = h * .84; tx, ty = b.r.uniform(-.03, .03), b.r.uniform(-.03, .03); q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; F_ = [(x + i * k, y + j * k, z + tx * i * k + ty * j * k) for i, j in q]; E = [(x + i * h, y + j * h, z - .016) for i, j in q]; c = lin(col) * b.r.uniform(.86, 1.16); u = b.r.random() * 5
    b.add(F_, [unit((-tx, -ty, 1))] * 4, [(p[0] + u, p[1]) for p in F_], c, GLAZE, [(0, 1, 2, 3)])
    for a in range(4): e = (a + 1) % 4; d = unit((q[a][0] + q[e][0], q[a][1] + q[e][1], 1.6)); b.add([E[a], E[e], F_[e], F_[a]], [d] * 4, [(p[0] + u, p[1]) for p in (E[a], E[e], F_[e], F_[a])], c * .9, GLAZE, [(0, 1, 2, 3)])
def on(b, fn, *a, **k):
    """Hang a piece in front of the boards."""
    with b.at(0, 0, .055): fn(b, *a, **k)
def pixels(b, x, y, rows, s, pal, back="#2d2450", frame=WD):
    """A picture laid in glazed tiles, in a timber frame."""
    h, w = len(rows), len(rows[0]); b.box((x, y, .03), (w * s + .06, h * s + .06, .05), "#3a2c58", STONE, .004, skip=("-z",))
    for j, row in enumerate(rows):
        for i, c in enumerate(row): tile(b, x + (i - (w - 1) / 2) * s, y + ((h - 1) / 2 - j) * s, .070 + b.r.uniform(-.003, .004), s * .465, pal.get(c, back))
    for e in (-1, 1): b.box((x + e * (w * s / 2 + .08), y, .07), (.11, h * s + .30, .12), frame, WOOD, .014); b.box((x, y + e * (h * s / 2 + .08), .075), (w * s + .26, .11, .13), frame, WOOD, .014)
    for e in (-1, 1):
        for f in (-1, 1): b.box((x + e * (w * s / 2 + .08), y + f * (h * s / 2 + .08), .145), (.15, .15, .018), BRASS, METAL, .006); b.ball((x + e * (w * s / 2 + .08), y + f * (h * s / 2 + .08), .155), .02, IRON, METAL, 6)
def shutters(b, x, y, w, h, col, glow="#ffb35a", open_=0, cut=True):
    """A window with louvred leaves. open_: degrees they stand off the wall; 0 = closed, light in the gaps."""
    b.box((x, y, .012), (w, h, .02), glow, PAINT, 0, jitter=0, **G)
    for e in (-1, 1): b.box((x + e * (w / 2 + .07), y, .06), (.14, h + .24, .14), WL, WOOD, .014)
    b.box((x, y + h / 2 + .09, .09), (w + .44, .17, .22), WL, WOOD, .018); b.box((x, y + h / 2 + .19, .11), (w + .54, .05, .30), WD, WOOD, .01); b.box((x, y - h / 2 - .07, .12), (w + .46, .10, .30), WL, WOOD, .018); [b.box((x + e * w * .36, y - h / 2 - .19, .09), (.08, .16, .16), WD, WOOD, .012) for e in (-1, 1)]
    for e in (-1, 1):
        with b.at(x + e * w / 2, y, .07, ry=-e * open_):
            with b.at(-e * w / 4, 0, 0):
                L = w / 2 - .02; [b.box((s * (L / 2 - .035), 0, .01), (.07, h - .02, .05), col, WOOD, .008) for s in (-1, 1)]; [b.box((0, q, .01), (L, .08, .052), col, WOOD, .008) for q in (-h / 2 + .05, 0, h / 2 - .05)]
                n = int(h / .085); [b.box((0, -h / 2 + .12 + (h - .24) * i / (n - 1), .006), (L - .13, .068, .012), col, WOOD, 0, rot=(32, 0, 0), jitter=.06) for i in range(n) if abs(-h / 2 + .12 + (h - .24) * i / (n - 1)) > .06]
                [b.box((s_ * 0 + e * (L / 2 - .07), q, .04), (.16, .035, .012), IRON, METAL, .004) for q in (-h * .36, h * .36) for s_ in (1,)]; b.ball((-e * (L / 2 - .035), -.02, .05), .022, BRASS, METAL, 8)
def post(b, x, y0, y1, w=.20, col=WRED, z=.07): b.box((x, (y0 + y1) / 2, z), (w, y1 - y0, w), col, WOOD, .022)
def brace(b, x0, y0, x1, y1, col=WL, w=.11, z=.07): b.beam((x0, y0, z), (x1, y1, z), .09, w, col, WOOD, up=(0, 0, 1), b=.012)
def lattice(b, x0, x1, y0, y1, step=.16, col=WL, z=.07): # the fine grid under the eaves
    n = max(2, round((x1 - x0) / step)); [b.box((x0 + (x1 - x0) * i / n, (y0 + y1) / 2, z), (.028, y1 - y0, .035), col, WOOD, 0, skip=("-z", "-y", "+y")) for i in range(n + 1)]; [b.box(((x0 + x1) / 2, y, z + .004), (x1 - x0, .028, .03), col, WOOD, 0, skip=("-z", "-x", "+x")) for y in (y0 + (y1 - y0) * .3, y0 + (y1 - y0) * .7)]
def pipe(b, P, r=.055, col=COPPER, clips=()):
    """Copper pipe with soft bends, sleeves at the joints and clips on the wall."""
    P = [np.array(p, float) for p in P]; Q = [P[0]]
    for i in range(1, len(P) - 1): d0, d1 = unit(P[i - 1] - P[i]), unit(P[i + 1] - P[i]); k = r * 3.2; Q += [P[i] + d0 * k * (1 - t) ** 2 + d1 * k * t * t for t in np.linspace(0, 1, 6)]
    Q.append(P[-1]); b.tube(Q, r, col, METAL, 10)
    for i in range(1, len(P) - 1):
        for d in (unit(P[i - 1] - P[i]), unit(P[i + 1] - P[i])): a = P[i] + d * r * 3.6; b.tube([a - d * .03, a + d * .05], r * 1.28, BRASS, METAL, 10)
    for c in clips: b.box((c[0], c[1], c[2] - r * .6), (.20 if c[3] else .05, .05 if c[3] else .20, .03), IRON, METAL, .006); b.lathe((c[0], c[1], c[2]), [(r * 1.18, -.022), (r * 1.18, .022)], IRON, METAL, 10, rot=(0, 0, 0) if c[3] else (0, 0, 90))
def vent(b, x, y, s):
    """A fan behind a grille, and louvres under it."""
    b.soft((x, y, .10), (s, s * 1.42, .24), .05, "#6f74a8", PAINT, n=4); b.box((x, y + s * .18, .222), (s * .86, s * .86, .012), "#2b2a4f", PAINT, .02); q = y + s * .18
    for i in range(4):
        with b.at(x, q, .232, rz=i * 90 + 20): b.plate([(-.03, .03), (.07, s * .33), (-.12, s * .31), (-.07, .03)], .012, STEEL, METAL)
    b.ball((x, q, .245), .05, BRASS, METAL, 10); [b.tube([(x + math.cos(a) * r, q + math.sin(a) * r, .262) for a in np.linspace(0, TAU, 25)], .007, IRON, METAL, 5, caps=False) for r in (s * .14, s * .24, s * .35, s * .41)]; [b.box((x, q, .262), (s * .82, .014, .014), IRON, METAL, .003, rot=(0, 0, a)) for a in (0, 45, 90, 135)]
    [b.box((x, y - s * .42 - i * .05, .23), (s * .74, .035, .03), "#555a8e", PAINT, .006, rot=(28, 0, 0)) for i in range(4)]; [b.ball((x + e * s * .43, y + f * s * .63, .222), .014, BRASS, METAL, 6) for e in (-1, 1) for f in (-1, 1)]
def lamp(b, x, y, z, k=1):
    """A wall lantern: glass between four bars, a tent of sheet metal, a ring."""
    b.box((x, y, z), (.17 * k, .25 * k, .17 * k), "#ffb04d", PAINT, 0, jitter=0, **G); [b.box((x + i * .092 * k, y, z + j * .092 * k), (.022 * k, .29 * k, .022 * k), IRON, METAL, .003) for i in (-1, 1) for j in (-1, 1)]; [b.box((x, y + s * .135 * k, z), (.215 * k, .03 * k, .215 * k), IRON, METAL, .006) for s in (-1, 1)]
    b.lathe((x, y + .15 * k, z), [(.175 * k, -.02 * k), (.165 * k, .0), (.06 * k, .09 * k), (.05 * k, .13 * k), (.02 * k, .15 * k), (.001, .15 * k)], IRON, METAL, 4, rot=(0, 45, 0), sharp=20); b.tube([(x + math.sin(a) * .035 * k, y + .33 * k + math.cos(a) * .035 * k, z) for a in np.linspace(0, TAU, 13)], .007 * k, IRON, METAL, 5, caps=False); b.lathe((x, y - .15 * k, z), [(.001, -.05 * k), (.03 * k, -.03 * k), (.09 * k, 0)], IRON, METAL, 8)
def tube_light(b, P, col, r=.022): b.tube(P, r, col, PAINT, 7, jitter=0, **G)
def crate(b, x, y, z, s, ry=0, col="#a8683f", lid=True):
    with b.at(x, y + s / 2, z, ry=ry):
        b.box((0, 0, 0), (s * .90, s * .94, s * .90), "#6b3f34", WOOD, .01)
        for a in range(4):
            with b.at(0, 0, 0, ry=a * 90):
                [b.box((0, -s / 2 + (i + .5) * s / 4, s * .455), (s * .95, s / 4 - .014, .03), col, WOOD, 0, jitter=.16, skip=("-z",)) for i in range(4)]; [b.box((e * s * .43, 0, s * .485), (s * .13, s * 1.0, .035), "#c08552", WOOD, .009) for e in (-1, 1)]; b.beam((-s * .36, -s * .40, s * .482), (s * .36, s * .40, s * .482), .032, s * .11, "#c08552", WOOD, up=(0, 0, 1), b=.008); [b.ball((e * s * .43, f * s * .42, s * .505), .013, IRON, METAL, 6) for e in (-1, 1) for f in (-1, 1)]
        if lid: [b.box((-s / 2 + (i + .5) * s / 4, s * .49, 0), (s / 4 - .012, .035, s * 1.0), col, WOOD, .008, jitter=.14) for i in range(4)]
def barrel(b, x, y, z, r=.34, h=.9, water=False):
    for i in range(16):
        a0, a1 = (i + .03) / 16 * TAU, (i + .97) / 16 * TAU; V, N_, U, F = [], [], [], []; o = b.r.random() * 5
        for j, t in enumerate(np.linspace(0, 1, 7)):
            R = r * (.82 + .18 * math.sin(t * math.pi) ** .8)
            for k, a in enumerate((a0, (a0 + a1) / 2, a1)): V.append((x + math.sin(a) * R, y + t * h, z + math.cos(a) * R)); N_.append((math.sin(a), (.5 - t) * .5 * -1, math.cos(a))); U.append((t * h + o, k * .06))
        F = [(j * 3 + k, j * 3 + k + 1, j * 3 + k + 4, j * 3 + k + 3) for j in range(6) for k in range(2)]; b.add(V, N_, U, b.r.choice(("#8a4f38", "#9a5c3e", "#7d4534")), WOOD, F, jitter=.08)
    for t in (.06, .27, .73, .94): R = r * (.82 + .18 * math.sin(t * math.pi) ** .8) + .008; b.lathe((x, y + t * h, z), [(R, -.028), (R + .006, 0), (R, .028)], IRON, METAL, 24)
    b.lathe((x, y + h - .07, z), [(r * .84, 0), (.001, .002)], "#2a8fa8" if water else "#7d4534", GLAZE if water else WOOD, 20)
def tuft(b, x, y, z, h, n=7, cols=("#0d6a66", "#56d3b4")):
    """Grass as real blades, both sides."""
    for i in range(n):
        a = b.r.random() * TAU; L = h * b.r.uniform(.6, 1.1); lean = b.r.uniform(.15, .55) * L; o = np.array((x + math.cos(a) * .05, y, z + math.sin(a) * .05)); d = np.array((math.cos(a), 0, math.sin(a))); s = np.array((-d[2], 0, d[0])) * .017; P = [o - s, o + s, o + d * lean * .35 - s * .8 + (0, L * .55, 0), o + d * lean * .35 + s * .8 + (0, L * .55, 0), o + d * lean + (0, L, 0)]
        c0, c1 = lin(cols[0]), lin(cols[1]); C_ = np.array([c0 * .6, c0 * .6, mix(c0, c1, .5), mix(c0, c1, .5), c1]); n_ = unit(d * .4 + (0, 1, 0)); F = [(0, 1, 3, 2), (2, 3, 4)]
        b.add(P, [n_] * 5, [(0, 0)] * 5, C_, LEAF, F); b.add(P, [n_] * 5, [(0, 0)] * 5, C_, LEAF, [f[::-1] for f in F])
def leafy(b, x, y, z, w, h, n, cols=("#136a5f", "#46c7ac"), hang=False, berries=None):
    """A climbing plant: a few twisting stems and folded leaves that lie like tiles."""
    for k in range(max(2, int(w * 2.2))):
        sx = x + w * (b.r.random() - .5) * .8; q = [(sx + .10 * math.sin(t * 5 + k) + w * .12 * t * b.r.uniform(-1, 1), y + (-h if hang else h) * t * b.r.uniform(.94, 1), z + .02) for t in np.linspace(0, 1, 7)]; b.tube(q, np.linspace(.018, .005, 7), "#5b3546", BARK, 5)
    for i in range(n):
        t = b.r.random() ** .8; px, py = x + w * (b.r.random() - .5) * (1 - .45 * t) * (1 + .3 * math.sin(t * 9 + x * 7)), y + (-h if hang else h) * t; s = b.r.uniform(.055, .10); c = mix(lin(cols[0]), lin(cols[1]), b.r.random() ** 1.6); o = np.array((px, py, z + b.r.uniform(.03, .10))); ro = b.r.uniform(-50, 50) + 180
        with b.at(*o, rz=ro, rx=b.r.uniform(-28, 10), ry=b.r.uniform(-25, 25)):
            for e in (-1, 1): P = [(0, -s, 0), (e * s * .72, -s * .12, -.014), (e * s * .5, s * .55, -.02), (0, s * 1.15, -.006), (0, 0, .018)]; F = [(4, 0, 1), (4, 1, 2), (4, 2, 3)]; F = F if e > 0 else [f[::-1] for f in F]; b.add(P, [unit((e * .35, .15, 1))] * 5, [(0, 0)] * 5, np.array([c * .7, c, c * 1.1, c * 1.2, c * .85]), LEAF, F)
        if berries and i % 9 == 0: b.ball((px, py, z + .11), .028, berries, GLAZE, 7)
def planter(b, x, y, z, w, cols=("#e8607a", "#ffc14d", "#ff8bc6")):
    """A window box: boards, iron straps, leaves spilling over, blossoms."""
    [b.box((x, y - .07 + i * .12, z + .15), (w, .11, .035), WL, WOOD, .01, jitter=.12) for i in range(2)]; [b.box((x + e * (w / 2 - .02), y - .01, z + .02), (.035, .23, .27), WL, WOOD, .01) for e in (-1, 1)]; b.box((x, y - .13, z + .02), (w, .03, .29), WD, WOOD, .008); b.box((x, y + .06, z + .01), (w - .06, .05, .24), "#4a2b3c", STONE, .01); [b.box((x + e * w * .34, y - .01, z + .172), (.05, .25, .012), IRON, METAL, .003) for e in (-1, 1)]; [b.beam((x + e * w * .34, y - .14, z + .12), (x + e * w * .34, y - .36, z - .07), .05, .05, IRON, METAL, b=.008) for e in (-1, 1)]
    for i in range(int(w * 9)): tuft(b, x + w * (b.r.random() - .5) * .92, y + .07, z + b.r.uniform(-.06, .10), b.r.uniform(.10, .22), 5, ("#136a5f", "#58c48f"))
    for i in range(int(w * 9)):
        px, pz, h = x + w * (b.r.random() - .5) * .9, z + b.r.uniform(-.05, .16), b.r.uniform(.14, .27); c = lin(b.r.choice(cols)); b.tube([(px, y + .07, pz), (px + .01, y + h, pz + .03)], .006, "#2f8f6a", LEAF, 4)
        with b.at(px + .01, y + h, pz + .03, rx=b.r.uniform(20, 75), ry=b.r.uniform(-50, 50)):
            for k in range(5): a = k / 5 * TAU; d, s = np.array((math.sin(a), 0, math.cos(a))), np.array((math.cos(a), 0, -math.sin(a))); P = [(0, 0, 0), d * .032 + s * .022 + (0, .010, 0), d * .058 + (0, .004, 0), d * .032 - s * .022 + (0, .010, 0)]; b.add(P, [(0, 1, 0)] * 4, [(0, 0)] * 4, np.array([c * .6, c, c * 1.15, c]), LEAF, [(0, 1, 2, 3)]); b.add(P, [(0, 1, 0)] * 4, [(0, 0)] * 4, np.array([c * .6, c, c * 1.15, c]) * .8, LEAF, [(3, 2, 1, 0)])
            b.ball((0, .008, 0), .014, "#ffd25e", LEAF, 6)

