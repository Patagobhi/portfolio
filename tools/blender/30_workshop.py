"""The workshop (Skills). Modelled after the reference picture: timber hall with trusses, big west windows, tree in a stone planter, tabletop level, robot, easel, desk, round rug, red armchair.
Web axes, metres, the origin is the middle of the floor, the door is at +z. Exports _export/workshop.glb; the light is baked by 31_workshop_light.py. Run with ROOT defined."""
import os, sys; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit, joinery, plants; [importlib.reload(m) for m in (simkit, joinery, plants)]; from simkit import *; from joinery import *; from plants import Plant, fern, curve
from plants import unit as punit
OUT = os.path.join(ROOT, "blender-projects", "_export"); FLOOR = .25
X, Z, EAVE, RIDGE = 4.93, 4.13, 3.72, 5.75                                                          # inner faces of the walls, height of the eaves and of the ridge
OAK, OAKL, OAKD, BOARD, DARK, PLASTER = "#8f5734", "#b07446", "#643b27", "#8d4c27", "#4a2a20", "#7f6e60"
b = Build(5); b.baking = True; pl = Plant(5); R = random.Random(9)
slope = lambda x: RIDGE - (RIDGE - EAVE) * abs(x) / X

FLOORP = ("floor", lambda p: (p[0], p[2])); WALLP = {"back": ("back", lambda p: (p[0], p[1])), "front": ("front", lambda p: (p[0], p[1])), "west": ("west", lambda p: (p[2], p[1])), "east": ("east", lambda p: (p[2], p[1]))}; WP = WALLP["back"]
# ---- floor: boards along x, staggered joints, two nails at each end ----------------------------------------------------------
n = 36; w = 2 * Z / n
for i in range(n):
    x = -X - R.uniform(0, 1.8); z = -Z + (i + .5) * w
    while x < X:
        L = R.uniform(1.9, 3.3); x0, x1 = max(-X, x), min(X, x + L - .004); x += L
        if x1 - x0 < .05: continue
        b.box(((x0 + x1) / 2, -.02 + R.uniform(-.0012, .0012), z), (x1 - x0, .04, w - .005), R.choice(("#955d3b", "#8a5434", "#a26a45", "#814c30", "#9c633f")), b=.004, skip=("-y",), jitter=.10, plane=FLOORP, dens=1.25)
        for e in (x0 + .06, x1 - .06):
            for q in (-.28, .28): b.lathe((e, .0005, z + q * w), [(.0055, 0), (.0001, .0014)], "#3a2a2c", METAL, n=5)
# ---- walls: dark boarding below, plaster between the posts, boards in the gables ------------------------------------------------
WIN = dict(z0=-1.35, z1=3.45, y0=.98, y1=3.16)
def dado(L):
    """Boarding along +x for L metres, facing +z."""
    k = max(1, round(L / .30)); q = L / k
    for i in range(k): b.box(((i + .5) * q, .46, .012), (q - .006, .80, .024), R.choice(("#6a4130", "#5f3a2c", "#744834")), b=.005, grain=1, skip=("-z",), plane=WP)
    b.box((L / 2, .065, .03), (L, .13, .05), OAKD, b=.01, skip=("-z", "-y")); b.box((L / 2, .90, .035), (L, .075, .07), OAK, b=.012, skip=("-z",))
def plaster(x0, x1, y0, y1): b.box(((x0 + x1) / 2, (y0 + y1) / 2, -.03), (x1 - x0, y1 - y0, .06), PLASTER, PAINT, b=.0, jitter=.0, skip=("-z", "+x", "-x", "+y", "-y"), plane=WP)
def gable(x0=-X, x1=X):
    k = 34
    for i in range(k): xa, xb = -X + i * 2 * X / k, -X + (i + 1) * 2 * X / k; h = min(slope(xa), slope(xb)) + .05; b.box(((xa + xb) / 2, (3.46 + h) / 2, .01), (xb - xa - .006, h - 3.46, .03), R.choice(("#7a5240", "#6f4938", "#845a45")), b=.005, grain=1, skip=("-z", "+y"), plane=WP)
    b.box((0, 3.44, .07), (2 * X, .26, .16), OAK, b=.018, skip=("-z",)); b.box((0, EAVE + .03, .05), (2 * X, .05, .1), OAKD, b=.01, skip=("-z",))
post = lambda x, h=EAVE, s_=.26: (b.box((x, h / 2, .07), (s_, h, .20), OAK, b=.02, grain=1, skip=("-z", "-y")), b.box((x, .11, .085), (s_ + .06, .22, .23), OAKD, b=.018, skip=("-z", "-y")))
with b.at(0, 0, -Z):                                                                                 # back
    plaster(-X, X, .9, 3.4); gable(); [post(x) for x in (-X + .10, -2.98, 2.9, X - .10)]
    with b.at(-X): dado(2 * X)
WP = WALLP["front"]
with b.at(0, 0, Z, ry=180):                                                                          # front, with the door (2.1 x 2.65) and two small windows
    D, H_ = 1.05, 2.65
    for e in (-1, 1):
        xs = sorted((e * 2.25, e * X)); x_in = sorted((e * D, e * 2.25)); plaster(*x_in, .9, 3.4); plaster(*sorted((e * 2.25, e * 4.05)), .9, .98); plaster(*sorted((e * 2.25, e * 4.05)), 2.38, 3.4); plaster(*sorted((e * 4.05, e * X)), .9, 3.4)
        with b.at(min(e * D, e * X)): dado(X - D)
        b.box((e * (D + .11), H_ / 2, .06), (.22, H_, .16), OAKL, b=.02, grain=1, skip=("-z",)); post(e * (X - .10)); post(e * 2.14, s_=.18)
        for y_, q in ((.98, 1), (2.38, -1)): b.box((e * 3.15, y_ + q * .05, .03), (1.8, .11, .17), OAK, b=.012)
        for x_ in (2.25, 4.05): b.box((e * (x_ + (.05 if x_ < 3 else -.05)), 1.68, .03), (.1, 1.4, .15), OAK, b=.012, grain=1)
        for x_ in (2.85, 3.45): b.box((e * x_, 1.68, .0), (.045, 1.3, .06), OAKD, b=.006, grain=1)
        b.box((e * 3.15, 1.70, .0), (1.7, .045, .06), OAKD, b=.006); b.box((e * 3.15, 1.68, -.045), (1.72, 1.34, .006), "#ffffff", PAINT, b=.001, group="pane", jitter=0)
    plaster(-D, D, H_, 3.4); b.box((0, H_ + .12, .07), (2 * D + .5, .24, .18), OAKL, b=.02, skip=("-z",)); gable()
WP = WALLP["west"]
with b.at(-X, 0, 0, ry=90):                                                                          # west: three tall bays of window. Along this wall local x runs toward the back, so z = -x
    a0, a1, y0, y1 = -WIN["z1"], -WIN["z0"], WIN["y0"], WIN["y1"]; plaster(-Z, a0, .9, EAVE); plaster(a1, Z, .9, EAVE); plaster(a0, a1, y1, EAVE)
    with b.at(-Z): dado(2 * Z)
    b.box(((a0 + a1) / 2, y0 - .05, .10), (a1 - a0 + .34, .09, .34), OAKL, b=.018); b.box(((a0 + a1) / 2, y1 + .10, .06), (a1 - a0 + .3, .22, .22), OAK, b=.02); q = (a1 - a0) / 3
    for i in range(4): b.box((a0 + i * q, (y0 + y1) / 2, .035), (.16, y1 - y0, .22), OAK, b=.016, grain=1)
    for i in range(3):
        c = a0 + (i + .5) * q; iw = q - .16
        for e in (-1, 1): b.box((c + e * (iw / 2 - .03), (y0 + y1) / 2, .0), (.06, y1 - y0, .09), OAKL, b=.008, grain=1)
        for y_ in (y0 + .03, y1 - .03): b.box((c, y_, .0), (iw, .06, .09), OAKL, b=.008)
        b.box((c, (y0 + y1) / 2, .0), (.05, y1 - y0, .07), OAKL, b=.007, grain=1)
        for t in (1 / 3, 2 / 3): b.box((c, y0 + (y1 - y0) * t, .0), (iw, .045, .065), OAKL, b=.007)
        b.box((c, (y0 + y1) / 2, -.035), (iw - .02, y1 - y0 - .02, .005), "#ffffff", PAINT, b=.001, group="pane", jitter=0)
    [post(x) for x in (-Z + .10, Z - .10, a1 + .22, a0 - .22)]; b.box((0, EAVE - .02, .08), (2 * Z, .20, .18), OAK, b=.02, skip=("-z",))
