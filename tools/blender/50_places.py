"""What the buildings wear: cladding, windows, pipes, awnings, the dome of the lab, the rocks of the climb, the ticket booth's canopy.
Everything is modelled in the coordinates of its place (x right, y up, z to the front door) and written to tools/models/parts.glb.
tools/build-assets.mjs adds it to the shell of each building before the light is baked, so old and new pieces shade each other."""
import os, sys, json, time; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit, plants, joinery, terra; [importlib.reload(m) for m in (simkit, plants, joinery, terra)]
from simkit import *; from plants import Plant, unit, pack; from joinery import Build, STONE, WOOD, BARK, SLATE, CLOTH, LEAF, METAL, GLAZE, PAINT; from terra import *
OUT = os.path.join(ROOT, "blender-projects", "_export"); t0 = time.time(); ONLY = globals().get("ONLY"); ENV = collection("BUILDINGS_Details"); MATS = {k: bpy.data.materials.new(k) for k in ("solid", "leaf", "glow", "fall")}; terra.ENV, terra.MATS, terra.t0 = ENV, MATS, t0
STEPS = json.load(open(os.path.join(OUT, "climb.json")))
WRED, IRON, STEEL, PURPLE, CYAN, PINK, GOLD, COPPER, TEAL = "#a33c35", "#47496f", "#8f97c4", ("#6a4a8f", "#775799", "#5c4182"), "#35d6e0", "#e05cff", "#ffc14d", "#b8683f", "#2a8d8a"
def part(id):
    def run(fn):
        if ONLY and id not in ONLY: return
        b = Build(sum(map(ord, id))); fn(b); made = b.emit(id, ENV, MATS); print(id, {o.name: tris(o) for o in made.values()} if isinstance(made, dict) else made, round(time.time() - t0, 1), "s", flush=True)
    return run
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

# ---- PROJECTS: three walls that used to be bare
INV = ["..a.....a..", "...a...a...", "..aaaaaaa..", ".aa.aaa.aa.", "aaaaaaaaaaa", "a.aaaaaaa.a", "a.a.....a.a", "...aa.aa..."]; HEART = [".rr...rr.", "rwrr.rrrr", "rwrrrrrrr", "rrrrrrrrr", ".rrrrrrr.", "..rrrrr..", "...rrr...", "....r...."]; COIN = ["..yyyy..", ".yyyyyo.", "yyyooyyo", "yyyoyyyo", "yyyoyyyo", "yyyooyyo", ".yyyyyo.", "..yyyo.."]
PAD = ["....ppppppp....", "..ppppppppppp..", ".pppcppppprppp.", ".ppcccppprprpp.", "ppppcppppprpppp", "ppppppkpkpppppp", "pppp.......pppp", ".pp.........pp."]
CUP = ["..yyyyyyy..", "yyywyyyoyyy", "y.ywyyyoy.y", "y.ywyyyoy.y", ".yywyyyoyy.", "...yyyyo...", "....yyo....", ".....y.....", "....yyo....", "...bbbbb..."]
def clad(b, L, H, bays, dado=(WRED, "#8f3640", "#9c3a3c"), up=PURPLE, y0=.0):
    """Plinth of dressed stone, boarded dado, upper boards between posts, a header with brackets and a lattice under the eaves."""
    with b.at(0, y0, .12): stones(b, L - .44, .42, .14, .21)
    b.box((0, y0 + .46, .10), (L - .44, .09, .24), WL, WOOD, .016); boards(b, -L / 2 + .2, L / 2 - .2, y0 + .51, y0 + 1.22, dado, .18, .06, .05, True); b.box((0, y0 + 1.28, .10), (L - .44, .12, .20), WL, WOOD, .018); boards(b, -L / 2 + .2, L / 2 - .2, y0 + 1.35, y0 + H - .78, up, .27, .05, .05); b.box((0, y0 + H - .70, .11), (L - .44, .17, .22), WRED, WOOD, .02); b.box((0, y0 + H - .10, .10), (L - .44, .16, .20), WRED, WOOD, .02); lattice(b, -L / 2 + .22, L / 2 - .22, y0 + H - .60, y0 + H - .19, .19, "#c98752", .09)
    e = L / bays
    for i in range(1, bays):
        x = -L / 2 + i * e; post(b, x, y0 + .40, y0 + H - .16, .21, WRED, .10); b.box((x, y0 + .52, .10), (.27, .16, .27), STW, STONE, .03); b.box((x, y0 + H - .84, .11), (.29, .11, .28), BRASS, METAL, .012)
        for s in (-1, 1): brace(b, x + s * .09, y0 + H - 1.22, x + s * .48, y0 + H - .80, WRED, .10, .09)
        b.beam((x, y0 + H - .30, .18), (x, y0 + H - .02, .72), .13, .15, WRED, WOOD, b=.016); b.box((x, y0 + H + .0, .70), (.20, .09, .20), BRASS, METAL, .01)
    return [-L / 2 + (i + .5) * e for i in range(bays)]
