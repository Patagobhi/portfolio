"""Wild flowers: single plants, never bunches. Six kinds in several forms, each with a near and a far version grown from the same plan, so they can dissolve into each other.
Petals and leaves are bent cards cut from one painted picture (flower atlas). Everything is one material: a kind costs one draw call.
Atlas channels: r = brightness, g = towards cream (eyes, shine), b = towards a deeper tone of the same colour (throats, veins), a = shape.
Run with ROOT defined. Writes _export/flower_atlas.png and _export/flowers.glb."""
import os, sys; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit, plants; importlib.reload(simkit); importlib.reload(plants); from simkit import *; from plants import *
OUT = os.path.join(ROOT, "blender-projects", "_export"); COLS, ROWS, PX = 5, 4, 256
NAMES = ("daisyPetal", "cosmosPetal", "poppyPetal", "bell", "pea", "cupPetal", "disc", "poppyHeart", "blade", "feather", "palm", "lobed", "stem", "bud", "spikeFar", "bellFar", "daisyTop", "cosmosTop", "poppyTop", "cupTop")
AT = {n: (i % COLS, i // COLS) for i, n in enumerate(NAMES)}
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---- the picture ---------------------------------------------------------------------------------------------------------------------
def atlas():
    S = PX * 2; gy, gx = np.mgrid[0:S, 0:S]; u, v = (gx + .5) / S * 2 - 1, (gy + .5) / S; K = S / 2.2; T = {}
    inside = lambda w, top: np.clip((w - np.abs(u)) * K * .9 + .5, 0, 1) * np.clip((top - v) * K * 1.8 + .5, 0, 1)
    z = np.zeros_like(u); pack4 = lambda r, g, b_, a: np.stack([np.clip(q, 0, 1) for q in np.broadcast_arrays(r, g, b_, a)], -1)
    # petals: foot at the bottom, tip at the top
    w = .90 * (.40 + .60 * np.sin(math.pi * np.clip(v * .70 + .13, 0, 1)) ** .8); T["daisyPetal"] = pack4(.74 + .18 * sst(0, .5, v) - .16 * np.exp(-((np.abs(u) - .30) / .08) ** 2) * sst(.05, .3, v) + .04 * np.cos(u * 30), .25 * sst(.3, .9, v), .55 * sst(.30, .0, v), inside(w, .965 - .13 * np.abs(u) ** 2.4 - .035 * np.cos(u * 10) ** 2 * sst(.5, .1, np.abs(u))))
    w = .94 * sst(-.10, .74, v) ** .75; q = u / np.maximum(w, .06); T["cosmosPetal"] = pack4(.78 + .08 * np.cos(q * 15) + .06 * np.cos(q * 31 + 1) + .08 * v, .12 * sst(.6, 1, v), .75 * sst(.34, .04, v) + .22 * (np.cos(q * 15) < -.6) * sst(.9, .3, v), inside(w, .935 + .035 * np.cos(u * math.pi * 3.1) - .17 * np.abs(u) ** 3))
    w = .97 * sst(-.12, .50, v) ** .62; q = u / np.maximum(w, .06); T["poppyPetal"] = pack4(.76 + .05 * np.sin(q * 26 + 3 * v) + .05 * np.sin(q * 47 + 1) + .13 * v, .16 * sst(.55, 1, v) * (.6 + .4 * np.sin(q * 9)), sst(.30, .17, v + .05 * np.cos(q * 8)) + .15 * sst(.03, .0, np.abs(np.abs(q) - .96)), inside(w, .945 - .24 * np.abs(u) ** 2.6 + .018 * np.sin(u * 19) + .012 * np.sin(u * 37 + 1)))
    th = (u + 1) * math.pi; T["bell"] = pack4(.70 + .10 * np.cos(5 * th) + .16 * v, .25 * sst(.72, .95, v), .45 * sst(.25, 0, v) + .5 * np.exp(-((np.abs(np.cos(2.5 * th)) - 1) / .012) ** 2), np.clip((.97 - .24 * (1 - np.abs(np.cos(2.5 * th))) ** .8 - v) * K * 1.6 + .5, 0, 1))
    el = lambda cx, cy, rx, ry, rot=0: (lambda X, Y: (X / rx) ** 2 + (Y / ry) ** 2)((u - cx) * math.cos(rot) + (v * 2 - 1 - cy) * math.sin(rot), -(u - cx) * math.sin(rot) + (v * 2 - 1 - cy) * math.cos(rot)); cut = lambda d, s=60: np.clip((1 - d) * s * .5 + .5, 0, 1)
    ban, wl, wr, keel = el(0, .42, .70, .50), el(-.30, -.28, .40, .62, -.35), el(.30, -.28, .40, .62, .35), el(0, -.46, .20, .40); a = np.maximum.reduce([cut(ban), cut(wl), cut(wr)]); low = np.maximum(cut(wl), cut(wr)); r_ = .80 - .18 * np.exp(-(u / .05) ** 2) * (v > .55); r_ = np.where(low > .5, .92 - .25 * np.clip(np.minimum(wl, wr), 0, 1) ** 3, r_); T["pea"] = pack4(r_, .75 * np.clip(1 - el(0, .22, .30, .22), 0, 1) ** .7 * (low < .5), .45 * cut(keel) + .3 * (ban > .75) * (low < .5), a)
    w = .95 * sst(-.10, .62, v) ** .7; T["cupPetal"] = pack4(.80 + .12 * v + .04 * np.cos(u * 22), .45 * np.exp(-((u + .22) / .22) ** 2 - ((v - .66) / .14) ** 2), .55 * sst(.34, .05, v), inside(w, .95 - .27 * np.abs(u) ** 2.5))
    X, Y = u, v * 2 - 1; rr = np.hypot(X, Y); ang = np.arctan2(Y, X)
    def dots(n, R, size): 
        d = np.full_like(u, 9.); k = np.arange(n); qr, qa = R * np.sqrt((k + .5) / n), k * 2.39996
        for a_, b_ in zip(qr * np.cos(qa), qr * np.sin(qa)): d = np.minimum(d, np.hypot(X - a_, Y - b_))
        return np.clip(1 - d / size, 0, 1)
    dt = dots(190, .90, .085); T["disc"] = pack4(.45 + .55 * dt ** .6, .35 * dt ** 3 * sst(.3, .9, rr), .55 * sst(.45, .1, rr) + .5 * sst(.8, .97, rr), cut(rr / .95))
    rays = np.abs(np.cos(ang * 5)) ** 6 * (rr < .34); st = np.zeros_like(u)
    for i in range(46): a_ = i * 2.39996; q = .48 + .40 * ((i * .618) % 1); st = np.maximum(st, np.clip(1 - np.hypot(X - math.cos(a_) * q, Y - math.sin(a_) * q) / .055, 0, 1) ** .5); da = np.abs((ang - a_ + math.pi) % TAU - math.pi) * rr; st = np.maximum(st, .55 * np.clip(1 - da / .016, 0, 1) * (rr < q) * (rr > .3))
    T["poppyHeart"] = pack4(np.where(rr < .36, .55 + .4 * rays, .35 + .6 * st), .5 * rays + .35 * st ** 2, .35 * (rr < .36), np.maximum(cut(rr / .38), (st > .3) * 1.))
    # leaves
    def rib(q): return np.exp(-(u / .035) ** 2) + .55 * np.clip(np.cos((v * 1.0 - np.abs(u) * .42) * q) * 3 - 2, 0, 1)
    w = .86 * np.sin(math.pi * np.clip(v * .96 + .02, 0, 1) ** .80) ** .85; T["blade"] = pack4(.66 + .16 * v + .20 * rib(52) - .10 * np.abs(u), z, .5 * sst(.25, 0, v), inside(w, .985))
    def seg(P): # distance to a set of lines, in cell units
        d = np.full_like(u, 9.)
        for (x0, y0), (x1, y1), t0, t1 in P: dx, dy = x1 - x0, y1 - y0; t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy), 0, 1); d = np.minimum(d, np.hypot(X - x0 - dx * t, Y - y0 - dy * t) / (t0 + (t1 - t0) * t))
        return d
    L = [((0, -1), (0, .95), .035, .018)]
    for i in range(9):
        y = -.78 + i * .185; l = .80 * math.sin(math.pi * min(1, (i + 1.6) / 10.5)) ** .8
        for s_ in (-1, 1): e = (s_ * l, y + l * .62); L.append(((0, y), e, .026, .016)); L += [((s_ * l * f, y + l * .62 * f), (s_ * l * f + s_ * l * g, y + l * .62 * f + l * h), .02, .012) for f, g, h in ((.42, .10, .20), (.66, .10, .15))]
    d = seg(L); T["feather"] = pack4(.68 + .2 * v, z, .4 * sst(.2, 0, v), np.clip((1.25 - d) * 6, 0, 1))
    a, r_ = z.copy(), z + .7
    for i in range(7): t = (i - 3) * .66; lx, ly = X * math.cos(t) - (Y + .18) * math.sin(t), X * math.sin(t) + (Y + .18) * math.cos(t); l = 1.02 - .07 * abs(i - 3); k = np.clip(ly / l, 0, 1); hw = .155 * np.sin(math.pi * k ** .8) ** .8; m = np.clip((hw - np.abs(lx)) * K * .9 + .5, 0, 1) * (ly > 0) * (ly < l); r_ = np.where(m > a, .62 + .22 * k + .22 * np.exp(-(lx / .018) ** 2), r_); a = np.maximum(a, m)
    T["palm"] = pack4(r_, z, .5 * sst(.3, 0, np.hypot(X, Y + .18)), a)
    w = .90 * np.sin(math.pi * np.clip(v * .94 + .03, 0, 1) ** .85) ** .8 * (.34 + .66 * np.abs(np.sin((v + np.abs(u) * -.22) * math.pi * 5.2)) ** .7); T["lobed"] = pack4(.66 + .16 * v + .20 * rib(33), z, .5 * sst(.25, 0, v), inside(w, .98))
    T["stem"] = pack4(.74 + .10 * np.cos(u * 9) + .05 * np.cos(u * 23 + v * 3), z, z, z + 1); T["bud"] = pack4(.68 + .18 * np.cos(u * math.pi * 5) + .1 * v, z, .3 * sst(.3, 0, v), z + 1)
    # whole blossoms from above and the side, put together from the petals: the far version
    def sample(t, pu, pv): i, j = np.clip(((pu + 1) / 2 * S).astype(int), 0, S - 1), np.clip((pv * S).astype(int), 0, S - 1); o = T[t][j, i].copy(); o[..., 3] *= (np.abs(pu) < .99) & (pv > 0) & (pv < .995); return o
    def over(a_, b_): k = b_[..., 3:]; o = a_ * (1 - k) + b_ * k; o[..., 3] = np.maximum(a_[..., 3], b_[..., 3]); return o
    def top(petal, n, L_, W_, r0, heart, rh, layers=1, seed=1):
        q = random.Random(seed); c = np.dstack([z + .6, z, z + .4, z])
        for k in [*range(0, n, 2), *range(1, n, 2)]: a_ = k / n * TAU + q.uniform(-.05, .05); px, py = X * math.cos(a_) - Y * math.sin(a_), X * math.sin(a_) + Y * math.cos(a_); s_ = sample(petal, px / (W_ / 2), (py - r0) / (L_ * q.uniform(.93, 1.0))); s_[..., 0] *= q.uniform(.88, 1.0) * (1 - .18 * np.clip(np.abs(px) / (W_ / 2), 0, 1) ** 4); c = over(c, s_)
        if heart: i, j = np.clip(((X / rh + 1) / 2 * S).astype(int), 0, S - 1), np.clip(((Y / rh + 1) / 2 * S).astype(int), 0, S - 1); s_ = T[heart][j, i].copy(); s_[..., 3] *= (np.abs(X) < rh) & (np.abs(Y) < rh); c = over(c, s_)
        return c
    T["daisyTop"] = top("daisyPetal", 15, .76, .31, .20, None, 0); T["cosmosTop"] = top("cosmosPetal", 8, .90, .76, .06, None, 0); T["poppyTop"] = top("poppyPetal", 5, .92, 1.25, .04, None, 0); T["cupTop"] = top("cupPetal", 5, .90, 1.02, .05, None, 0)
    c = np.dstack([z + .6, z, z + .4, z]); q = random.Random(3)
    for row in range(15):
        f = row / 14; y = -.94 + 1.80 * f ** .92; s0 = .30 * (1 - f * .72); wd = .46 * (1 - f * .80); m = max(1, round(4 * (1 - f) + 1.4))
        for k in range(m): x = (k - (m - 1) / 2) / max(1, m - 1) * 2 * wd if m > 1 else 0; s_ = sample("pea", (X - x) / s0, (Y - y) / s0 * .5 + .5); s_[..., 0] *= .72 + .28 * (1 - abs(x) / .5); c = over(c, s_)
    T["spikeFar"] = c; yy = v; hw = .34 + .18 * sst(.2, .9, yy) + .26 * sst(.75, 1, yy); hw *= sst(-.02, .16, yy) ** .5; T["bellFar"] = pack4(.66 + .2 * yy - .12 * np.abs(u), .25 * sst(.8, 1, yy), .4 * sst(.3, 0, yy) + .4 * np.exp(-(u / .04) ** 2), inside(hw, .97 - .12 * np.abs(np.sin(u * 5.2))))
    img = np.zeros((ROWS * PX, COLS * PX, 4), np.float32)
    for n, (cx, cy) in AT.items(): t = T[n].reshape(PX, 2, PX, 2, 4); al = t[..., 3:].mean((1, 3)); img[cy * PX:(cy + 1) * PX, cx * PX:(cx + 1) * PX] = np.concatenate([t[..., :3].mean((1, 3)), al], -1)
    o = bpy.data.images.new("flower_atlas", COLS * PX, ROWS * PX, alpha=True, is_data=True); o.alpha_mode = "CHANNEL_PACKED"; o.pixels.foreach_set(img.ravel()); o.filepath_raw = os.path.join(OUT, "flower_atlas.png"); o.file_format = "PNG"; o.save(); return o