WP = WALLP["east"]
with b.at(X, 0, 0, ry=-90):                                                                          # east: a low window with paper blinds over the desk (local x = z)
    c, ww, y0, y1 = -1.65, 2.9, 1.34, 2.14; plaster(-Z, c - ww / 2, .9, EAVE); plaster(c + ww / 2, Z, .9, EAVE); plaster(c - ww / 2, c + ww / 2, y1, EAVE); plaster(c - ww / 2, c + ww / 2, .9, y0)
    with b.at(-Z): dado(2 * Z)
    for y_ in (y0, y1): b.box((c, y_, .05), (ww + .22, .11, .18), OAK, b=.014)
    for i in range(5): b.box((c - ww / 2 + i * ww / 4, (y0 + y1) / 2, .03), (.075, y1 - y0, .10), OAK, b=.010, grain=1)
    b.box((c, (y0 + y1) / 2, .02), (ww, .03, .05), OAKD, b=.005)
    for i in range(10): b.box((c, y0 + .09 + i * .072, -.012), (ww - .02, .070, .010), (.95, .34, .10), PAINT, b=.003, group="glow", jitter=.05)
    [post(x) for x in (-Z + .10, Z - .10, .25)]; b.box((0, EAVE - .02, .08), (2 * Z, .20, .18), OAK, b=.02, skip=("-z",))
# ---- roof: boards, rafters, purlins and three trusses -------------------------------------------------------------------------
for e in (-1, 1):
    L = math.hypot(X, RIDGE - EAVE); d = np.array((-e * X, RIDGE - EAVE, 0)) / L; nrm = np.array((-e * (RIDGE - EAVE), -X, 0)) / L; k = 17
    for i in range(k): c = np.array((e * X, EAVE, 0)) + d * (i + .5) * L / k - nrm * .05; b.beam(c - (0, 0, Z), c + (0, 0, Z), L / k - .008, .03, R.choice(("#6e412b", "#633a27", "#784830")), up=nrm, b=.005, skip=("-y",), plane=(f"roof{e}", lambda p: (p[2], abs(p[0]) * 1.08)), dens=.5)
    for z in np.linspace(-Z + .12, Z - .12, 9): p0 = np.array((e * X, EAVE - .02, z)); b.beam(p0 + nrm * .03, p0 + d * L + nrm * .03, .10, .15, OAKD, up=nrm, b=.012)
    for t in (.36, .70): c = np.array((e * X, EAVE, 0)) + d * t * L + nrm * .17; b.beam(c - (0, 0, Z), c + (0, 0, Z), .17, .19, OAK, up=nrm, b=.018)
b.beam((0, RIDGE - .18, -Z), (0, RIDGE - .18, Z), .18, .26, OAKD, b=.018)
for z in (-.28, 2.72):
    b.beam((-X, 3.74, z), (X, 3.74, z), .24, .30, OAK, b=.026, jitter=.04); b.beam((0, 3.85, z), (0, RIDGE - .2, z), .22, .22, OAK, up=(0, 0, 1), b=.02)
    for e in (-1, 1):
        b.beam((e * (X - .05), 3.84, z), (e * .08, RIDGE - .24, z), .22, .24, OAK, b=.022); b.beam((e * .12, 4.10, z), (e * 2.05, slope(2.05) - .22, z), .17, .17, OAK, b=.016); b.beam((e * (X - .06), 2.86, z), (e * (X - .92), 3.66, z), .17, .19, OAK, b=.018)
        b.box((e * .22, 3.95, z + .125), (.05, .05, .02), "#3a3038", METAL, b=.006); b.box((e * (X - .5), 3.74, z + .128), (.34, .15, .012), "#3a3038", METAL, b=.003)
        for q in (-.11, .11): b.lathe((e * (X - .5) + q, 3.74, z + .134), [(.02, 0), (.018, .01), (.001, .016)], "#50454c", METAL, n=6, rot=(90, 0, 0))
# ---- lanterns on chains ------------------------------------------------------------------------------------------------------------
LAMPS = [(-2.45, 2.62, 1.15), (-1.50, 2.55, -.55), (2.35, 2.60, -1.55), (3.35, 2.72, 1.05)]
def lantern(x, y, z, k=1.0):
    top = slope(x) - .3
    with b.at(x, y, z, k=k):
        iron = "#25232f"; b.lathe((0, -.235, 0), [(.0, 0), (.06, 0), (.07, -.01), (.03, -.03), (.02, -.055), (.0, -.06)][::-1], iron, METAL, n=6); b.lathe((0, -.235, 0), [(.155, 0), (.165, .014), (.165, .034), (.14, .05)], iron, METAL, n=6, sharp=20); b.lathe((0, -.235, 0), [(0, 0), (.155, 0)][::-1], iron, METAL, n=6)
        for i in range(6): a = i / 6 * TAU; b.beam((math.sin(a) * .142, -.19, math.cos(a) * .142), (math.sin(a) * .150, .10, math.cos(a) * .150), .018, .018, iron, METAL, b=.003); a2 = a + TAU / 12; rr = .124; b.beam((math.sin(a2) * rr, -.185, math.cos(a2) * rr), (math.sin(a2) * rr, .10, math.cos(a2) * rr), .008, .008, iron, METAL, b=.002)
        b.lathe((0, 0, 0), [(.128, -.185), (.128, -.045)], (1., .60, .20), PAINT, n=6, sharp=10, group="lamp"); b.lathe((0, 0, 0), [(.128, -.045), (.134, .095)], (1., .60, .20), PAINT, n=6, sharp=10, group="lamp")
        b.lathe((0, 0, 0), [(.137, -.05), (.137, -.038)], iron, METAL, n=6); b.lathe((0, .095, 0), [(.0, 0), (.172, 0), (.180, .012), (.172, .030), (.095, .088), (.085, .10), (.085, .118), (.060, .125), (.050, .165), (.022, .178), (.0, .18)], iron, METAL, n=6, sharp=22); b.ball((0, .29, 0), .022, iron, METAL, n=8)
        b.tube([(0, .31 + .035 * math.sin(t), 0) if False else (.03 * math.cos(t), .335 + .03 * math.sin(t), 0) for t in np.linspace(0, TAU, 11)], .007, iron, n=5, caps=False)
    y0 = y + .36 * k; links = int((top - y0) / .052)
    for i in range(links):
        with b.at(x, y0 + .03 + i * .052, z, ry=90 * (i % 2)): b.tube([(.014 * math.cos(t), .034 * math.sin(t), 0) for t in np.linspace(0, TAU, 9)], .0055, "#2c2a36", n=4, caps=False)
    b.box((x, top + .02, z), (.12, .03, .12), "#25232f", METAL, b=.006)
for L_ in LAMPS: lantern(*L_, k=1.12)
# ---- the tree in its planter ---------------------------------------------------------------------------------------------------------
TX, TZ, TR = .38, -2.50, 1.46
for lay, (y, h, r_, n_) in enumerate(((.0, .14, TR + .10, 22), (.145, .15, TR, 20), (.30, .07, TR + .05, 16))):
    for i in range(n_):
        a0, a1 = (i + .5 * (lay % 2)) / n_ * TAU, (i + 1 + .5 * (lay % 2)) / n_ * TAU; am = (a0 + a1) / 2; wd = .24 if lay < 2 else .30; W_ = (r_) * (a1 - a0) - .012
        b.box((TX + math.sin(am) * (r_ - wd / 2), y + h / 2, TZ + math.cos(am) * (r_ - wd / 2)), (W_, h - .006, wd), R.choice(("#7d7684", "#8b8390", "#6f6a7a", "#958c94")), STONE, b=.016, rot=(R.uniform(-.8, .8), math.degrees(am), R.uniform(-.8, .8)), jitter=.10)
soil = lambda x, z: .30 + .13 * math.exp(-((x - TX) ** 2 + (z - TZ) ** 2) / .55) + .018 * math.sin(x * 9 + 1) * math.sin(z * 8)
k = 9; V, N_, U, F, C_ = [], [], [], [], []
for j in range(k + 1):
    for i in range(33): a = i / 32 * TAU; q = (TR - .20) * j / k; x, z = TX + math.sin(a) * q, TZ + math.cos(a) * q; V.append((x, soil(x, z), z)); N_.append((0, 1, 0)); U.append((x, z)); t = .5 + .5 * math.sin(x * 7.1 + z * 3) * math.sin(z * 6.3 - x * 2); C_.append(mix(lin("#3a2a22"), lin("#4f7a2c"), smooth(.35, .75, t) * .85))