def old_tv(b, x, y, z, ry, scr=CYAN, s=1):
    with b.at(x, y, z, ry=ry, k=s):
        b.soft((0, .30, 0), (.72, .56, .50), .07, "#c98752", WOOD, n=5); b.soft((0, .30, -.26), (.50, .40, .20), .08, "#47496f", PAINT, n=4); b.soft((-.09, .31, .245), (.47, .42, .03), .05, "#2b2a4f", PAINT, n=4); b.soft((-.09, .31, .258), (.41, .35, .03), .06, scr, PAINT, puff=(0, 0, .02), n=5, **G)
        for k, q in enumerate((.43, .30)): b.lathe((.25, q, .25), [(.045, 0), (.04, .03), (.001, .032)], BRASS, METAL, 12, rot=(90, 0, 0)); b.box((.25, q, .288), (.012, .07, .01), IRON, METAL, .002, rot=(0, 0, 40 - 70 * k))
        [b.box((.25, .12 + i * .022, .252), (.11, .009, .01), IRON, METAL, 0) for i in range(5)]; [b.tube([(0, .58, -.05), (e * .24, 1.0, -.10)], .008, STEEL, METAL, 5) for e in (-1, 1)]; [b.ball((e * .24, 1.0, -.10), .018, BRASS, METAL, 6) for e in (-1, 1)]; b.ball((0, .58, -.05), .05, IRON, METAL, 8); [b.beam((e * .26, .03, .12), (e * .31, -.14, .16), .04, .04, WD, WOOD, b=.006) for e in (-1, 1)]; [b.beam((e * .26, .03, -.12), (e * .31, -.14, -.16), .04, .04, WD, WOOD, b=.006) for e in (-1, 1)]