# ---- how a flower is put together -----------------------------------------------------------------------------------------------------
GREEN, PETAL = .75, 1.0                                                                               # _light.a tells the shader what may change colour
def uv(cell, a, b_): cx, cy = AT[cell]; e = .012; return ((cx + e + (1 - 2 * e) * np.clip(a, 0, 1)) / COLS, (cy + e + (1 - 2 * e) * np.clip(b_, 0, 1)) / ROWS)
def axes(up): up = unit(up); a = unit(np.cross(up, (.31, .07, 1))); return up, a, np.cross(up, a)
def card(p, c, d, up, L, W, e0, e1, cell, c0, c1, rows=2, cup=.25, kind=PETAL, ao=(.6, 1), twist=0., cols=2):
    """One petal or leaf: starts at c along d, rises at angle e0 and ends at e1, hollow across by cup."""
    s_ = np.cross(up, d); V, N_, U, C_, A = [], [], [], [], []; q = np.array(c, float); xs = np.linspace(-1, 1, cols + 1)
    for j in range(rows + 1):
        t = j / rows; e = e0 + (e1 - e0) * t; f = d * math.cos(e) + up * math.sin(e); n = up * math.cos(e) - d * math.sin(e)
        if j: q = q + f * L / rows
        s2 = unit(s_ * math.cos(twist * t) + n * math.sin(twist * t))
        for x in xs: V.append(q + s2 * x * W / 2 + n * cup * W * x * x * (.3 + .7 * t)); N_.append(unit(n - s2 * x * cup * 1.3 + up * .35)); U.append(uv(cell, x * .5 + .5, t)); C_.append(mix(c0, c1, t)); A.append(mix(ao[0], ao[1], t))
    k = cols + 1; p.add(p.l, V, N_, U, C_, A, [(j * k + i, (j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1) for j in range(rows) for i in range(cols)], kind)
def stalk(p, P, r0, r1, c0, c1, rows=3, sides=3):
    Q = keys(np.linspace(0, 1, rows + 1), [(t, *q) for t, q in zip(np.linspace(0, 1, len(P)), P)]); T_, A_, B_ = frames(Q, (.3, .1, 1)); V, N_, U, C_, AO = [], [], [], [], []
    for j in range(rows + 1):
        t = j / rows
        for i in range(sides + 1): a = i / sides * TAU; n = A_[j] * math.cos(a) + B_[j] * math.sin(a); V.append(Q[j] + n * (r0 + (r1 - r0) * t)); N_.append(unit(n + np.array((0, .5, 0)))); U.append(uv("stem", i / sides, t)); C_.append(mix(c0, c1, t)); AO.append(.35 + .65 * min(1, max(0, Q[j][1]) / .22))
    k = sides + 1; p.add(p.l, V, N_, U, C_, AO, [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(rows) for i in range(sides)], GREEN); return Q
def dome(p, c, up, R, H, cell, c0, c1, n=8, rings=2, kind=PETAL, back=False):
    up, a, b_ = axes(up); V, N_, U, C_ = [c + up * H], [up], [uv(cell, .5, .5)], [c0]
    for j in range(1, rings + 1):
        t = j / rings; q = math.sin(t * math.pi / 2)
        for i in range(n): w = i / n * TAU; d = a * math.cos(w) + b_ * math.sin(w); V.append(c + d * R * q + up * H * math.cos(t * math.pi / 2)); N_.append(unit(d * q + up * (1.1 - q))); U.append(uv(cell, .5 + .47 * q * math.cos(w), .5 + .47 * q * math.sin(w))); C_.append(mix(c0, c1, t))
    F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + (j - 1) * n + i, 1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j - 1) * n + (i + 1) % n) for j in range(1, rings) for i in range(n)]; p.add(p.l, V, N_, U, C_, [1] * len(V), F, kind)