F = [(j * 33 + i, (j + 1) * 33 + i, (j + 1) * 33 + i + 1, j * 33 + i + 1) for j in range(k) for i in range(32)]; b.add(V, N_, U, np.array(C_), EARTH, F)
bark, bark2, pale = lin("#6b4a34"), lin("#7d5940"), lin("#8d6848")
CR = np.array((TX, 2.98, TZ)); CX, CY = 1.74, 1.22                                                    # the crown: a dome
gnd = lambda q, d: .42 + .5 * smooth(.3, 1.2, q[1])
core = keys(np.linspace(0, 1, 9), [(0, TX, .25, TZ), (.5, TX + .05, .95, TZ + .02), (1, TX, 1.62, TZ)]); pl.limb(core, np.linspace(.30, .20, 9), 14, bark, bark2, None, gnd, lump=.05)
boughs, twigs, tips, ends = [], [], [], []
for i in range(11):                                                                                   # the trunk is a bundle: each strand starts as a root, winds up the stem and leaves it as a bough
    a0 = i / 11 * TAU + R.uniform(-.12, .12); tw = 1.15; L = R.uniform(.74, 1.10); main = i < 9; K = []
    for t, q, y in ((0, L, None), (.10, L * .72, None), (.20, .46, .46), (.30, .33, .62), (.45, .235, .92), (.60, .20, 1.26), (.72, .215, 1.56)):
        a = a0 + tw * smooth(0, .75, t) + (.22 * math.sin(i * 2.1) * (1 - t) if t < .15 else 0); x, z = TX + .05 * math.sin(t * 3.1) + math.sin(a) * q, TZ + math.cos(a) * q; K.append((t, x, soil(x, z) + (-.05 if t == 0 else .035) if y is None else y, z))
    a = a0 + tw; el = (.34, .62, .95)[i % 3] + R.uniform(-.06, .06); rr = CX * (.74, .66, .42)[i % 3]; end = CR + (math.sin(a) * rr, (-.16, .22, .62)[i % 3] * CY, math.cos(a) * rr); b0 = np.array(K[-1][1:])
    if main: K += [(.84, *(b0 + (end - b0) * .40 + (0, .10 - .06 * (i % 3), 0))), (1, *end)]
    else: K[-1] = (1, TX, 1.50, TZ)
    P = keys(np.linspace(0, 1, 20), K); r_ = keys(np.linspace(0, 1, 20), [(0, .018), (.10, .06), (.22, .125), (.34, .135), (.60, .128), (.75, .105), (1, .034)])[:, 0] * R.uniform(.88, 1.12); pl.limb(P, r_, 10, bark, pale, None, gnd, lump=.07)
    if main: boughs.append((P[13:], r_[13:]))
for bi, (P, r_) in enumerate(boughs):                                                                  # secondary branches, forking off alternately
    for j, k_ in ((3, 1), (4, -1), (5, 1), (5, -1)):
        t_ = punit(P[min(j + 1, 6)] - P[j - 1]); o = punit(np.cross(t_, (0, 1, 0)) * k_ * .9 + t_ * .7 + np.array((0, R.uniform(.05, .45), 0))); Q = curve(R, P[j], o, R.uniform(.55, .85) * (1 - .07 * j), 6, .15, .05); q_ = np.linspace(r_[j] * .62, .016, 7); pl.limb(Q, q_, 7, pale, pale, None, lambda q, d: .7, lump=.05); twigs.append((Q, q_))
pts = [(p, r_) for P, q in boughs for p, r_ in zip(P[2:], q[2:])] + [(p, r_) for P, q in twigs for p, r_ in zip(P[1:], q[1:])]
for i in range(74):                                                                                    # leaf clusters fill a dome; each hangs on a twig grown from the nearest wood
    y = 1 - (i + .5) / 74 * 1.42; q = math.sqrt(max(0, 1 - y * y)); a = i * 2.39996; wob = 1 + .11 * math.sin(a * 3 + y * 5) + R.uniform(-.06, .06); c = CR + np.array((math.sin(a) * q * CX, y * CY, math.cos(a) * q * CX)) * wob * (.90 if i % 4 else .62)
    c[1] = min(c[1], slope(c[0]) - .52); p, r0 = min(pts, key=lambda e: np.linalg.norm(e[0] - c) + .25 * max(0, e[0][1] - c[1])); d = c - p; L = np.linalg.norm(d)
    if L > .12: Q = [p + d * t + np.array((.05 * math.sin(t * 6 + i) * L, .16 * L * math.sin(t * math.pi) , .05 * math.cos(t * 5 + i) * L)) for t in np.linspace(0, 1, 6)]; pl.limb(Q, np.linspace(min(r0 * .6, .020), .005, 6), 5, pale, pale, None, lambda q, d: .7); [pl.limb(curve(R, Q[3 + e], punit(d + np.array((R.uniform(-.7, .7), R.uniform(-.3, .8), R.uniform(-.7, .7))) * L), .26, 3, .2, .0), [.007, .006, .005, .003], 4, pale, pale, None, lambda q, d: .7) for e in (0, 1)]
    tips.append((c, R.uniform(.44, .58))); ends.append(c)
lo, hi = CR[1] - CY * .75, CR[1] + CY * 1.1
for c, Q in tips:
    k = int(36 * (Q / .5) ** 1.5)
    for i in range(k):
        y = 1 - (i + .5) / k * 1.75; rr = math.sqrt(max(0, 1 - y * y)); t = i * 2.39996 + R.random(); d = np.array((math.cos(t) * rr, y * .62, math.sin(t) * rr)); q = c + d * Q * R.uniform(.5, 1.06); q[1] = min(q[1], slope(q[0]) - .30); g = np.clip((q[1] - lo) / (hi - lo), 0, 1); o = (q - CR) / (CX, CY, CX); depth = np.clip(np.linalg.norm(o), 0, 1.15); o = punit(o); s1, s2, s3 = R.random(), R.random(), R.random()
        sunny = max(0, o @ np.array((-.80, .5, .33))); col = mix(mix(lin("#28591f"), lin("#5c9a33"), .25 + .6 * g), lin("#c3d552"), np.clip(.06 + .55 * sunny + .30 * (s1 - .5) + .18 * max(0, d[1]), 0, 1)); pl.leaf(q, punit(d + o * .55 + np.array((s2 - .5, s3 - .3, s1 - .5)) * .9), R.uniform(.22, .33), "leafA" if s3 < .45 else "leafB", col, np.clip((.10 + .62 * depth ** 2.5) * (.72 + .4 * max(-.3, d[1])) + .16 * s2 + .12 * g, .14, 1), punit(d * .6 + o * .7 + np.array((0, .22, 0))))
def crystal(c, L, r, col, tilt=(0, 0, 0), group="glow"): b.lathe(c, [(.0005, 0), (r, L * .32), (r * .94, L * .62), (.0005, L)], col, GLAZE, n=6, rot=tilt, group=group, sharp=12)
HANG = []; low = sorted(ends + [Q[-1] for Q, _ in twigs], key=lambda p: p[1] - .35 * p[2]); spots = []
for p in low:
    if p[1] < 2.95 and .75 < np.hypot(p[0] - TX, p[2] - TZ) < 1.75 and all(np.linalg.norm((p - o)[[0, 2]]) > .55 for o in spots) and p[2] > TZ - .7: spots.append(p)
for i, q in enumerate(spots[:7]):                                                                    # crystals: each on a wire tied round its twig, in a small cap
    drop = (.62, .44, .56, .74, .48, .66, .40)[i]; L = (.34, .24, .29, .36, .25, .31, .22)[i]; col = ((.10, .55, 1.), (.30, .28, 1.), (.10, .75, 1.))[i % 3]; top = np.array(q) - (0, drop, 0)
    b.tube([q + (.012 * math.cos(t), .012 * math.sin(t), 0) for t in np.linspace(0, TAU, 7)], .003, "#c8a25a", n=4, caps=False); b.tube([q - (0, .01, 0), top], .0025, "#c8a25a", n=4); b.lathe(top - (0, .03, 0), [(.022, 0), (.026, .012), (.008, .035), (.0, .037)], "#c8a25a", METAL, n=8); crystal(top - (0, L + .005, 0), L, L * .24, col); HANG.append((top - (0, L / 2, 0), col))
for i in range(15):                                                                                  # under it: ferns, low leaves, stones
    a = i * 2.39996 + .3; q = R.uniform(.62, 1.10); x, z = TX + math.sin(a) * q, TZ + math.cos(a) * q; fern(100 + i, n=11, L=R.uniform(.30, .46), base="#1d4f22", tip="#7fb043", w=.15, p=pl, at=(x, soil(x, z) - .01, z), arch=.72)
for i in range(16): a = i * 1.97 + .1; q = R.uniform(.55, 1.16); x, z = TX + math.sin(a) * q, TZ + math.cos(a) * q; r_ = R.uniform(.05, .13); b.soft((x, soil(x, z) + r_ * .2, z), (r_ * 2.1, r_ * 1.4, r_ * 1.7), r_ * .55, R.choice(("#6f6a74", "#7f7884", "#5f6a5c")), STONE, n=4, rot=(R.uniform(-15, 15), R.uniform(0, 180), R.uniform(-15, 15)), jitter=.15, fn=lambda P: P * (1 + .10 * np.sin(P[:, [1, 2, 0]] * 31 + i)))
def tuft(x, y, z, r_, k, base="#235c26", tip="#8cc04a", size=.16, up=.5):
    for i in range(k): t = i * 2.39996; y_ = R.random(); q = math.sqrt(1 - y_ * y_ * .8) * r_ * R.uniform(.5, 1); d = np.array((math.sin(t) * (1 - y_ * .6), .25 + y_, math.cos(t) * (1 - y_ * .6))); p_ = np.array((x + math.sin(t) * q, y + y_ * r_ * up * 2, z + math.cos(t) * q)); pl.leaf(p_, punit(d + np.array((R.uniform(-.4, .4), .1, R.uniform(-.4, .4)))), size * R.uniform(.8, 1.25), "leafB" if R.random() < .6 else "leafA", mix(lin(base), lin(tip), R.random() * .8 * (.4 + .6 * y_)), .45 + .5 * y_, punit(d + np.array((0, .4, 0))))