@part("arcade")
def _(b):
    F, H = .22, 4.1
    with b.at(7.14, F, 0, ry=90):                                                                                      # east: a mosaic between two portholes
        X = clad(b, 10, H, 3); on(b, pixels, X[1], 2.34, PAD, .145, dict(p="#7a4ac0", c="#35d6e0", r="#ffc14d", k="#ffe6c4"), "#2b2350"); on(b, porthole, X[0], 2.34, .46, CYAN); on(b, porthole, X[2], 2.34, .46, "#ff6ec0"); tube_light(b, [(-4.55, 1.37, .20), (4.55, 1.37, .20)], CYAN); [tube_light(b, [(X[i] + math.sin(a) * .72, 2.34 + math.cos(a) * .72, .10) for a in np.linspace(0, TAU, 41)], c, .016) for i, c in ((0, "#ff6ec0"), (2, CYAN))]
        pipe(b, [(4.35, 3.95, .30), (4.35, .55, .30), (4.35, .30, .62)], .062, COPPER, [(4.35, 3.2, .30, 1), (4.35, 1.9, .30, 1), (4.35, .8, .30, 1)]); b.lathe((4.35, 3.95, .30), [(.062, 0), (.15, .14), (.15, .19), (.12, .19)], COPPER, METAL, 12)
    barrel(b, 8.02, 0, -4.35, .36, .95, True); crate(b, 8.15, 0, 3.0, .8, 12); crate(b, 8.1, 0, 2.02, .62, -20); crate(b, 8.16, .8, 2.9, .52, 34, "#b8743f"); old_tv(b, 8.1, .64, 2.0, 82, "#ff6ec0", .72)
    with b.at(-7.14, F, 0, ry=-90):                                                                                    # west: coin, heart and visitor
        X = clad(b, 10, H, 3); on(b, pixels, X[0], 2.34, HEART, .165, dict(r="#ff4a6a", w="#fff0f4"), "#2b2350"); on(b, pixels, X[1], 2.34, INV, .150, dict(a="#7fe06a"), "#2b2350"); on(b, pixels, X[2], 2.34, COIN, .175, dict(y="#ffd25e", o="#c9812f"), "#2b2350"); tube_light(b, [(-4.55, 1.37, .20), (4.55, 1.37, .20)], "#ff6ec0")
    with b.at(-8.05, 0, -2.6, ry=-90):                                                                                 # a bench made of a plank and two crates
        crate(b, -.8, 0, 0, .44, 4, lid=False); crate(b, .8, 0, 0, .44, -6, lid=False); [b.box((0, .475, -.13 + i * .2), (2.3, .06, .19), c, WOOD, .012) for i, c in enumerate(("#a8683f", "#96583a"))]
    with b.at(0, F, -5.14, ry=180):                                                                                    # north: the working side, with fans, pipes and a stores window
        X = clad(b, 14, H, 4); on(b, vent, X[0] - .55, 2.35, .84); on(b, vent, X[0] + .55, 2.35, .84); on(b, shutters, X[1], 2.32, 1.5, 1.35, TEAL); on(b, porthole, X[2], 2.34, .46, "#ffb35a"); on(b, vent, X[3] + .9, 2.45, .70); tube_light(b, [(-6.5, 1.37, .20), (6.5, 1.37, .20)], CYAN)
        pipe(b, [(X[0], 1.05, .34), (X[0], .78, .34), (X[2] + .9, .78, .34), (X[2] + .9, 3.1, .34), (X[3] + .9, 3.1, .34), (X[3] + .9, 2.95, .30)], .05, COPPER, [(x, .78, .34, 0) for x in (-4, -2.2, .6, 2.2)] + [(X[2] + .9, 1.9, .34, 1), (X[3], 3.1, .34, 0)]); b.lathe((-1.2, .78, .40), [(.012, 0), (.012, .10)], IRON, METAL, 6, rot=(90, 0, 0)); b.tube([(-1.2 + math.sin(a) * .11, .78 + math.cos(a) * .11, .50) for a in np.linspace(0, TAU, 17)], .016, WRED, PAINT, 6, caps=False); [b.box((-1.2, .78, .50), (.21, .018, .014), WRED, PAINT, .003, rot=(0, 0, a)) for a in (0, 90)]
        with b.at(X[3] - .85, 0, .16, rx=-9): [b.box((e * .24, 1.75, .30), (.06, 3.5, .09), WL, WOOD, .012) for e in (-1, 1)]; [b.lathe((-.24, .35 + i * .33, .30), [(.022, 0), (.022, .48)], "#c98752", WOOD, 8, rot=(0, 0, -90)) for i in range(10)]
    crate(b, -2.9, 0, -6.1, .85, 8); crate(b, -3.85, 0, -6.2, .7, -14); crate(b, -3.2, .85, -6.12, .56, 30, "#b8743f"); old_tv(b, -3.95, .76, -6.15, 172, CYAN, .78)
    with b.at(3.9, 0, -6.15, ry=14):                                                                                   # a drum of cable
        [b.lathe((0, .52, e * .26), [(.52, -.03), (.52, .03)], WL, WOOD, 24, rot=(90, 0, 0)) for e in (-1, 1)]; [b.lathe((0, .52, e * .293), [(.52, 0), (.001, .002)], "#a8683f", WOOD, 24, rot=(90 if e > 0 else -90, 0, 0)) for e in (-1, 1)]; [b.lathe((0, .52, e * .263), [(.52, 0), (.001, .002)], "#96583a", WOOD, 24, rot=(-90 if e > 0 else 90, 0, 0)) for e in (-1, 1)]; [b.tube([(math.sin(a) * R, .52 + math.cos(a) * R, -.2 + .4 * (i + .5) / 9) for a in np.linspace(0, TAU, 25)], .026, IRON if i % 3 else "#3b3c70", PAINT, 6, caps=False) for i, R in enumerate([.35] * 9)]; b.lathe((0, .52, -.33), [(.07, 0), (.07, .66)], IRON, METAL, 12, rot=(90, 0, 0)); [b.ball((math.sin(a) * .2, .52 + math.cos(a) * .2, .30), .022, IRON, METAL, 6) for a in np.linspace(0, TAU, 7)[:-1]]