def face(p, c, up, R, sink, cell, c0, c1, n=7):
    """The far version of a blossom: a shallow cup with the whole flower painted on it."""
    up, a, b_ = axes(up); V, N_, U, C_ = [np.array(c)], [up], [uv(cell, .5, .5)], [mix(c0, c1, .35)]
    for i in range(n): w = i / n * TAU; d = a * math.cos(w) + b_ * math.sin(w); V.append(c + d * R + up * sink); N_.append(unit(up + d * .25)); U.append(uv(cell, .5 + .5 * math.cos(w), .5 + .5 * math.sin(w))); C_.append(c1)
    p.add(p.l, V, N_, U, C_, [1] * (n + 1), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], PETAL)
def calyx(p, c, up, R, H, col): up, a, b_ = axes(up); V = [c - up * H] + [c + (a * math.cos(t) + b_ * math.sin(t)) * R for t in np.linspace(0, TAU, 6)[:-1]]; p.add(p.l, V, [-up] + [unit(v - c - up * .2 * R) for v in V[1:]], [uv("bud", .5, 0)] + [uv("bud", i / 5, .8) for i in range(5)], [col] * 6, [.7] * 6, [(0, 1 + (i + 1) % 5, 1 + i) for i in range(5)], GREEN)

G0, G1, G2 = lin("#0f4f4a"), lin("#1c7d68"), lin("#63c79a"); GOLD, GOLD2 = lin("#e08a16"), lin("#ffc63a"); DARK = lin("#3a1a33")
class Flower:
    """A plan first, then drawn near (far=False) or far; both come from the same random numbers."""
    def __init__(s, seed, far): s.p = Plant(seed); s.r = random.Random(seed * 7 + 1); s.far = far
    def stem(s, x, z, h, lean, az, bow=.35, r0=.0052, r1=.0030, foot=-.03, rows=4):
        d = np.array((math.sin(az), 0, math.cos(az))); top = np.array((x, h, z)) + d * lean * h; P = [np.array((x, foot, z)), np.array((x, h * .5, z)) + d * lean * h * (.5 - bow), top]; Q = stalk(s.p, P, r0, r1, G0, mix(G1, G2, .35), 2 if s.far else rows); return Q, unit(Q[-1] - Q[-2])
    def rosette(s, x, z, n, L, W, cell, e=(.25, .75), droop=.9):
        for i in range(n):
            a = i * 2.39996 + s.r.uniform(-.4, .4); l, e0, tw = L * s.r.uniform(.7, 1.15), s.r.uniform(*e), s.r.uniform(-.5, .5); g = s.r.random()
            if s.far and i % 2: continue
            k = 1.3 if s.far else 1; d = np.array((math.sin(a), 0, math.cos(a))); card(s.p, np.array((x, .004, z)) + d * .006, d, np.array((0., 1, 0)), l, W * l * k, e0, e0 - droop, cell, mix(G0, G1, .3 + .4 * g), mix(G1, G2, .3 + .6 * g), 1 if s.far else 2, .18, GREEN, (.35, .95), tw)
    def leafon(s, Q, t, az, L, W, cell, e0=.7, e1=-.1):
        i = t * (len(Q) - 1); j = min(len(Q) - 2, int(i)); c = Q[j] + (Q[j + 1] - Q[j]) * (i - j); g, l = s.r.random(), L * s.r.uniform(.8, 1.15); d = np.array((math.sin(az), 0, math.cos(az))); card(s.p, c, d, np.array((0., 1, 0)), l, W * l, e0, e1, cell, mix(G0, G1, .6), mix(G1, G2, .3 + .6 * g), 1 if s.far else 2, .15, GREEN, (.6, 1), s.r.uniform(-.3, .3))
    def bloom(s, c, up, n, L, W, e0, e1, petal, top, c0, c1, heart, rh, hh, h0, h1, rows=2, cup=.2, wild=.10, layers=1, cols=2):
        """Petals round a heart, each a little different from its neighbour."""
        up, a, b_ = axes(up); ph = s.r.random() * 6; J = [[s.r.uniform(-1, 1) for _ in range(5)] for _ in range(n)]
        if s.far: R = rh * .6 + L * (math.cos(e0) + math.cos(e1)) / 2; face(s.p, c + up * hh * .1, up, R, L * (math.sin(e0) + math.sin(e1)) / 2, top, c0, c1); dome(s.p, c, up, rh, hh, heart, h0, h1, 5, 1); return
        calyx(s.p, c, up, rh * .95, rh * 1.5, G1)
        for k in range(n):
            j = J[k]; t = ph + k / n * TAU + j[0] * .5 / n; d = a * math.cos(t) + b_ * math.sin(t); inner = (k % 2) * .5 if layers > 1 else 0; card(s.p, c + d * rh * .62 + up * (.0012 * (k % 3)), d, up, L * (1 + j[1] * .09), W * (1 + j[4] * .08), e0 + j[2] * wild + inner * .25, e1 + j[3] * wild * 2 + inner * .2, petal, mix(c0, c1, .1 + .05 * j[1]), c1 * (1 + .07 * j[4]), rows, cup, PETAL, (.55, 1), j[0] * .18, cols)
        dome(s.p, c, up, rh, hh, heart, h0, h1, 8, 2)
    def bud(s, c, up, R, L, col): up, a, b_ = axes(up); k = 4 if s.far else 5; P = [(.0, 0), (.9, .30), (.75, .72), (0., 1)]; V, N_, U, C_ = [], [], [], []; [(V.append(c + (a * math.cos(i / k * TAU) + b_ * math.sin(i / k * TAU)) * R * q + up * L * y), N_.append(unit((a * math.cos(i / k * TAU) + b_ * math.sin(i / k * TAU)) * max(q, .1) + up * (y - .3))), U.append(uv("bud", i / k, y)), C_.append(col if y > .8 else mix(G1, G2, .3))) for q, y in P for i in range(k + 1)]; s.p.add(s.p.l, V, N_, U, C_, [.9] * len(V), [(j * (k + 1) + i, j * (k + 1) + i + 1, (j + 1) * (k + 1) + i + 1, (j + 1) * (k + 1) + i) for j in range(3) for i in range(k)], GREEN)