for i in range(10): a = i * 2.39996 + 1.4; q = R.uniform(.75, 1.14); x, z = TX + math.sin(a) * q, TZ + math.cos(a) * q; tuft(x, soil(x, z) - .03, z, .13, 9, size=.15)
# ---- plants in pots, trailing plants ---------------------------------------------------------------------------------------------------
def pot(x, y, z, r_=.10, h=.17, col="#b4623c", kind="tuft", k=1.0):
    b.lathe((x, y, z), [(.0, 0), (r_ * .70, 0), (r_ * .74, .008), (r_ * .95, h * .78), (r_ * 1.10, h * .79), (r_ * 1.14, h * .98), (r_ * 1.08, h), (r_ * .98, h * .98), (r_ * .93, h * .84), (.0, h * .84)], col, PAINT, n=18, cols=[None] * 8 + ["#3a2a22", "#3a2a22"]); y += h * .84
    if kind == "tuft": tuft(x, y, z, r_ * 1.5 * k, int(22 * k), size=.15 * k, up=.8)
    elif kind == "fern": fern(int(x * 91 + z * 37) % 999, n=14, L=.34 * k, base="#1d5526", tip="#86b848", w=.14 * k, p=pl, at=(x, y, z), arch=.85)
    else:
        for i in range(9): a = i * 2.39996; d = np.array((math.sin(a), 0, math.cos(a))); l = .34 * k * R.uniform(.8, 1.2); pl.strip([np.array((x, y, z)) + d * l * .55 * t + np.array((0, l * (1.25 * t - .45 * t * t), 0)) for t in (0, .35, .7, 1)], np.array((d[2], 0, -d[0])), .13 * k, "leafB", lin("#1f5a28"), lin("#8fc456"), .5, 1, punit(d * .6 + np.array((0, .7, 0))))
def trail(p0, L, k=3, wide=.12, size=.10):
    for j in range(k):
        x, y, z = np.array(p0) + np.array((R.uniform(-wide, wide), 0, R.uniform(-wide, wide))); l = L * R.uniform(.55, 1); P = [np.array((x + .03 * math.sin(t * 5 + j), y + .05 * math.sin(t * 3.1) * (1 - t) - l * t ** 1.15, z + .03 * math.cos(t * 4 + j))) for t in np.linspace(0, 1, 9)]; pl.limb(P, [.004] * 9, 3, lin("#3c6a2c"), lin("#5f8a3a"), None, lambda q, d: .8, m=LEAF)
        for i in range(int(l / .042)): t = (i + .5) / (l / .042); q = P[min(7, int(t * 8))] + (P[min(8, int(t * 8) + 1)] - P[min(7, int(t * 8))]) * ((t * 8) % 1); a = i * 2.4 + j; d = np.array((math.sin(a), -.15, math.cos(a))); pl.leaf(q + d * .03, punit(d + np.array((0, .5, 0))), size * R.uniform(.8, 1.3), "leafB", mix(lin("#2a6a2a"), lin("#9ccb52"), R.random()), .75, punit(d + np.array((0, .4, 0))))
# ---- books -------------------------------------------------------------------------------------------------------------------------------
INK = ("#a8322d", "#1f5f78", "#d08a34", "#37306e", "#e3d2b4", "#2f7a5c", "#7a2b52", "#c4562e", "#30486e")
def books(x0, x1, y, z, d=.17, lean=True):
    """Along +x, backs toward +z."""
    x = x0
    while x < x1 - .02:
        w_, h = R.uniform(.022, .048), R.uniform(.19, .27); c = R.choice(INK); tilt = 9 if lean and x + w_ > x1 - .06 else 0
        with b.at(x + w_ / 2, y, z + R.uniform(-.008, .008), rz=tilt):
            b.box((0, h / 2, 0), (w_, h, d), c, CLOTH, b=.004, jitter=.05); b.box((0, h / 2 + .001, -.004), (w_ - .008, h - .006, d - .004), "#efe3cc", PAINT, b=.001)
            if R.random() < .7: b.box((0, h * .78, d / 2), (w_ * .8, .008, .002), "#f0cf8a", PAINT, b=.0005); b.box((0, h * .22, d / 2), (w_ * .8, .005, .002), "#f0cf8a", PAINT, b=.0005)
        x += w_ + .002
# ---- shelves ------------------------------------------------------------------------------------------------------------------------------
def shelf(L, d=.26, t=.045, br=2, col=OAKL):
    """Wall shelf along x from 0 to L, wall behind (-z)."""
    b.box((L / 2, 0, d / 2), (L, t, d), col, b=.008)
    for i in range(br): x = .14 + i * (L - .28) / max(1, br - 1); b.box((x, -.15, .02), (.05, .27, .04), OAK, b=.006, grain=1); b.beam((x, -.26, .03), (x, -.04, d - .05), .04, .045, OAK, b=.006)
with b.at(-4.55, 2.12, -Z + .01): shelf(1.34); books(.46, .92, .023, .13); 
pot(-4.55 + .25, 2.143, -Z + .15, .085, .14, kind="tuft", k=.9); pot(-4.55 + 1.13, 2.143, -Z + .15, .09, .15, kind="sword", k=.8); trail((-4.55 + 1.28, 2.16, -Z + .2), .95, 3, .05)
with b.at(X - .01, 2.34, -3.1, ry=-90): shelf(2.9, .28, .05, 3); books(.16, 1.24, .025, .14); books(1.62, 1.78, .025, .14, lean=False)
with b.at(X - .01, 2.34, -3.1, ry=-90):
    b.box((2.05, .09, .14), (.34, .13, .2), "#8d6a4a", b=.008); b.soft((1.43, .075, .13), (.14, .10, .10), .03, "#2f7a5c", GLAZE, n=4)
pot(X - .15, 2.365, -3.1 + 2.05 - .0 + .001, .07, .12, kind="tuft", k=.8) if False else None
pot(X - .16, 2.50, -1.05, .075, .11, "#8d8792", kind="sword", k=.7); pot(X - .16, 2.365, -.40, .10, .15, "#cfc6bd", kind="tuft", k=1.2); trail((X - .22, 2.50, -.36), 1.10, 6, .13, .12); pot(X - .16, 2.365, -3.18 + .02, .085, .14, kind="fern", k=.8)
b.box((X - .035, 2.98, -1.65), (.035, .03, 2.9), "#3a2c28", METAL, b=.005); b.box((X - .055, 2.975, -1.65), (.012, .018, 2.86), (1., .62, .24), PAINT, b=.003, group="glow", jitter=0)   # the light strip
PICS = {}
def picture(name, V, U, F): PICS[name] = ([b.point(v) for v in V], U, F)
def screen(name, w, h, z): picture(name, [(-w / 2, -h / 2, z), (w / 2, -h / 2, z), (w / 2, h / 2, z), (-w / 2, h / 2, z)], [(0, 0), (1, 0), (1, 1), (0, 1)], [(0, 1, 2, 3)])
# ---- banner -------------------------------------------------------------------------------------------------------------------------------
BX, BY, BW, BH = -2.28, 3.10, .96, 1.66; V, N_, U, F = [], [], [], []; nx, ny = 14, 16
wave = lambda x, t: .016 * math.sin(x * 9 + t * 2.5) * (.25 + t) + .012 * t
for j in range(ny + 1):
    for i in range(nx + 1): x = (i / nx - .5) * BW; t = j / ny; y = -t * (BH - .26 * abs(x) / (BW / 2)); V.append((BX + x, BY + y, -Z + .045 + wave(x, t))); N_.append(unit((-.1 * math.cos(x * 9 + t * 2.5) * (.25 + t), 0, 1))); U.append((x, y))
F = [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(ny) for i in range(nx)]; b.add(V, N_, U, "#3a3c4c", CLOTH, F); picture("banner", [v + np.array((0, 0, .004)) for v in map(np.array, V)], [(.5 + u[0] / BW, 1 + u[1] / BH) for u in U], F)
b.tube([(BX - .58, BY + .01, -Z + .06), (BX + .58, BY + .01, -Z + .06)], .016, OAKL, WOOD, n=10); [b.ball((BX + e * .59, BY + .01, -Z + .06), .027, OAK, WOOD, n=10) for e in (-1, 1)]; [b.tube([(BX + e * .5, BY + .02, -Z + .06), (BX + e * .5, BY + .09, -Z + .03)], .005, "#2c2a36", n=5) for e in (-1, 1)]
# ---- benches ------------------------------------------------------------------------------------------------------------------------------
def bench(x, z, L, d, h, ry=0, rail=True):
    with b.at(x, 0, z, ry=ry):
        for i in range(2): b.box((0, h - .02, (i - .5) * d / 2), (L, .045, d / 2 - .006), OAKL, b=.008)
        for e in (-1, 1): [b.box((e * (L / 2 - .09), (h - .04) / 2, q * (d / 2 - .06)), (.075, h - .04, .075), OAK, b=.008, grain=1) for q in (-1, 1)]; b.box((e * (L / 2 - .09), h * .32, 0), (.05, .06, d - .14), OAK, b=.006)
        if rail: b.box((0, h * .32, 0), (L - .2, .06, .05), OAK, b=.006)