# ---- SKILLS: the sides and the back of the workshop
@part("studio")
def _(b):
    F, H = .25, 3.7
    with b.at(0, F, -4.58, ry=180):                                                                                    # back: shutters, firewood under a lean-to, tools on pegs
        shutters(b, -2.55, 2.05, 1.35, 1.25, TEAL); porthole(b, 2.9, 2.25, .36, "#ffb35a")
        x0, x1 = -.9, 1.5                                                                                              # the wood store
        for x in (x0, x1): b.box((x, .75, .78), (.12, 1.5, .12), WD, WOOD, .016); b.beam((x, 1.52, .84), (x, 1.98, .04), .10, .12, WD, WOOD, b=.014)
        for j in range(4):
            t0_, t1_ = j / 4, (j + 1.25) / 4; x = x0 - .22
            while x < x1 + .22: w = min(b.r.uniform(.18, .30), x1 + .24 - x); b.beam((x + w / 2, 2.07 - .56 * t0_ + .02 * j % .03, .02 + .98 * t0_), (x + w / 2, 2.07 - .56 * t1_, .02 + .98 * min(t1_, 1.06)), w - .012, .03, b.r.choice((SL, SD, SW)), SLATE, b=.004, jitter=.14); x += w
        for j in range(7):
            n = 9 - j % 2
            for i in range(n):
                r = b.r.uniform(.095, .125); x = x0 + .16 + (i + .5 * (j % 2)) * (x1 - x0 - .3) / 8.6; y = .13 + j * .185; L = b.r.uniform(.50, .62); z = .16
                b.lathe((x, y, z), [(r, 0), (r, L)], b.r.choice(("#5b3546", "#6b4047")), BARK, 9, rot=(90, 0, 0)); b.lathe((x, y, z + L), [(r, 0), (r * .55, .003), (.001, .004)], b.r.choice(("#d9a06a", "#cf9460", "#e0ac78")), WOOD, 9, rot=(90, 0, 0))
        b.box(((x0 + x1) / 2, 0.0, .45), (x1 - x0 + .1, .06, .8), WD, WOOD, .012)
        b.box((-4.35, 1.95, .05), (1.0, .10, .06), WL, WOOD, .012)                                                     # spade, rake and saw
        for i, x in enumerate((-4.7, -4.35, -4.0)): b.lathe((x, 1.93, .08), [(.014, 0), (.014, .09)], WD, WOOD, 7, rot=(90, 0, 0)); i < 2 and b.tube([(x, 1.98, .14), (x + .01, .75, .14)], .018, "#c98752", WOOD, 8)
        b.plate([(-4.80, .78), (-4.60, .78), (-4.60, .52), (-4.70, .40), (-4.80, .52)], .018, STEEL, METAL); b.box((-4.34, .74, .14), (.34, .035, .03), IRON, METAL, .005); [b.box((-4.49 + i * .05, .67, .15), (.012, .12, .012), IRON, METAL, 0) for i in range(7)]
        with b.at(-4.0, 1.62, .12, rz=-78): b.plate([(-.34, .0), (.30, -.05), (.30, .05), (-.34, .10)], .010, STEEL, METAL); b.soft((.38, .0, 0), (.17, .17, .035), .03, "#c98752", WOOD, n=3)
        with b.at(4.05, .0, .10): [b.box((x, 1.35, .02), (.035, 2.5, .03), WL, WOOD, .005) for x in (-.5, -.25, 0, .25, .5)]; [b.box((0, .25 + i * .36, .04), (1.14, .03, .025), WL, WOOD, .004) for i in range(7)]; leafy(b, 0, .0, .05, 1.1, 2.5, 190, berries="#ffb04e")
        for x in (-3.4, 2.1): lamp(b, x, 2.45, .36, 1.1); b.tube([(x, 2.55, .02), (x, 2.90, .04), (x, 3.02, .2), (x, 2.95, .35), (x, 2.84, .36)], .016, IRON, METAL, 6); b.box((x, 2.66, .02), (.09, .34, .03), IRON, METAL, .008)
        pipe(b, [(4.75, 3.5, .22), (4.75, .5, .22), (4.75, .22, .5)], .06, COPPER, [(4.75, 2.6, .22, 1), (4.75, 1.3, .22, 1)])
    barrel(b, -5.35, .24, -5.0, .30, .85, True)
    with b.at(5.36, F, 0, ry=90):                                                                                      # east: flower box and a striped awning over the desk window, a rack of boards
        planter(b, 1.65, 1.02, .16, 2.7); stripes = ("#e9cfae", "#c9413f")
        for i in range(12): x = .18 + i * .2667; b.beam((x + .133, 2.68, .03), (x + .133, 2.36, .72), .262, .02, stripes[i % 2], CLOTH, b=0, jitter=.03); b.box((x + .133, 2.305, .722), (.258, .11, .012), stripes[i % 2], CLOTH, .005, jitter=.03)
        b.lathe((.14, 2.66, .05), [(.05, 0), (.05, 3.28)], WL, WOOD, 10, rot=(0, 0, -90)); [b.beam((x, 2.1, .03), (x, 2.38, .68), .03, .03, IRON, METAL, b=.004) for x in (.22, 3.34)]
        with b.at(-2.45, 0, .10): [b.box((x, 1.3, .02), (.035, 2.6, .03), WL, WOOD, .005) for x in (-.75, -.45, -.15, .15, .45, .75)]; [b.box((0, .25 + i * .40, .04), (1.6, .03, .025), WL, WOOD, .004) for i in range(6)]; leafy(b, -.1, .0, .05, 1.5, 2.55, 260, ("#136a5f", "#58c48f"), berries="#ff8bc6")
        pipe(b, [(-4.0, 3.5, .22), (-4.0, .5, .22), (-4.0, .22, .5)], .055, COPPER, [(-4.0, 2.6, .22, 1), (-4.0, 1.2, .22, 1)])
    with b.at(6.35, .0, 2.7, ry=90): [b.box((e * .62, .22, 0), (.10, .44, .38), WD, WOOD, .014) for e in (-1, 1)]; [b.box((0, .47, -.13 + i * .13), (1.6, .05, .12), c, WOOD, .012) for i, c in enumerate(("#a8683f", "#96583a", "#b2734a"))]; b.soft((.35, .56, 0), (.26, .13, .2), .03, WRED, PAINT, n=3); b.tube([(.26, .62, 0), (.28, .70, 0), (.42, .70, 0), (.44, .62, 0)], .01, IRON, METAL, 6)
    with b.at(-5.36, F, 0, ry=-90):                                                                                    # west: a long box under the studio window, a climber beside it
        planter(b, 1.05, .66, .16, 4.5, ("#ffc14d", "#ff8a5c", "#ff8bc6"))
        with b.at(-2.9, 0, .10): [b.box((x, 1.45, .02), (.035, 2.9, .03), WL, WOOD, .005) for x in (-.6, -.3, 0, .3, .6)]; [b.box((0, .25 + i * .42, .04), (1.34, .03, .025), WL, WOOD, .004) for i in range(7)]; leafy(b, 0, .0, .05, 1.3, 2.9, 250, ("#7a2440", "#e8607a"))
        pipe(b, [(-4.05, 3.5, .22), (-4.05, .5, .22), (-4.05, .22, .5)], .055, COPPER, [(-4.05, 2.6, .22, 1), (-4.05, 1.2, .22, 1)])