def daisy(seed, far, stems):
    f = Flower(seed, far); r = f.r; f.rosette(0, 0, 7, .105, .42, "blade", (.15, .6), .75)
    for i, (h, kind) in enumerate(stems):
        az = i * 2.4 + r.uniform(-.5, .5); x, z = math.sin(az) * .025 * i, math.cos(az) * .025 * i; Q, up = f.stem(x, z, h * r.uniform(.92, 1.06), r.uniform(.10, .30), az); f.leafon(Q, .35, az + 2, .05, .36, "blade"); up = unit(up + np.array((r.uniform(-.35, .35), 0, r.uniform(-.35, .35)))); c0, c1 = r.choice(((lin("#f6d7c4"), lin("#fffaf2")), (lin("#f3b9d2"), lin("#fff0f6"))))
        if kind == "bud": f.bud(Q[-1], up, .008, .019, c1)
        else: e = {"open": (.10, -.16), "half": (.75, .45), "old": (-.05, -.65)}[kind]; f.bloom(Q[-1], up, r.choice((14, 15, 16)), .037, .0155, *e, "daisyPetal", "daisyTop", c0, c1, "disc", .0145, .0085, GOLD2, GOLD, 2, .12, .10, 2, 1)
    return f.p
def cosmos(seed, far, stems, tint):
    f = Flower(seed, far); r = f.r
    for i, (h, kind) in enumerate(stems):
        az = i * 2.2 + r.uniform(-.4, .4); Q, up = f.stem(math.sin(az) * .02 * i, math.cos(az) * .02 * i, h * r.uniform(.94, 1.05), r.uniform(.10, .26), az, .28, .0046, .0024)
        for t in (.16, .34, .52, .68): a = r.uniform(0, 6.3); [f.leafon(Q, t, a + s_ * 1.57, .105 * (1.15 - t * .7), .62, "feather", .75, .1) for s_ in ((1, -1) if not far else (1,))]
        up = unit(up + np.array((r.uniform(-.55, .55), -.1, r.uniform(-.55, .55)))); c0, c1 = tint[i % len(tint)]
        if kind == "bud": f.bud(Q[-1], up, .008, .017, c0)
        else: f.bloom(Q[-1], up, 8, .046, .037, *((.16, -.10) if kind == "open" else (.85, .55)), "cosmosPetal", "cosmosTop", c0, c1, "disc", .0095, .006, GOLD2, GOLD, 2, .14, .09)
    return f.p