bench(-2.15, -3.80, 1.15, .36, .62); pot(-2.42, .625, -3.80, .12, .18, "#77737c", kind="fern", k=1.05); b.soft((-1.86, .67, -3.80), (.22, .09, .16), .02, "#2b5a70", CLOTH, n=4)
bench(2.05, -3.74, .78, .40, .66); crystal((2.05, .665, -3.72), .34, .085, (.34, .34, 1.)); crystal((2.13, .66, -3.67), .20, .05, (.16, .50, 1.), (8, 30, -16)); crystal((1.97, .66, -3.68), .17, .045, (.5, .3, 1.), (6, 0, 18)); b.soft((2.05, .68, -3.71), (.26, .07, .2), .03, "#5c5866", STONE, n=4, jitter=0)
pot(-3.0 + .52, 0, -3.72, .15, .22, "#8a5138", kind="sword", k=1.5) if False else None
with b.at(-X + .36, 0, 2.38, ry=90):                                                                 # the window seat: a chest with lids, panelled front
    L = 2.5; b.box((0, .27, 0), (L, .50, .58), OAK, b=.01, skip=("-y", "-z")); b.box((0, .05, .01), (L + .03, .10, .60), OAKD, b=.01, skip=("-y",))
    for i in range(4): x = -L / 2 + (i + .5) * L / 4; b.box((x, .30, .294), (L / 4 - .10, .30, .014), OAKL, b=.006); b.box((x, .30, .302), (L / 4 - .19, .21, .012), OAK, b=.006); b.box((x, .545, .01), (L / 4 - .008, .05, .64), OAKL, b=.012)
    b.soft((-.56, .62, .02), (1.10, .10, .52), .045, "#2b6f78", CLOTH, puff=(0, .012, 0), n=8); b.soft((-.94, .78, -.10), (.38, .34, .13), .06, "#d9a441", CLOTH, puff=(0, 0, .035), rot=(-24, 8, 4), n=8)
    with b.at(.30, .57, .03): books(0, .26, 0, 0)
    b.box((.74, .655, .0), (.42, .17, .34), "#a5683c", b=.01); b.box((.74, .75, .0), (.38, .012, .30), "#5f3a24", b=.003); [b.box((.74, .62 + i * .06, .172), (.43, .045, .012), "#b97a48", b=.004) for i in range(2)]
pot(-X + .30, .57, 1.33, .13, .2, "#cfc6bd", kind="fern", k=1.25); pot(-X + .22, .57, 1.72, .08, .12, kind="tuft", k=.8); [tuft(-X + .36 + R.uniform(-.1, .1), .74, 2.38 - .74 + R.uniform(-.12, .12), .09, 8, size=.11) for _ in range(0)]
trail((-X + .12, 3.40, -1.60), 1.35, 7, .10, .12); trail((-X + .12, 3.42, 3.62), 1.1, 5, .09, .12); b.box((-X + .13, 3.42, -1.60), (.24, .10, .30), "#8a5138", b=.01); b.box((-X + .13, 3.44, 3.62), (.24, .10, .30), "#8a5138", b=.01); tuft(-X + .14, 3.44, -1.60, .16, 18, size=.14); tuft(-X + .14, 3.46, 3.62, .16, 16, size=.14)
# ---- the tabletop level -------------------------------------------------------------------------------------------------------------------
GX, GZ = -3.02, -.42
with b.at(GX, 0, GZ):
    for i in range(6): b.box((0, .78, -1.0 + (i + .5) * 2.0 / 6), (2.34, .065, 2.0 / 6 - .005), R.choice((OAKL, "#b36a33", "#c47a3d")), b=.010)
    for e in (-1, 1): b.box((e * 1.165, .775, 0), (.07, .085, 2.02), OAK, b=.012); b.box((e * .98, .68, 0), (.09, .13, 1.66), OAK, b=.01)
    for q in (-1, 1): b.box((0, .68, q * .84), (1.86, .13, .07), OAK, b=.01)
    for e in (-1, 1): [b.box((e * .98, .32, q * .80), (.17, .64, .17), OAKL, b=.018, grain=1) for q in (-1, 1)]
    b.box((0, .20, .80), (1.8, .09, .07), OAK, b=.01) if False else None; b.box((0, .20, 0), (1.80, .08, .10), OAK, b=.01); [b.box((e * .98, .20, 0), (.08, .08, 1.45), OAK, b=.01) for e in (-1, 1)]
    top, cell = .815, .158; M = ["2221111100122", "2332111100112", "2332111001111", "1221110001141", "1111100111111", "1110001111221", "1100011111321", "0001111111221", "0111411222111", "1111111233211", "1221111222111"]
    for j, row in enumerate(M):
        for i, ch in enumerate(row):
            h = (.045, .10, .17, .25, .10)[int(ch)]; x, z = (i - 6) * cell, (j - 5) * cell; path = ch == "0"
            b.box((x, top + h / 2 - .012, z), (cell - .003, h - .024, cell - .003), "#7a5233" if not path else "#a98a58", PAINT, b=.006, skip=("-y",), jitter=.12); b.box((x, top + h - .016, z), (cell, .032, cell), R.choice(("#5f9a34", "#6fa83c", "#548c30", "#7ab544")) if not path else R.choice(("#c9ac74", "#bb9c66")), PAINT, b=.007, skip=("-y",), jitter=.10)
    gy = lambda i, j: top + (.045, .10, .17, .25, .10)[int(M[j][i])]; px = lambda i: (i - 6) * cell; pz = lambda j: (j - 5) * cell
    def house(i, j, k, ry, roof="#b98c58"):
        with b.at(px(i), gy(i, j), pz(j), ry=ry, k=k):
            b.box((0, .13, 0), (.30, .26, .26), "#cfae7c", STONE, b=.008, jitter=.03); b.box((0, .285, 0), (.36, .05, .32), roof, PAINT, b=.010); b.box((0, .325, 0), (.28, .05, .24), "#a87a48", PAINT, b=.010); b.box((0, .09, .131), (.085, .17, .012), "#4a2f22", WOOD, b=.004); [b.box((e * .10, .165, .131), (.05, .05, .01), "#5b3a28", PAINT, b=.003) for e in (-1, 1)]; b.box((0, .19, .137), (.12, .02, .03), "#8a5c34", b=.004)
            for e in (-1, 1): [b.box((e * .15, .13, q * .13), (.03, .27, .03), "#a87a48", b=.005, grain=1) for q in (-1, 1)]
    house(4, 6, 1.05, 12); house(8, 2, .72, -25, "#c49a62"); house(1, 3, .0001, 0)
    with b.at(px(1) + .05, gy(1, 1), pz(1) + .03): b.lathe((0, 0, 0), [(.045, -.01), (.032, .05), (.026, .22), (.02, .30)], "#7a4e2e", WOOD, n=8)
    for (dx, dy, dz, r_) in ((0, .30, 0, .17), (.10, .36, .05, .12), (-.11, .35, -.02, .13), (0, .44, -.02, .14), (.03, .53, .02, .09), (-.05, .38, .10, .10)): b.soft((px(1) + .05 + dx, gy(1, 1) + dy, pz(1) + .03 + dz), (r_ * 1.5, r_ * 1.25, r_ * 1.5), r_ * .5, R.choice(("#3f7d2c", "#4f8f33", "#5f9f3b")), PAINT, n=5, rot=(R.uniform(-9, 9), R.uniform(0, 90), 0), jitter=.08)
    for i, j, s_ in ((11, 9, .7), (10, 0, .6), (6, 9, .55), (12, 5, .5), (0, 8, .6), (3, 10, .5), (9, 5, .42), (12, 1, .6), (0, 5, .5)): b.soft((px(i), gy(i, j) + .05 * s_, pz(j)), (.17 * s_, .15 * s_, .17 * s_), .028 * s_, R.choice(("#3f7d2c", "#5b9a37", "#4a8a30")), PAINT, n=4, rot=(0, R.uniform(0, 90), 0), jitter=.1)
    for i, j, s_ in ((5, 9, .8), (10, 7, .6), (2, 6, .7), (7, 0, .7), (11, 3, .5), (8, 9, .55)): b.soft((px(i) + .03, gy(i, j) + .02, pz(j)), (.13 * s_, .08 * s_, .10 * s_), .03 * s_, "#8f8a92", STONE, n=4, rot=(R.uniform(-9, 9), R.uniform(0, 90), 0), jitter=.12)
    b.tube([(px(3), gy(3, 2), pz(2)), (px(3), gy(3, 2) + .34, pz(2))], .006, "#c9b08a", WOOD, n=6); b.plate([(px(3), gy(3, 2) + .335), (px(3), gy(3, 2) + .245), (px(3) + .13, gy(3, 2) + .29)], .005, "#d8502e", CLOTH) if False else None
    with b.at(px(3), gy(3, 2), pz(2)): b.plate([(0, .335), (0, .245), (.13, .29)], .006, "#d8502e", CLOTH)
    with b.at(px(8), gy(8, 4), pz(4)): b.box((0, .03, 0), (.16, .06, .16), "#2f8fa0", PAINT, b=.01); b.box((0, .066, 0), (.12, .012, .12), "#54c6d0", PAINT, b=.004); crystal((0, .085, 0), .20, .055, (.10, .70, 1.))
    b.lathe((px(7), gy(7, 7), pz(7)), [(.0, 0), (.022, 0), (.014, .035), (.02, .05), (.0, .052)], "#d8a23a", METAL, n=8); b.ball((px(7), gy(7, 7) + .068, pz(7)), .02, "#d8a23a", METAL, n=8)
    for i in range(5): b.lathe((px(5) + .02, gy(5, 3) + .07, pz(3) - i * .13 + .1), [(.0, 0), (.026, 0), (.03, .004), (.03, .008), (.026, .012), (.0, .012)], "#f0b93a", METAL, n=12, rot=(90, 20 * i, 0))