# ---- ACHIEVEMENTS: timber frame, lattice and long banners on the sides and the back
@part("hall")
def _(b):
    def side(L, cuts, banners):
        H = 4.4; z = .06; b.box((0, .42, z + .02), (L - .5, .13, .18), "#c98752", WOOD, .018); b.box((0, 1.16, z + .02), (L - .5, .10, .15), "#c98752", WOOD, .014); b.box((0, H - .78, z + .03), (L - .5, .17, .20), WRED, WOOD, .02); lattice(b, -L / 2 + .3, L / 2 - .3, H - .69, H - .30, .17, "#c98752", z + .02)
        for x in cuts: post(b, x, .0, H - .2, .19, WRED, z + .04); b.box((x, H - .92, z + .05), (.26, .09, .25), BRASS, METAL, .01)
        for x0, x1 in zip([-L / 2 + .2, *cuts], [*cuts, L / 2 - .2]):                                                      # panelled dado
            x0, x1 = x0 + .12, x1 - .12; boards(b, x0, x1, .49, 1.10, ("#8f3640", "#7d2f3e", "#9c3a3c"), .30, z - .02, .04); b.box(((x0 + x1) / 2, .80, z + .01), (x1 - x0 - .24, .34, .03), "#a8453f", WOOD, .014)
        for i, c in banners.items():
            x = i; W, top, bot = .74, H - .98, 1.45; P = []
            for t in np.linspace(0, 1, 9):
                for s in np.linspace(-.5, .5, 6): P.append((x + s * W * (1 - .05 * math.sin(t * math.pi)), top + (bot - top) * t - (.17 * (.5 - abs(s)) * 2 if t == 1 else 0), z + .10 + .035 * math.sin(s * 9 + t * 4 + i) * t))
            P = np.array(P); Fc = [(j * 6 + k + 6, j * 6 + k + 7, j * 6 + k + 1, j * 6 + k) for j in range(8) for k in range(5)]; N_ = np.zeros_like(P)
            for f in Fc: N_[list(f)] += np.cross(P[f[1]] - P[f[0]], P[f[3]] - P[f[0]])
            C_ = np.array([lin(c) * (1.15 if abs(s) < .4 else 2.0) if abs(s) < .42 else lin("#e0a848") for t in np.linspace(0, 1, 9) for s in np.linspace(-.5, .5, 6)]); b.add(P, N_, P[:, :2], C_, CLOTH, Fc); b.lathe((x - W / 2 - .09, top + .02, z + .11), [(.001, -.03), (.035, -.02), (.02, .0), (.02, W + .18), (.035, W + .20), (.001, W + .21)], BRASS, METAL, 10, rot=(0, 0, -90)); [b.tube([(x + e * W * .4, top + .03, z + .11), (x, top + .22, z + .05)], .006, IRON, METAL, 4) for e in (-1, 1)]; b.ball((x, top + .22, z + .05), .025, BRASS, METAL, 8)
            b.lathe((x, (top + bot) / 2 + .1, z + .15), [(.17, 0), (.17, .012), (.13, .02), (.12, .012), (.001, .014)], "#e0a848", METAL, 20, rot=(90, 0, 0)); [b.box((x, (top + bot) / 2 + .1, z + .172), (.035, .17, .012), "#fff0c9", GLAZE, .004, rot=(0, 0, a)) for a in (0, 60, 120)]
    with b.at(6.56, .45, 0, ry=90): side(10, (-3.85, -1.15, 1.15, 3.85), {0: "#8f2f4a"})
    with b.at(-6.56, .45, 0, ry=-90): side(10, (-3.85, -1.15, 1.15, 3.85), {0: "#256f78"})
    with b.at(0, .45, -5.06, ry=180): side(13, (-5.85, -3.55, 3.55, 5.85), {}); [(porthole(b, x, 2.62, .46, "#ffb35a"), planter(b, x, 1.52, .17, 1.75)) for x in (-4.7, 4.7)]; pixels(b, 0, 2.42, CUP, .15, dict(y="#ffd25e", o="#c9812f", w="#fff3cf", b="#8a4f38"), "#3a1f3c")