def poppy(seed, far, stems):
    f = Flower(seed, far); r = f.r; f.rosette(0, 0, 6, .15, .46, "lobed", (.35, .9), 1.0)
    for i, (h, kind) in enumerate(stems):
        az = i * 2.5 + r.uniform(-.5, .5); c0, c1 = r.choice(((lin("#d6401c"), lin("#ff8f45")), (lin("#c92a26"), lin("#f8683c")), (lin("#e2671c"), lin("#ffb75c")))); x, z = math.sin(az) * .03 * i, math.cos(az) * .03 * i
        if kind == "bud": d = np.array((math.sin(az), 0, math.cos(az))); P = [np.array((x, -.03, z)), np.array((x, h * .7, z)) + d * .02, np.array((x, h, z)) + d * .045, np.array((x, h * .93, z)) + d * .075]; Q = stalk(f.p, P, .0042, .0026, G0, G2, 3 if far else 6); f.bud(Q[-1], unit(Q[-1] - Q[-2]), .0115, .028, c0); continue
        Q, up = f.stem(x, z, h * r.uniform(.93, 1.06), r.uniform(.10, .28), az, .3, .0044, .0028); up = unit(up + np.array((r.uniform(-.4, .4), 0, r.uniform(-.4, .4)))); e = (1.02, .38) if kind == "open" else (1.35, 1.05)
        f.bloom(Q[-1], up, 5, .054, .068, *e, "poppyPetal", "poppyTop", c0, c1, "poppyHeart", .019, .010, lin("#7fae5a"), DARK, 3, .16, .10, 2)
    return f.p