# ---- the robot -----------------------------------------------------------------------------------------------------------------------------
RX, RZ, RY = -3.30, -2.72, 22; WHITE, GREY, ORNG, NAVY = "#ded8d2", "#4a4a58", "#e07a24", "#15162a"; robo = Build(8)
def robot():
    for e in (-1, 1):                                                                                # feet, shins, knees, thighs
        b.soft((e * .15, .055, .05), (.17, .11, .30), .05, WHITE, GLAZE, n=6); b.box((e * .15, .012, .05), (.18, .024, .31), GREY, PAINT, b=.01); b.ball((e * .15, .15, .0), .055, GREY, METAL, n=12); b.lathe((e * .15, .16, 0), [(.045, 0), (.075, .05), (.08, .14), (.055, .21)], WHITE, GLAZE, n=14); b.ball((e * .15, .40, .0), .058, ORNG, GLAZE, n=12); b.lathe((e * .145, .42, 0), [(.05, 0), (.07, .05), (.075, .14), (.06, .18)], WHITE, GLAZE, n=14)
    b.soft((0, .63, 0), (.34, .15, .24), .06, GREY, PAINT, n=6)
    b.lathe((0, .68, 0), [(.0, 0), (.15, 0), (.19, .05), (.235, .20), (.245, .32), (.215, .43), (.13, .49), (.0, .50)], WHITE, GLAZE, n=24, sz=.82); b.lathe((0, .70, 0), [(.186, .0), (.192, .018), (.198, .036)], ORNG, GLAZE, n=24, sz=.83); b.lathe((0, 1.165, 0), [(.085, 0), (.085, .03), (.07, .035), (.07, .055), (.085, .06), (.085, .09)], GREY, METAL, n=14, sharp=20)
    b.soft((0, .98, .175), (.20, .15, .05), .022, "#2a2c44", GLAZE, n=5, rot=(-8, 0, 0))
    with b.at(0, .98, .205, rx=-8): b.plate([(-.045, -.032), (.045, -.032), (0, .045)], .008, (.10, .75, 1.), PAINT, group="glow")
    for e in (-1, 1):                                                                                # arms: shoulder, upper arm, elbow, forearm, hand with three fingers and a thumb
        b.ball((e * .285, 1.05, 0), .085, ORNG, GLAZE, n=16); el = np.array((e * .40, .82, .05)); wr = np.array((e * .37, .64, .24)) if e > 0 else np.array((e * .42, .58, .14)); sh = np.array((e * .30, 1.03, 0)); d = unit(el - sh)
        b.tube([sh + d * .04, el], .032, GREY, METAL, n=10); [b.tube([sh + d * (.08 + .035 * i), sh + d * (.095 + .035 * i)], .040, "#2e2e3c", PAINT, n=12) for i in range(4)]; b.ball(el, .052, ORNG, GLAZE, n=12); d2 = unit(wr - el); b.tube([el + d2 * .03, el + d2 * .06, el + d2 * .14, wr - d2 * .01], [.036, .052, .058, .042], WHITE, GLAZE, n=14); b.ball(wr, .034, GREY, METAL, n=10); b.soft(wr + d2 * .055, (.085, .07, .085), .03, WHITE, GLAZE, n=5); s_ = unit(np.cross(d2, (0, 1, 0)))
        for q in (-.028, 0, .028): f0 = wr + d2 * .09 + s_ * q; b.tube([f0, f0 + d2 * .045, f0 + d2 * .07 - np.array((0, .025, 0))], [.0125, .012, .010], GREY, PAINT, n=8)
        f0 = wr + d2 * .05 - s_ * e * .045; b.tube([f0, f0 + d2 * .03 - s_ * e * .02, f0 + d2 * .06 - s_ * e * .015], [.013, .012, .010], GREY, PAINT, n=8)
def head():
    b.soft((0, .155, 0), (.44, .29, .33), .135, WHITE, GLAZE, puff=(.01, .02, .01), n=12); b.soft((0, .145, .075), (.37, .205, .22), .098, NAVY, GLAZE, n=12); b.soft((0, .155, .02), (.452, .05, .25), .024, GREY, PAINT, n=6) if False else None
    for e in (-1, 1): b.lathe((e * .088, .150, .176), [(.0, 0), (.040, .001), (.043, .005), (.038, .012), (.0, .014)], (.06, .62, 1.), PAINT, n=18, rot=(90, e * 12, 0), group="glow"); b.lathe((e * .088 + e * .003, .150, .189), [(.0, 0), (.016, .0), (.014, .004), (.0, .005)], (.75, .95, 1.), PAINT, n=12, rot=(90, e * 12, 0), group="glow"); b.lathe((e * .215, .145, 0), [(.0, 0), (.07, 0), (.075, .012), (.07, .03), (.045, .042), (.0, .044)], ORNG, GLAZE, n=18, rot=(0, 0, -90 * e))
    b.lathe((0, .295, -.02), [(.034, 0), (.030, .02), (.012, .03), (.0, .032)], GREY, METAL, n=12); b.tube([(0, .31, -.02), (.004, .40, -.025)], .0065, "#8a8a98", n=6); b.ball((.005, .415, -.026), .024, ORNG, GLAZE, n=12)
with b.at(RX, 0, RZ, ry=RY, k=1.12): robot()
# ---- easel ---------------------------------------------------------------------------------------------------------------------------------
EX, EZ, ERY = 2.62, -2.72, -14
with b.at(EX, 0, EZ, ry=ERY):
    for e in (-1, 1): b.beam((e * .50, 0, .16), (e * .20, 2.02, -.08), .05, .05, OAKL, up=(0, 0, 1), b=.008)
    b.beam((0, 0, -.62), (0, 1.92, -.12), .05, .05, OAKL, up=(0, 0, 1), b=.008); b.beam((0, .98, .03), (0, 2.12, -.10), .055, .04, OAKL, up=(0, 0, 1), b=.008); b.box((0, .975, .085), (1.10, .05, .13), OAKL, b=.008); b.box((0, 1.0, .145), (1.10, .05, .02), OAKL, b=.005); b.beam((-.36, .58, .09), (.36, .58, .09), .035, .05, OAKL, b=.006); b.ball((0, .88, .045), .025, "#c8a25a", METAL, n=10)
    with b.at(0, 1.44, .045, rx=-5):
        b.box((0, 0, 0), (1.24, .88, .03), "#1a2036", PAINT, b=.004); screen("ui", 1.20, .84, .0165)
        for e in (-1, 1): b.box((e * .625, 0, .006), (.05, .93, .05), OAKL, b=.008, grain=1); b.box((0, e * .445, .006), (1.20, .05, .05), OAKL, b=.008)