# ---- the lab: a copper dome with a slit, and a real telescope in it
@part("lab")
def _(b):
    with b.at(-5.6, .1, -5.6, ry=math.degrees(.5)):
        R, y0 = 1.22, 4.62; b.lathe((0, 4.0, 0), [(1.10, 0), (1.10, .10), (1.16, .14), (1.16, .52), (1.34, .58), (1.34, .66), (1.27, .70)], "#a08fae", STONE, 32); b.lathe((0, 4.0, 0), [(1.345, .585), (1.36, .62), (1.345, .655)], BRASS, METAL, 32)
        for i in range(8):
            with b.at(0, 4.34, 0, ry=i * 45 + 22.5): b.box((0, 0, 1.15), (.34, .22, .06), WD, WOOD, .012); b.box((0, 0, 1.17), (.26, .14, .05), "#ffb35a", PAINT, 0, jitter=0, **G); b.box((0, 0, 1.19), (.02, .15, .03), WD, WOOD, .003)
        n, m = 24, 9; slit = lambda a: abs(((a - 0 + math.pi) % TAU) - math.pi) < .30                                     # the slit looks to +z; ribs every 15 degrees, sheets between them
        for i in range(n):
            a0, a1 = (i - .5) / n * TAU, (i + .5) / n * TAU
            if slit((a0 + a1) / 2): continue
            tone = b.r.choice(("#2f8f8c", "#37a39a", "#2a7f84", "#3a9a8c"))
            for j in range(m):
                p0, p1 = j / m * 1.5, (j + 1.02) / m * 1.5; V = [(math.sin(a) * math.cos(p) * (R + d), y0 + math.sin(p) * (R + d) * 1.02, math.cos(a) * math.cos(p) * (R + d)) for a, p, d in ((a0, p0, .012), (a1, p0, .012), (a1, p1, 0), (a0, p1, 0))]; N_ = [unit((v[0], v[1] - y0, v[2])) for v in V]; b.add(V, N_, [(k * .3, p * R) for k, p in ((i, p0), (i + 1, p0), (i + 1, p1), (i, p1))], lin(tone) * b.r.uniform(.88, 1.14), METAL, [(0, 1, 2, 3)])
            b.tube([(math.sin(a1) * math.cos(p) * (R + .012), y0 + math.sin(p) * (R + .012) * 1.02, math.cos(a1) * math.cos(p) * (R + .012)) for p in np.linspace(0, 1.45, 12)], .013, "#5fc4b4", METAL, 5, caps=False)
        for e in (-1, 1):                                                                                              # the frame of the slit and its two sliding shutters
            b.tube([(e * .36, y0 + math.sin(p) * (R + .03), math.cos(p) * (R + .03)) for p in np.linspace(-.02, 1.75, 16)], .045, BRASS, METAL, 8)
            for j in range(8): p0, p1 = .05 + j * .19, .05 + (j + .96) * .19; V = [(e * x_, y0 + math.sin(p) * (R + .05), math.cos(p) * (R + .05)) for x_, p in ((.40, p0), (.74, p0), (.74, p1), (.40, p1))]; V = V if e > 0 else V[::-1]; b.add(V, [unit((0, v[1] - y0, v[2])) for v in V], [(v[0], v[1]) for v in V], "#c98a42", METAL, [(0, 1, 2, 3)], jitter=.08)
            b.tube([(e * .76, y0 + math.sin(p) * (R + .04), math.cos(p) * (R + .04)) for p in np.linspace(.03, 1.58, 14)], .022, BRASS, METAL, 6)
        b.lathe((0, y0 - .02, 0), [(R - .06, 0), (.001, .01)], "#2b2a4f", PAINT, 28); b.lathe((0, y0 + R + .0, -.0), [(.34, -.08), (.30, .03), (.12, .08), (.10, .20), (.14, .24), (.05, .30), (.02, .52), (.001, .54)], BRASS, METAL, 18)
        inner = [(math.sin(a) * math.cos(p) * (R - .03), y0 + math.sin(p) * (R - .03), math.cos(a) * math.cos(p) * (R - .03)) for p in np.linspace(0, 1.5, 7) for a in np.linspace(.3, TAU - .3, 19)]; b.add(inner, [-unit((v[0], v[1] - y0, v[2])) for v in inner], [(v[0], v[1]) for v in inner], "#3b3c70", PAINT, [(j * 19 + i + 1, j * 19 + i, j * 19 + i + 19, j * 19 + i + 20) for j in range(6) for i in range(18)])
        with b.at(0, y0 + .50, .30, rx=-38):                                                                           # telescope: stepped tube, rings, finder, hood
            b.lathe((0, 0, -.55), [(.001, 0), (.10, 0), (.10, .18), (.19, .20), (.19, .85), (.205, .86), (.205, .92), (.19, .93), (.19, 1.45), (.235, 1.50), (.235, 1.86), (.215, 1.87), (.205, 1.72), (.001, 1.70)], "#47496f", METAL, 24, rot=(90, 0, 0), cols=[None] * 5 + [BRASS, BRASS] + [None] * 2 + [BRASS] + [None] * 2 + ["#35d6e0", "#35d6e0"]); [b.lathe((0, 0, z_), [(.212, -.03), (.212, .03)], BRASS, METAL, 24, rot=(90, 0, 0)) for z_ in (-.15, .55, .92)]; b.lathe((.0, .26, -.1), [(.035, 0), (.035, .5), (.05, .52), (.05, .66), (.001, .65)], BRASS, METAL, 12, rot=(90, 0, 0)); [b.box((0, .215, z_), (.03, .07, .04), IRON, METAL, .006) for z_ in (.0, .3)]
        for i in range(16): a = (i + .5) / 16 * TAU; b.ball((math.sin(a) * 1.28, 4.685, math.cos(a) * 1.28), .022, BRASS, METAL, 6)