def lupin(seed, far, stems, tint):
    f = Flower(seed, far); r = f.r
    for i in range(6):                                                                               # fingered leaves, each on its own stalk
        a = i * 2.39996 + r.uniform(-.3, .3); L, S_, ti = r.uniform(.09, .16), r.uniform(.095, .13), r.uniform(.2, .5); d = np.array((math.sin(a), 0, math.cos(a))); c = d * L * .75 + np.array((0, L, 0)); g = r.random()
        if far and i % 2: continue
        stalk(f.p, [np.array((0, -.02, 0)), d * L * .25 + np.array((0, L * .6, 0)), c], .0028, .002, G0, G1, 1 if far else 2); n = unit(np.array((0, 1, 0)) + d * ti); card(f.p, c - d * S_ * .45, unit(d - n * (d @ n)), n, S_, S_ * (1.25 if far else 1), .22, -.30, "palm", mix(G0, G1, .6), mix(G1, G2, .3 + .6 * g), 1 if far else 2, .10, GREEN, (.6, 1))
    for i, (h, full) in enumerate(stems):
        az = i * 2.6 + r.uniform(-.5, .5); Q, up = f.stem(math.sin(az) * .03 * i, math.cos(az) * .03 * i, h, r.uniform(.05, .16), az, .2, .0062, .0026); c0, c1 = tint[i % len(tint)]; a0 = len(Q); base, tip = h * .46, h
        at = lambda y: np.array([np.interp(y, Q[:, 1], Q[:, k]) for k in range(3)]); rows = 10; J = [[r.uniform(-1, 1) for _ in range(6)] for _ in range(rows)]
        if far:
            m, H = at((base + tip) / 2), tip - base
            for k in range(2): d = np.array((math.sin(k * 1.57 + .4), 0, math.cos(k * 1.57 + .4))); W = .034; V = [at(base) - d * W - (0, .012, 0), at(base) + d * W - (0, .012, 0), Q[-1] + d * W + (0, .012, 0), Q[-1] - d * W + (0, .012, 0)]; nn = np.cross(d, (0, 1, 0)); f.p.add(f.p.l, V, [unit(nn * .4 + np.array((0, .8, 0)))] * 4, [uv("spikeFar", 0, 0), uv("spikeFar", 1, 0), uv("spikeFar", 1, 1), uv("spikeFar", 0, 1)], [c0, c0, c1, c1], [.8, .8, 1, 1], [(0, 1, 2, 3)], PETAL)
            continue
        for w in range(rows):
            t = w / (rows - 1); y = base + (tip - base) * (t ** .92) * .97; n = 6 if t < .55 else 5 if t < .8 else 3; S_ = .039 * (1 - .62 * t); c = at(y); young = t > full
            for k in range(n):
                j = J[w][k % 6]; a = k / n * TAU + w * .55 + j * .15; d = np.array((math.sin(a), 0, math.cos(a))); lift = mix(.10, .75, t) + j * .10; o = unit(d + np.array((0, lift, 0))); v_ = unit(np.array((0, 1, 0)) - o * o[1]); q0 = c + d * (.0045 + S_ * .10); card(f.p, q0 - v_ * S_ * .25, unit(o * .55 + v_ * .85), unit(o - v_ * .3), S_ * (1.0 if not young else .8), S_ * (.95 if not young else .5), -.35, .30, "pea", mix(c0, G2, .5) if young else c0 * (1 + .08 * j), mix(c1, G2, .35) if young else c1, 1, .22, PETAL, (.65, 1), j * .2)
    return f.p