# ---- desk, along the east wall, facing west --------------------------------------------------------------------------------------------------
DX, DZ = X - .46, -1.66
with b.at(DX, 0, DZ, ry=-90):                                                                        # local: x along the desk (toward +z), z toward the room
    for i in range(3): b.box((0, .755, -.40 + (i + .5) * .80 / 3), (3.02, .05, .80 / 3 - .003), R.choice((OAKL, "#b86c35")), b=.009)
    b.box((0, .46, -.34), (1.6, .44, .02), OAK, b=.004)
    for e in (-1, 1):
        x = e * 1.20; b.box((x, .395, 0), (.56, .67, .72), OAK, b=.008, skip=("-y",)); b.box((x, .035, .0), (.58, .07, .74), OAKD, b=.008, skip=("-y",))
        for i in range(3): y = .185 + i * .205; b.box((x, y, .363), (.50, .185, .022), OAKL, b=.007); b.box((x, y, .3745), (.43, .125, .005), "#b0662f", b=.002); [b.lathe((x + q * .07, y, .375), [(.009, 0), (.007, .018), (.007, .024)], "#2f2b36", METAL, n=8, rot=(90, 0, 0)) for q in (-1, 1)]; b.tube([(x - .085, y, .40), (x + .085, y, .40)], .008, "#2f2b36", n=8)
    def monitor(x, z, w_, h_, ry, id):
        with b.at(x, .78, z, ry=ry), b.at(0, .20 + h_ / 2, .0062): screen(id, w_, h_, 0)
        with b.at(x, .78, z, ry=ry):
            b.soft((0, .008, -.02), (.34, .016, .22), .007, "#23232e", GLAZE, n=4); b.box((0, .13, -.06), (.07, .25, .022), "#23232e", METAL, b=.006, rot=(6, 0, 0)); b.soft((0, .20 + h_ / 2, -.012), (w_ + .028, h_ + .032, .034), .010, "#1d1d27", PAINT, n=5); b.soft((0, .20 + h_ / 2, -.035), (w_ * .6, h_ * .6, .03), .012, "#1d1d27", PAINT, n=5); b.box((0, .188, .006), (.05, .006, .004), "#9a9aa8", METAL, b=.001)
    monitor(-.60, -.12, .98, .56, 9, "engine"); monitor(.52, -.12, .98, .56, -9, "code")
    b.soft((-.10, .783, .17), (.92, .006, .34), .003, "#332a52", CLOTH, n=3); b.soft((-.16, .795, .17), (.44, .018, .145), .006, "#e2dcd6", PAINT, n=4, rot=(2, 0, 0))
    for r_ in range(5):
        for c_ in range(14):
            if r_ == 4 and 3 < c_ < 10: continue
            b.box((-.16 - .202 + c_ * .0311, .807, .117 + r_ * .0265), (.0265, .010, .022), "#f4efe8" if (c_ + r_) % 11 else "#e07a24", PAINT, b=.003, skip=("-y",), jitter=.02)
    b.box((-.16 - .01, .807, .117 + 4 * .0265), (.18, .010, .022), "#f4efe8", PAINT, b=.003, skip=("-y",)); b.soft((.20, .797, .18), (.062, .034, .105), .016, "#e2dcd6", GLAZE, n=6); b.box((.20, .815, .155), (.006, .006, .02), "#4a4a58", PAINT, b=.002)
    for x in (-1.24, 1.16):                                                                          # speakers
        with b.at(x, .78, -.06, ry=-14 if x > 0 else 14): b.box((0, .13, 0), (.17, .26, .18), "#3a2a26", b=.01); b.box((0, .13, .088), (.155, .245, .012), "#1d1d27", PAINT, b=.005); [b.lathe((0, y, .094), [(r_, 0), (r_, .006), (r_ * .8, .004), (r_ * .35, -.008), (r_ * .3, -.002), (.0, .002)], "#b9a27a", METAL, n=18, rot=(90, 0, 0)) for y, r_ in ((.09, .058), (.19, .034))]
    b.lathe((.86, .78, .22), [(.0, 0), (.036, 0), (.041, .01), (.041, .09), (.036, .09), (.036, .02), (.0, .02)], "#c8452f", GLAZE, n=18); b.tube([(.90, .80, .22), (.925, .815, .22), (.928, .84, .22), (.90, .858, .22)], .006, "#c8452f", GLAZE, n=6)
    b.lathe((-1.02, .78, .20), [(.0, 0), (.036, 0), (.040, .09), (.036, .092), (.034, .02), (.0, .02)], "#2b6f78", GLAZE, n=14); [b.tube([(-1.02 + .012 * math.cos(i * 1.3), .80, .20 + .012 * math.sin(i * 1.3)), (-1.02 + .034 * math.cos(i * 1.3), .935 + .01 * (i % 3), .20 + .034 * math.sin(i * 1.3))], .004, ("#e0a33a", "#d8502e", "#5fa8b8", "#efe3cc", "#7a5cc0")[i], PAINT, n=6) for i in range(5)]
    b.box((.62, .788, .24), (.16, .012, .21), "#d9a441", CLOTH, b=.003, rot=(0, 12, 0)); b.box((.62, .797, .24), (.15, .006, .20), "#f4ead6", PAINT, b=.002, rot=(0, 12, 0)); b.box((1.34, .792, .18), (.20, .022, .26), "#1f5f78", CLOTH, b=.004, rot=(0, -8, 0)); b.box((1.33, .815, .18), (.18, .022, .24), "#a8322d", CLOTH, b=.004, rot=(0, 6, 0))
    with b.at(1.31, .826, .18, ry=30):                                                               # headphones lying on the books
        b.tube([(.075 * math.cos(t), .018 + .0 * t, .095 * math.sin(t) - .02) for t in np.linspace(0, math.pi, 11)], .010, "#e8e2dc", PAINT, n=8); [b.soft((e * .078, .024, -.03), (.03, .05, .07), .014, "#2a2c44", CLOTH, n=5) for e in (-1, 1)]
pot(X - .30, .78, -3.0 + .02, .075, .12, "#8d8792", kind="tuft", k=.85); pot(X - .24, .78, -.24, .10, .17, "#cfc6bd", kind="sword", k=1.0); pot(3.55 + .62, 0, -3.72, .15, .24, "#8a5138", kind="sword", k=1.55)
# ---- office chair ---------------------------------------------------------------------------------------------------------------------------
RED, REDD = "#93201f", "#631316"
with b.at(3.50, 0, -1.72, ry=118):
    for i in range(5):
        a = i / 5 * TAU + .3; d = np.array((math.sin(a), 0, math.cos(a))); b.tube([d * .03 + (0, .11, 0), d * .17 + (0, .105, 0), d * .29 + (0, .075, 0)], [.026, .021, .015], "#262631", METAL, n=8); b.tube([d * .285 + (0, .075, 0), d * .285 + (0, .05, 0)], .008, "#8a8a98", n=6)
        with b.at(*(d * .285 + (0, .028, 0)), ry=math.degrees(a) + 90): [b.lathe((0, 0, q * .014), [(.0, -.008), (.024, -.008), (.028, -.004), (.028, .004), (.024, .008), (.0, .008)], "#1a1a22", PAINT, n=12, rot=(90, 0, 0)) for q in (-1, 1)]
    b.lathe((0, .09, 0), [(.040, 0), (.040, .12), (.030, .125), (.030, .20), (.020, .205), (.020, .33)], "#3a3a48", METAL, n=14, sharp=20); b.box((0, .425, 0), (.26, .03, .24), "#262631", METAL, b=.008)
    b.soft((0, .49, .02), (.52, .105, .50), .05, RED, CLOTH, puff=(0, .022, 0), n=10, scale=1.4); b.tube([(.26 * math.copysign(abs(math.cos(t)) ** .35, math.cos(t)), .49, .02 + .25 * math.copysign(abs(math.sin(t)) ** .35, math.sin(t))) for t in np.linspace(0, TAU, 33)], .006, REDD, CLOTH, n=5, caps=False)
    b.tube([(0, .42, -.12), (0, .44, -.27), (0, .56, -.315), (0, .78, -.30)], [.018, .018, .016, .014], "#262631", METAL, n=8); curved = lambda P: P + np.stack([0 * P[:, 0], 0 * P[:, 0], .30 * P[:, 0] ** 2], 1)
    b.soft((0, .86, -.245), (.48, .46, .085), .04, RED, CLOTH, puff=(0, 0, .02), n=10, rot=(-9, 0, 0), fn=curved, scale=1.4); [b.tube([(x, .70, -.188 + .30 * x * x), (x, 1.02, -.236 + .30 * x * x)], .004, REDD, CLOTH, n=4) for x in (-.11, .11)]
# ---- armchair -------------------------------------------------------------------------------------------------------------------------------
with b.at(3.30, 0, 2.55, ry=-142):
    R1 = "#b01a1c"; W_ = 1.16
    for e in (-1, 1): [b.lathe((e * .44, 0, q), [(.0, 0), (.022, 0), (.034, .10), (.0, .10)], OAKD, WOOD, n=10) for q in (-.34, .36)]
    b.soft((0, .22, .02), (W_ - .10, .24, .84), .05, R1, CLOTH, n=8, scale=1.5); b.soft((0, .405, .10), (W_ - .42, .19, .74), .07, "#be2322", CLOTH, puff=(0, .035, .01), n=12, scale=1.5)
    for e in (-1, 1): b.soft((e * .49, .40, .04), (.24, .56, .86), .11, R1, CLOTH, puff=(.012, .01, .012), n=12, scale=1.5); b.tube([(e * .49 + .085 * math.cos(t) * 1.0, .40 + .19 + .085 * math.sin(t) if t < math.pi else .2, .462) for t in np.linspace(0, math.pi, 9)], .005, REDD, CLOTH, n=5)
    b.soft((0, .66, -.33), (W_ - .18, .80, .26), .12, R1, CLOTH, puff=(0, .03, .03), n=14, rot=(-11, 0, 0), scale=1.5); b.soft((0, .74, -.215), (W_ - .46, .54, .16), .075, "#be2322", CLOTH, puff=(0, .02, .04), n=12, rot=(-12, 0, 0), scale=1.5)
    for x, y in ((-.18, .80), (0, .80), (.18, .80)): b.lathe((x, y, -.108), [(.0, -.004), (.014, -.004), (.012, .004), (.0, .006)], REDD, CLOTH, n=10, rot=(78, 0, 0))
    b.soft((.16, .64, .06), (.42, .40, .15), .07, "#e9d6b2", CLOTH, puff=(0, 0, .05), n=12, rot=(-34, 14, 9), scale=1.5)