# ---- the ticket booth's canopy: cloth between ribs, a scalloped hem and a pennant
@part("wheel")
def _(b):
    with b.at(-5.1, 2.5, 5.0, ry=math.degrees(.6)):
        n, R = 12, 1.45; cols = ("#ffe6c4", "#d2483f")
        for i in range(n):
            a0, a1 = i / n * TAU, (i + 1) / n * TAU; V, N_, U, F = [], [], [], []; c = lin(cols[i % 2])
            for j, t in enumerate(np.linspace(0, 1, 7)):
                for k, s in enumerate(np.linspace(0, 1, 5)): a = a0 + (a1 - a0) * s; r = .06 + (R - .06) * t; y = 1.06 - 1.0 * t ** .74 - .05 * math.sin(s * math.pi) * t; V.append((math.cos(a) * r, y, math.sin(a) * r)); N_.append(unit((math.cos(a) * .7 + .35 * math.cos(a) * 0, 1, math.sin(a) * .7)) + .35 * (s - .5) * np.array((-math.sin(a), 0, math.cos(a)))); U.append((s * 1.6, t * 3.4))
            for j in range(6):
                for k in range(4): F.append((j * 5 + k, j * 5 + k + 1, (j + 1) * 5 + k + 1, (j + 1) * 5 + k))
            b.add(V, N_, U, c, CLOTH, F, jitter=.02); b.add(np.array(V) - (0, .018, 0), -np.array(N_), U, c * .55, CLOTH, [f[::-1] for f in F]); H = []                    # inside of the cloth, darker
            for k, s in enumerate(np.linspace(0, 1, 9)): a = a0 + (a1 - a0) * s; H += [(math.cos(a) * R, .06 - .05 * math.sin(s * math.pi), math.sin(a) * R), (math.cos(a) * (R + .015), -.12 - .13 * math.sin(s * math.pi), math.sin(a) * (R + .015))]
            o = [(math.cos((a0 + a1) / 2), 0, math.sin((a0 + a1) / 2))] * 18; q = [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(8)]; U = [(k // 2 * .2, k % 2 * .45) for k in range(18)]; C2 = np.array([c if k % 2 == 0 else lin(cols[(i + 1) % 2]) * .9 for k in range(18)]); b.add(H, o, U, C2, CLOTH, q); b.add(H, [-np.array(x) for x in o], U, C2 * .6, CLOTH, [f[::-1] for f in q])
            b.tube([(math.cos(a0) * (.06 + (R - .06) * t), 1.075 - 1.0 * t ** .74, math.sin(a0) * (.06 + (R - .06) * t)) for t in np.linspace(0, 1, 8)], .012, "#a33c35", CLOTH, 5, caps=False); b.ball((math.cos(a0) * (R + .01), .055, math.sin(a0) * (R + .01)), .035, BRASS, METAL, 8)
        b.lathe((0, 1.02, 0), [(.13, 0), (.13, .05), (.06, .08), (.05, .14), (.11, .22), (.11, .28), (.03, .38), (.014, .42), (.014, 1.05), (.001, 1.06)], BRASS, METAL, 16); P = [(t * .46, 2.0 - .11 * (1 - t) - 0 + .03 * math.sin(t * 5), .03 * math.sin(t * 7)) for t in np.linspace(0, 1, 6)] + [(t * .46, 1.78 + .11 * (0) + .0 + .11 * t + .03 * math.sin(t * 5), .03 * math.sin(t * 7)) for t in np.linspace(0, 1, 6)]; f = [(k + 6, k + 7, k + 1, k) for k in range(5)]; b.add(P, [(0, 0, 1)] * 12, [(0, 0)] * 12, "#ffc14d", CLOTH, f); b.add(P, [(0, 0, -1)] * 12, [(0, 0)] * 12, "#ffc14d", CLOTH, [x[::-1] for x in f])
        with b.at(0, -2.4, 0):                                                                                         # counter: mouldings, ticket roll, bell, turned posts
            [b.box((0, y, .735), (1.78, h, .05), "#ffe6c4", PAINT, .014) for y, h in ((.07, .13), (.99, .08))]; [b.lathe((x * .76, 1.14, z * .6), [(.085, 0), (.085, .06), (.05, .10), (.065, .22), (.045, .34), (.045, .95), (.065, 1.05), (.05, 1.12), (.085, 1.18), (.085, 1.26)], "#ffe6c4", PAINT, 12) for x in (-1, 1) for z in (-1, 1)]
            b.lathe((-.45, 1.155, .50), [(.13, 0), (.14, .03), (.05, .04)], IRON, METAL, 16); b.lathe((-.45, 1.19, .50), [(.11, 0), (.11, .10), (.035, .10), (.035, .02)], "#ffc14d", CLOTH, 20); b.beam((-.35, 1.21, .56), (-.28, 1.16, .86), .08, .004, "#ffc14d", CLOTH, b=0); b.lathe((.48, 1.155, .55), [(.085, 0), (.085, .02), (.075, .03), (.072, .05), (.045, .085), (.012, .10), (.014, .12), (.001, .13)], BRASS, METAL, 16); b.soft((.1, 1.19, .42), (.34, .08, .24), .03, WD, WOOD, n=3)

# ---- the climb: the six torn-off bits of island, each with its own shape, on exactly the ground the collider gives
@part("climb")
def _(b):
    for k, s in enumerate(STEPS):
        w, d = s["w"] / 2 + .07, s["d"] / 2 + .07; a = np.linspace(0, TAU, 720, endpoint=False); e = 4.2; r = 1 / ((np.abs(np.cos(a)) / w) ** e + (np.abs(np.sin(a)) / d) ** e) ** (1 / e) * (1 + .018 * n3(np.cos(a) * 3 + k * 9, np.sin(a) * 3, a * 0 + 3)); top = lambda a_, q: np.zeros_like(np.asarray(a_, float)); dep = 1.5 + .55 * ((k * 7) % 5) / 4
        V, N_, U, col, F, flip = body(f"rock{k}", r, top, dep, 620, 20 + k * 3, 4, 120, 46); F = np.where(flip.reshape(-1, 3)[:, :1], F[:, ::-1], F); V2, N2, U2, C2, F2 = ground(r, top, 40, 4, None, k); p = Plant(k + 5); roots(p, r, top, 15, dep * 1.5, k + 2)
        with b.at(s["x"], s["y"], s["z"], ry=math.degrees(s["ry"])):
            b.add(V, N_, np.array(U), col * 1.1, STONE, [tuple(f) for f in F]); b.add(V2, N2, U2, C2, LEAF, F2); g = p.w; b.add(g["v"], g["n"], g["u"], np.array(g["c"]), BARK, g["f"])
            for i in range(118):
                q = b.r.random() * TAU; R_ = float(np.interp(q / TAU * 720, np.arange(720), r)); u = b.r.uniform(.90, 1.0) if i < 42 else b.r.random() ** .5 * .88; tuft(b, math.cos(q) * R_ * u, -.02, math.sin(q) * R_ * u, b.r.uniform(.10, .24) * (1 if i < 42 else .5), 6 if i < 42 else 4, ("#0d6a66", b.r.choice(("#56d3b4", "#3fb59c", "#8fd08a"))))
            for i in range(3): q = b.r.random() * TAU; R_ = float(np.interp(q / TAU * 720, np.arange(720), r)) * .88; x, z = math.cos(q) * R_, math.sin(q) * R_; h = b.r.uniform(.14, .24); b.tube([(x, -.02, z), (x + .01, h, z)], .008, "#2f8f6a", LEAF, 4); b.ball((x + .01, h + .01, z), (.035, .02, .035), b.r.choice(("#ffc14d", "#ff8bc6", "#ffe6c4")), LEAF, 8)

bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in ENV.objects]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, globals().get("FILE", "places.glb")), export_format="GLB", use_selection=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_image_format="NONE")
print("done", round(time.time() - t0, 1), "s")