def bells(seed, far, stems):
    f = Flower(seed, far); r = f.r; f.rosette(0, 0, 6, .12, .24, "blade", (.5, 1.1), .9)
    for i, (h, m) in enumerate(stems):
        az = i * 2.7 + r.uniform(-.5, .5); d = np.array((math.sin(az), 0, math.cos(az))); P = [np.array((0, -.03, 0)) + d * .01 * i, np.array((0, h * .55, 0)) + d * .02, np.array((0, h * .92, 0)) + d * .07, np.array((0, h * .96, 0)) + d * .15]; Q = stalk(f.p, P, .0046, .0018, G0, G2, 4 if far else 8); f.leafon(Q, .3, az + 1.2, .085, .2, "blade"); f.leafon(Q, .48, az - 1.8, .07, .2, "blade"); sd = np.array((d[2], 0, -d[0]))
        for k in range(m):
            t = .56 + .44 * k / max(1, m - 1); x = t * (len(Q) - 1); j = min(len(Q) - 2, int(x)); c = Q[j] + (Q[j + 1] - Q[j]) * (x - j); s_ = (1 if k % 2 else -1) * r.uniform(.5, 1); L = .037 * (1.08 - .42 * (k / m)) * r.uniform(.92, 1.08); dn = unit(np.array((0, -1, 0)) + sd * s_ * .45 + d * r.uniform(0, .4)); c2 = c + sd * s_ * .012 - np.array((0, .012, 0)); c0, c1 = r.choice(((lin("#5b36c4"), lin("#a98bf5")), (lin("#6a3fd0"), lin("#c3a4ff"))))
            if far: s2 = unit(np.cross(dn, (.3, .2, 1))); W = L * .62; f.p.add(f.p.l, [c2 - s2 * W, c2 + s2 * W, c2 + s2 * W + dn * L, c2 - s2 * W + dn * L], [unit(np.array((0, .8, 0)) - dn * .2)] * 4, [uv("bellFar", 0, 0), uv("bellFar", 1, 0), uv("bellFar", 1, 1), uv("bellFar", 0, 1)], [c0, c0, c1, c1], [.75, .75, 1, 1], [(0, 1, 2, 3)], PETAL); continue
            stalk(f.p, [c, c2], .0013, .0013, G1, G1, 1); up, a, b_ = axes(dn); n = 7; V, N_, U, C_ = [], [], [], []
            for q, y in ((.16, 0), (.50, .16), (.58, .55), (.98, 1.0)):
                for e in range(n + 1): w = e / n * TAU; o = a * math.cos(w) + b_ * math.sin(w); V.append(c2 + o * L * .52 * q + dn * L * y); N_.append(unit(o + np.array((0, .35, 0)))); U.append(uv("bell", e / n, y)); C_.append(mix(c0, c1, y))
            f.p.add(f.p.l, V, N_, U, C_, [.8] * len(V), [(j_ * (n + 1) + e, j_ * (n + 1) + e + 1, (j_ + 1) * (n + 1) + e + 1, (j_ + 1) * (n + 1) + e) for j_ in range(3) for e in range(n)], PETAL)
    return f.p
def buttercup(seed, far, m, spread):
    f = Flower(seed, far); r = f.r; f.rosette(0, 0, 6, .085, .95, "lobed", (.3, .9), .9)
    for i in range(m):
        az = i * 2.39996 + r.uniform(-.4, .4); Q, up = f.stem(math.sin(az) * .02, math.cos(az) * .02, r.uniform(.15, .27), r.uniform(.25, .6) * spread, az, .2, .0030, .0018, rows=3); up = unit(up + np.array((r.uniform(-.5, .5), .4, r.uniform(-.5, .5))))
        if i == m - 1: f.bud(Q[-1], up, .0055, .010, lin("#f2b53a")); continue
        f.bloom(Q[-1], up, 5, .0185, .0215, *((.55, .20) if r.random() < .7 else (1.0, .7)), "cupPetal", "cupTop", lin("#e59a1c"), lin("#ffd452"), "disc", .0055, .0038, lin("#ffd766"), lin("#c98416"), 2, .22, .10, cols=1)
    return f.p