# ---- rug: woven rings, a border of diamonds, a fringe -------------------------------------------------------------------------------------------
GXR, GZR, RR = 1.15, .62, 1.78; rings = [(0, .30, "#1c6672"), (.30, .60, "#e6d3ae"), (.60, .88, "#223c66"), (.88, 1.05, "#e6d3ae"), (1.05, 1.24, "#a9482c"), (1.24, 1.47, "#e6d3ae"), (1.47, RR, "#1f7480")]; n = 112; yt = .016
for r0, r1, col in rings:
    sub = 2 if r1 - r0 > .2 else 1
    for q in range(sub):
        a0, a1 = r0 + (r1 - r0) * q / sub, r0 + (r1 - r0) * (q + 1) / sub; V = [(GXR + math.sin(i / n * TAU) * rr, yt, GZR + math.cos(i / n * TAU) * rr) for rr in (a0, a1) for i in range(n + 1)]; b.add(V, [(0, 1, 0)] * len(V), [(v[0], v[2]) for v in V], col, CLOTH, [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)], lm=b.flat("rug", V, [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)]))
b.lathe((GXR, 0, GZR), [(RR + .006, 0), (RR + .010, .008), (RR + .004, .0165), (RR - .012, .019), (RR - .020, .0165)], "#174f5a", CLOTH, n=n, sharp=90)
for r_ in (.30, .60, .88, 1.05, 1.24, 1.47): b.lathe((GXR, yt, GZR), [(r_ + .007, -.001), (r_, .0028), (r_ - .007, -.001)], "#5f4a3c", CLOTH, n=n, sharp=180)
for i in range(30):
    a = i / 30 * TAU
    with b.at(GXR + math.sin(a) * 1.625, yt + .0012, GZR + math.cos(a) * 1.625, ry=math.degrees(a)): q = .052 if i % 2 == 0 else .030; b.add([(-q, 0, 0), (0, 0, q * 1.35), (q, 0, 0), (0, 0, -q * 1.35)], [(0, 1, 0)] * 4, [(-q, 0), (0, q), (q, 0), (0, -q)], "#f1e2c2", CLOTH, [(0, 1, 2, 3)])
for i in range(190): a = (i + R.uniform(-.2, .2)) / 190 * TAU; l = R.uniform(.055, .075); d = np.array((math.sin(a), 0, math.cos(a))); s_ = np.array((d[2], 0, -d[0])); b.beam(np.array((GXR, .009, GZR)) + d * (RR + .002), np.array((GXR, .004, GZR)) + d * (RR + l) + s_ * R.uniform(-.012, .012), .024, .007, "#e8d8b6", CLOTH, b=.002)
# ---- small life on the floor ------------------------------------------------------------------------------------------------------------------
pot(-4.48, 0, -3.62, .17, .28, "#8a5138", kind="sword", k=1.8); pot(4.42, 0, .62, .17, .27, "#cfc6bd", kind="fern", k=1.7); pot(4.45, 0, 3.55, .20, .32, "#8a5138", kind="sword", k=2.0); pot(1.55, 0, 3.72, .16, .26, "#cfc6bd", kind="tuft", k=1.9)
with b.at(4.50, 0, 1.75, ry=-90):                                                                    # low bookcase by the armchair
    b.box((0, .36, -.16), (1.1, .72, .02), OAK, b=.004); [b.box((e * .54, .37, 0), (.035, .74, .34), OAK, b=.006, grain=1) for e in (-1, 1)]; [b.box((0, y, 0), (1.06, .032, .33), OAKL, b=.006) for y in (.06, .40)]; b.box((0, .755, .005), (1.16, .04, .37), OAKL, b=.009); books(-.50, .10, .077, .0); books(-.20, .48, .417, .0); b.soft((-.38, .50, 0), (.20, .16, .18), .05, "#2b6f78", GLAZE, n=6); b.box((.30, .16, .0), (.34, .16, .26), "#8d6a4a", b=.008)
pot(4.52, .776, 2.05, .10, .15, "#2b6f78", kind="tuft", k=1.1); b.box((4.50, .79, 1.50), (.22, .03, .17), "#37306e", CLOTH, b=.004, rot=(0, 20, 0)); b.box((4.50, .818, 1.50), (.20, .026, .155), "#d08a34", CLOTH, b=.004, rot=(0, 4, 0))

# ---- hand over to Blender -----------------------------------------------------------------------------------------------------------------------
C = collection("ROOM_Workshop"); MT = {}
def vmat(name, emit=0, leafpic=None):
    """Blender's view of the game's material: painted colour, the tiling picture's roughness is close to .7."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]; vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Col"; sq = nt.nodes.new("ShaderNodeVectorMath"); sq.operation = "MULTIPLY"; nt.links.new(vc.outputs[0], sq.inputs[0]); nt.links.new(vc.outputs[0], sq.inputs[1]); last = sq.outputs[0]; p.inputs["Roughness"].default_value = .7
    if leafpic: t = nt.nodes.new("ShaderNodeTexImage"); t.image = leafpic; br = nt.nodes.new("ShaderNodeVectorMath"); br.operation = "MULTIPLY_ADD"; br.inputs[1].default_value = (1.45,) * 3; br.inputs[2].default_value = (.12,) * 3; k = nt.nodes.new("ShaderNodeVectorMath"); k.operation = "MULTIPLY"; nt.links.new(t.outputs[0], br.inputs[0]); nt.links.new(last, k.inputs[0]); nt.links.new(br.outputs[0], k.inputs[1]); last = k.outputs[0]; df, tl, mx, tr, ma = (nt.nodes.new("ShaderNode" + q) for q in ("BsdfDiffuse", "BsdfTranslucent", "MixShader", "BsdfTransparent", "MixShader")); mx.inputs[0].default_value = .35; [nt.links.new(last, q.inputs[0]) for q in (df, tl)]; nt.links.new(df.outputs[0], mx.inputs[1]); nt.links.new(tl.outputs[0], mx.inputs[2]); nt.links.new(t.outputs[1], ma.inputs[0]); nt.links.new(tr.outputs[0], ma.inputs[1]); nt.links.new(mx.outputs[0], ma.inputs[2]); nt.links.new(ma.outputs[0], nt.nodes["Material Output"].inputs[0])
    nt.links.new(last, p.inputs["Base Color"])
    if emit: nt.links.new(last, p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = emit
    return m
atlas = bpy.data.images.load(os.path.join(OUT, "leaf_atlas.png")); MT = {"solid": vmat("solid"), "glow": vmat("glow", 1.6), "lamp": vmat("lamp", 2.2), "pane": vmat("pane")}; leafm = vmat("leaf", 0, atlas)
head_b = Build(8); hb, b = b, head_b
with b.at(0, 0, 0, k=1.12): head()
b = hb; TEXELS = b.pack(2048); print("LIGHT PICTURE", round(TEXELS, 1), "texels per metre,", len(b.charts), "patches"); MT["baked"] = vmat("baked"); parts = b.emit("room", C, MT); wood = pl.build("tree", C, (MT["solid"], leafm, MT["glow"])); hd = head_b.emit("robotHead", C, MT)
by = {o.data.materials[0].name.split(".")[0]: o for o in wood}; leaves = by["leaf"]; leaves.name = "room_leaves"; solid = join([parts["solid"], by["solid"]], "room_solid"); hj = join([hd["solid"], hd["glow"]], "robotHead"); hj.location = B((RX, 1.255 * 1.12, RZ)); hj.rotation_euler = (0, 0, math.radians(RY))
pics = []
for k_, (V, U, F) in PICS.items():
    o = obj("picture_" + k_, V, F, C, mat=principled("picture_" + k_, (.03, .035, .07), .6)); uv = o.data.uv_layers.new(name="UVMap"); [setattr(uv.data[l.index], "uv", U[l.vertex_index]) for l in o.data.loops]; pics.append(o)
print("WORKSHOP", {o.name: tris(o) for o in C.objects}, "crystals", [[round(float(v), 2) for v in p] for p, _ in HANG], flush=True)
SPOTS = dict(lamps=LAMPS, hang=HANG, win=WIN, tree=(TX, TZ), desk=(DX, DZ), easel=(EX, EZ, ERY))