PINK = ((lin("#c9449c"), lin("#f59ad2")), (lin("#e58ac0"), lin("#ffdcef"))); DEEP = ((lin("#a8277f"), lin("#e565b4")), (lin("#c9449c"), lin("#f59ad2"))); VIO = ((lin("#5f34bd"), lin("#b492f5")), (lin("#7a3fc4"), lin("#d0a6f7"))); MAG = ((lin("#9c2f95"), lin("#ea8fd6")), (lin("#7a3fc4"), lin("#c99bf2")))
KINDS = {
    "daisyA": lambda f: daisy(3, f, ((.40, "open"), (.31, "half"), (.22, "bud"))), "daisyB": lambda f: daisy(8, f, ((.34, "open"), (.38, "old"), (.27, "open"), (.24, "bud"))), "daisyC": lambda f: daisy(15, f, ((.36, "open"),)),
    "cosmosA": lambda f: cosmos(21, f, ((.50, "open"), (.40, "open"), (.34, "bud")), PINK), "cosmosB": lambda f: cosmos(27, f, ((.46, "open"), (.36, "half")), DEEP),
    "poppyA": lambda f: poppy(31, f, ((.42, "open"), (.34, "bud"))), "poppyB": lambda f: poppy(36, f, ((.36, "open"), (.44, "half"), (.28, "bud"))),
    "lupinA": lambda f: lupin(41, f, ((.54, .80), (.40, .6)), VIO), "lupinB": lambda f: lupin(47, f, ((.48, .72),), MAG),
    "bellsA": lambda f: bells(51, f, ((.36, 5), (.28, 4))), "bellsB": lambda f: bells(55, f, ((.33, 6),)),
    "cupsA": lambda f: buttercup(61, f, 5, 1.0), "cupsB": lambda f: buttercup(66, f, 3, .8),
}
if __name__ != "flowers_only_functions":
    import time; t0 = time.time(); pic = atlas(); FC = collection("FLOWERS"); SIZE = {"daisy": 1.52, "cosmo": 1.38, "poppy": 1.46, "lupin": 1.30, "bells": 1.62, "cupsA": 1.66, "cupsB": 1.66}; stats = {}
    fm = bpy.data.materials.new("flower"); fm.use_nodes = True; nt = fm.node_tree; N = lambda k, **kw: (lambda n: [setattr(n, a, v) for a, v in kw.items()] and n or n)(nt.nodes.new("ShaderNode" + k)); vc = N("VertexColor", layer_name="Col"); sq = N("VectorMath", operation="MULTIPLY"); tx = N("TexImage", image=pic); sp = N("SeparateColor"); br = N("VectorMath", operation="SCALE"); dp = N("VectorMath", operation="MULTIPLY"); m1, m2 = N("Mix", data_type="RGBA"), N("Mix", data_type="RGBA"); df, tl, ms, tr, ma = N("BsdfDiffuse"), N("BsdfTranslucent"), N("MixShader"), N("BsdfTransparent"), N("MixShader"); ln = nt.links.new
    ln(vc.outputs[0], sq.inputs[0]); ln(vc.outputs[0], sq.inputs[1]); ln(tx.outputs[0], sp.inputs[0]); ln(sq.outputs[0], dp.inputs[0]); ln(sq.outputs[0], dp.inputs[1]); ln(sp.outputs[2], m1.inputs[0]); ln(sq.outputs[0], m1.inputs[6]); ln(dp.outputs[0], m1.inputs[7]); ln(sp.outputs[1], m2.inputs[0]); ln(m1.outputs[2], m2.inputs[6]); m2.inputs[7].default_value = (1, .93, .78, 1); ln(m2.outputs[2], br.inputs[0]); mu = N("Math", operation="MULTIPLY"); mu.inputs[1].default_value = 1.15; ln(sp.outputs[0], mu.inputs[0]); ln(mu.outputs[0], br.inputs["Scale"]); [ln(br.outputs[0], q.inputs[0]) for q in (df, tl)]; ms.inputs[0].default_value = .35; ln(df.outputs[0], ms.inputs[1]); ln(tl.outputs[0], ms.inputs[2]); ln(tx.outputs[1], ma.inputs[0]); ln(tr.outputs[0], ma.inputs[1]); ln(ms.outputs[0], ma.inputs[2]); ln(ma.outputs[0], nt.nodes["Material Output"].inputs[0])
    for name, fn in KINDS.items():
        for far in (False, True):
            p = fn(far); SCALE = SIZE[name[:5]]; p.l["v"] = [(x * SCALE, y * SCALE, z * SCALE) for x, y, z in p.l["v"]]; o = p.build(name + ("Mid" if far else ""), FC, (fm, fm, fm))[0]; o.name = o.data.name = name + ("Mid" if far else ""); V = np.array(p.l["v"]); stats[o.name] = (tris(o), round(float(V[:, 1].max()), 2), round(float(np.hypot(V[:, 0], V[:, 2]).max()), 2))
    print("FLOWERS", stats, round(time.time() - t0, 1), flush=True)
    bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in FC.objects]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "flowers.glb"), export_format="GLB", use_selection=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_image_format="NONE")
