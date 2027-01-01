"""The cliff that carries the island and the floating islands round it: layered rock with ledges, cracks and hanging spires, turf lapping over the rim, buildings, trees and roots.
Needs _export/coast.json (rim radius and height every half degree, written by tools/blender/coast.mjs). Writes _export/islands.glb with keel, isletA (cottage and waterfall), isletB (shrine), isletC (observatory), isletD (windmill).
Each has up to four parts: solid, leaf, glow, fall."""
import os, sys, json, time; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit, plants, joinery; [importlib.reload(m) for m in (simkit, plants, joinery)]
from simkit import *; from plants import Plant, pine, broadleaf, bush, faces_of, unit, pack; import plants as PL; from joinery import Build, STONE, WOOD, SLATE, METAL, PAINT, CLOTH; from mathutils.bvhtree import BVHTree; from mathutils import Vector
OUT = os.path.join(ROOT, "blender-projects", "_export"); t0 = time.time(); ONLY = globals().get("ONLY"); ENV = collection("ENVIRONMENT_Islands"); MATS = {k: bpy.data.materials.new(k) for k in ("solid", "leaf", "glow", "fall")}
rg0 = np.random.default_rng(5); T3 = rg0.random((64, 64, 64)).astype(np.float32) * 2 - 1
def n3(x, y, z):                                                                                                                           # smooth value noise in space
    i, j, k = (np.floor(a).astype(int) for a in (x, y, z)); u, v, w = x - i, y - j, z - k; u, v, w = (a * a * (3 - 2 * a) for a in (u, v, w)); g = lambda a, b, c: T3[(i + a) & 63, (j + b) & 63, (k + c) & 63]; m = lambda p, q, t: p + (q - p) * t
    return m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), w)
def fb(x, y, z, n=4): return sum(n3(x * 2.03 ** k + k * 7, y * 2.03 ** k, z * 2.03 ** k) * .5 ** k for k in range(n)) / 1.9
def cells(x, y, z):
    """Broken faces: every cell of space is one flat slab, tilted its own way."""
    i, j, k = (np.floor(a).astype(int) for a in (x, y, z)); best = np.full(x.shape, 9.); out = np.zeros(x.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                I, J, K = (i + a) & 63, (j + b) & 63, (k + c) & 63; px, py, pz = (T3[(I + q) & 63, (J + 2 * q) & 63, (K + 3 * q) & 63] * .5 + .5 for q in (0, 17, 31)); dx, dy, dz = i + a + px - x, j + b + py - y, k + c + pz - z; d = dx * dx + dy * dy + dz * dz
                w = d < best; best = np.where(w, d, best); out = np.where(w, T3[(I + 9) & 63, (J + 5) & 63, K] * .8 + (T3[I, (J + 40) & 63, K] * dx + T3[(I + 50) & 63, J, K] * dy + T3[I, J, (K + 22) & 63] * dz) * 1.3, out)
    return out
ROCK, LIGHT, DARK, MOSS, TIP, WARM = (lin(c) for c in ("#8d7391", "#c79a93", "#473a63", "#12807a", "#4fcfb0", "#b98a92"))

def rim(R, seed, wob=(.17, .07, .03)):
    a = np.linspace(0, TAU, 720, endpoint=False); c, s = np.cos(a), np.sin(a); r = R * (1 + wob[0] * n3(c * 1.4 + seed, s * 1.4, a * 0 + 2) * 1.5 + wob[1] * n3(c * 4 + seed, s * 4, a * 0 + 5) * 1.5 + wob[2] * n3(c * 11, s * 11 + seed, a * 0 + 8) * 1.5); return r
def body(name, r, top, depth, faces, seed, spires=7, na=300, nt=84, under=True):
    """Rock below a rim r(angle) at height top(angle, share of the radius). Returns world points, normals, uv, colour and shade per corner."""
    g = np.random.default_rng(seed); R = float(np.mean(r)); k = np.linspace(0, 720, na, endpoint=False); a = k / 720 * TAU; rr = np.interp(k, np.arange(721), np.append(r, r[0])); t = np.linspace(0, 1, nt + 1) ** 1.05; A, T = np.meshgrid(a, t); RR = np.broadcast_to(rr, A.shape); y0 = np.broadcast_to(top(a, 1.0), A.shape)
    cl = .40; w = np.clip(T / cl, 0, 1); v = np.clip((T - cl) / (1 - cl), 0, 1); rad = np.where(T < cl, 1.0 + .035 * np.sin(w * 3.1) - .13 * w ** 1.6, .87 * (1 - v) ** .82); D = .30 * depth * w ** 1.15
    X, Z = np.cos(A) * RR * rad, np.sin(A) * RR * rad; B_ = .42 * depth * (1 - (rad / .87) ** 2) * (v > 0); sp = np.zeros_like(X)
    for i in range(spires): q, o = g.uniform(0, TAU), R * (0 if i == 0 else g.uniform(.15, .68)); h, wd = depth * (.34 if i == 0 else g.uniform(.10, .30)), R * (.26 if i == 0 else g.uniform(.09, .2)); sp = np.maximum(sp, h * np.clip(1 - np.hypot(X - math.cos(q) * o, Z - math.sin(q) * o) / wd, 0, 1) ** 1.25)
    Y = y0 - .05 - D - B_ - sp * (v > 0); f = 7 / R; hard = np.floor((Y + 1.4 * n3(X * .06 + seed, Y * 0, Z * .06)) / (depth * .052)); led = (np.sin(hard * 12.9898 + seed) * 43758.5453) % 1                            # layers of harder and softer stone
    frac = ((Y + 1.4 * n3(X * .06 + seed, Y * 0, Z * .06)) / (depth * .052)) % 1; ledge = (led - .5) * (1 - smooth(.80, 1, frac)) ; crack = 1 - np.abs(n3(np.cos(A) * R * .30 + seed, Y * .05, np.sin(A) * R * .30)) * 2.6; crack = np.clip(crack, 0, 1) ** 3
    out = (.085 * ledge + .11 * fb(X * f * .5, Y * f * .35, Z * f * .5) + .13 * cells(X * f * .8 + seed, Y * f * .42, Z * f * .8) + .05 * cells(X * f * 2.1, Y * f * 1.2 + seed, Z * f * 2.1) - .07 * crack + .02 * fb(X * f * 3, Y * f * 3, Z * f * 3, 3)) * R ** .72 * 1.7 * smooth(0, .035, T) * smooth(1.0, .9, T); X, Z = X + np.cos(A) * out, Z + np.sin(A) * out; Y = Y + .25 * n3(X * .9, Y * .9, Z * .9) * smooth(0, .1, T)
    P = np.stack([X, Y, Z], -1).reshape(-1, 3); q = [(j * na + i, j * na + (i + 1) % na, (j + 1) * na + (i + 1) % na, (j + 1) * na + i) for j in range(nt) for i in range(na)]
    o = obj(name, P, q, ENV); H = o.copy(); H.data = o.data.copy(); ENV.objects.link(H); m = o.modifiers.new("d", "DECIMATE"); m.ratio = faces / tris(o); t2 = o.modifiers.new("n", "DATA_TRANSFER"); t2.object = H; t2.use_loop_data = True; t2.data_types_loops = {"CUSTOM_NORMAL"}; t2.loop_mapping = "POLYINTERP_NEAREST"; active(o); apply(o)
    V, _, U, F = faces_of(o); cn = np.empty(len(o.data.loops) * 3, np.float32); o.data.corner_normals.foreach_get("vector", cn); cn = cn.reshape(-1, 3); L = np.array([x.loops for x in o.data.loop_triangles]).ravel(); N_ = np.stack([cn[L, 0], cn[L, 2], -cn[L, 1]], 1)
    fn = np.cross(V[1::3] - V[::3], V[2::3] - V[::3]); flip = np.full(len(V), ((fn * N_.reshape(-1, 3, 3).sum(1)).sum(1) < 0).mean() > .5);                                  # the whole skin is wound one way, so one vote decides for all
    [bpy.data.objects.remove(x) for x in (o, H)]
    th = np.arctan2(V[:, 2], V[:, 0]) % TAU; ty = top(th, 1.0); dpt = ty - V[:, 1]; lay = ((V[:, 1] + 1.4 * n3(V[:, 0] * .06 + seed, V[:, 1] * 0, V[:, 2] * .06)) / (depth * .052)); tone = (np.sin(np.floor(lay) * 12.9898 + seed) * 43758.5453) % 1; col = mix(ROCK, LIGHT, (.75 * tone * smooth(.2, .9, fb(V[:, 0] * .2, V[:, 1] * .3, V[:, 2] * .2) * .5 + .6))[:, None]); col = mix(col, DARK, np.clip(.15 + .62 * dpt / depth - .25 * tone, 0, .8)[:, None]); col = mix(col, WARM, (.35 * smooth(.5, .9, N_[:, 1] * .5 + .5))[:, None])
    hang = .035 * depth + .05 * depth * (n3(np.cos(th) * R * .55, V[:, 1] * 0 + seed, np.sin(th) * R * .55) * .5 + .5) + .03 * depth * n3(np.cos(th) * R * 1.7, V[:, 1] * 0 + seed, np.sin(th) * R * 1.7); green = smooth(hang + .5, hang - .3, dpt); ledgeg = smooth(.55, .85, N_[:, 1]) * smooth(.45 * depth, .1 * depth, dpt) * .8; col = mix(col, mix(MOSS, TIP, (.35 * tone)[:, None]), np.maximum(green, ledgeg)[:, None])
    return V, N_, U, col, F, flip
def shade(V, N_, tree, rays=20, reach=6.0, floor=.12):
    key = {}; Q = np.round(np.concatenate([V, N_ * 2], 1), 2); idx = np.array([key.setdefault(tuple(q), len(key)) for q in Q]); first = np.zeros(len(key), int); first[idx[::-1]] = np.arange(len(V))[::-1]; i = np.arange(rays) + .5; ph = np.arccos(1 - i / rays); th = np.pi * (1 + 5 ** .5) * i; S = np.stack([np.sin(ph) * np.cos(th), np.cos(ph), np.sin(ph) * np.sin(th)], 1); out = np.zeros(len(key))
    for n_, f in enumerate(first):
        n = unit(N_[f]); a = unit(np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0))); b = np.cross(n, a); p = V[f] + n * .06; s = 0
        for d in S: w = a * d[0] + n * d[1] + b * d[2]; h = tree.ray_cast(Vector(p), Vector(w), reach); s += 1 if h[0] is None else .9 * (h[3] / reach)
        out[n_] = s / rays
    return floor + (1 - floor) * np.clip(out[idx] * 1.12, 0, 1)
def ground(r, top, n=72, m=12, path=None, seed=0):
    """Turf on top, out to the rim."""
    k = np.linspace(0, 720, n, endpoint=False); a = k / 720 * TAU; rr = np.interp(k, np.arange(721), np.append(r, r[0])); V, C_ = [(0, float(top(np.array([0.]), 0.)[0]), 0)], []; 
    for j in range(1, m + 1):
        q = (j / m) ** .85; h = top(a, q); V += [(math.cos(x) * R_ * q, y, math.sin(x) * R_ * q) for x, R_, y in zip(a, rr, h)]
    V = np.array(V); F = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + (j - 1) * n + i, 1 + (j - 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n, 1 + j * n + i) for j in range(1, m) for i in range(n)]; t = fb(V[:, 0] * .25 + seed, V[:, 2] * 0, V[:, 2] * .25) * .5 + .5; C_ = mix(lin("#0b5a5c"), lin("#3fbf9c"), np.clip(t * 1.1 - .1, 0, 1)[:, None]); 
    if path is not None: d = np.min([np.hypot(V[:, 0] - x, V[:, 2] - z) for x, z in path], 0); C_ = mix(C_, lin("#b98b92"), smooth(.95, .45, d)[:, None])
    N_ = np.zeros_like(V); 
    for f in F: e = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]); e = -e if e[1] < 0 else e; N_[list(f)] += e
    F = [f if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])[1] > 0 else f[::-1] for f in F]; return V, N_ / np.linalg.norm(N_, axis=1)[:, None], V[:, [0, 2]], C_, F
def grass(p, r, top, n, seed, size=(.35, .8), rim_=.55, keepout=()):
    """Tufts of blades, thickest along the rim, where they show against the sky."""
    q = random.Random(seed)
    for i in range(n):
        a = q.random() * TAU; R_ = np.interp(a / TAU * 720, np.arange(721), np.append(r, r[0])); k = q.uniform(.965, 1.0) if q.random() < rim_ else math.sqrt(q.random()) * .96; x, z = math.cos(a) * R_ * k, math.sin(a) * R_ * k
        if any(math.hypot(x - c[0], z - c[1]) < c[2] for c in keepout): continue
        y = float(top(np.array([a]), k)[0]); h = q.uniform(*size); b = q.random() * TAU; lean = np.array((math.cos(a), 0, math.sin(a))) * (.45 * h if k > .96 else 0); side = np.array((math.cos(b), 0, math.sin(b))); P = [np.array((x, y - .05, z)) + lean * t * t + np.array((0, h * t * (1 - .25 * t * (k > .96)), 0)) for t in (0, .5, 1)]
        c = mix(lin("#0d6a66"), lin("#56d3b4"), q.random() ** 1.5); p.strip(P, side, h * 1.5, "fern", c * .7, c, .6, 1, (0, 1, 0), fold=.1)
def plant(p, q, x, y, z, s, ry):
    """Stand plant q on the island p."""
    R_ = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]])
    for g, h in ((p.w, q.w), (p.l, q.l)):
        if h["v"]: k = len(g["v"]); g["v"] += list(map(tuple, np.array(h["v"]) * s @ R_.T + (x, y, z))); g["n"] += list(map(tuple, np.array(h["n"]) @ R_.T)); g["u"] += h["u"]; g["c"] += h["c"]; g["a"] += h["a"]; g["m"] += h["m"]; g["f"] += [tuple(i + k for i in f) for f in h["f"]]
def roots(p, r, top, n, depth, seed):
    """Vines and roots that hang from the rim."""
    q = random.Random(seed)
    for i in range(n): a = q.random() * TAU; R_ = np.interp(a / TAU * 720, np.arange(721), np.append(r, r[0])); L = depth * q.uniform(.10, .30); c, s = math.cos(a), math.sin(a); y = float(top(np.array([a]), 1.)[0]); w = q.uniform(-.25, .25); P = [(c * (R_ + .12 - .05 * R_ * t) + w * t * s, y - .1 - L * t, s * (R_ + .12 - .05 * R_ * t) - w * t * c) for t in np.linspace(0, 1, 5)]; p.limb(P, np.linspace(.055, .012, 5), 4, lin("#5b3546"), lin("#3b6a5a"), cap=False)
def finish(name, p, b, V, N_, U, col, F, tree_extra=None):
    """Everything into one object per surface, shaded by what stands near it."""
    for g in list(b.g.values()) if b else []: pass
    solid = b.g.get("solid") if b else None; w = p.w
    if V is not None: k = len(w["v"]); w["v"] += list(map(tuple, V)); w["n"] += list(map(tuple, N_)); w["u"] += list(map(tuple, U)); w["c"] += list(map(tuple, col)); w["a"] += [1.] * len(V); w["m"] += [0.] * len(V); w["f"] += [tuple(int(i) + k for i in f) for f in F]
    if solid: k = len(w["v"]); SV = np.concatenate(solid["v"]); w["v"] += list(map(tuple, SV)); w["n"] += list(map(tuple, np.concatenate(solid["n"]))); w["u"] += list(map(tuple, np.concatenate(solid["u"]))); w["c"] += list(map(tuple, np.concatenate(solid["c"]))); w["a"] += [1.] * len(SV); w["m"] += list(np.concatenate(solid["m"])); w["f"] += [tuple(i + k for i in f) for f in solid["f"]]
    gl = b.g.get("glow") if b else None
    if gl: s = p.g; k = len(s["v"]); GV = np.concatenate(gl["v"]); s["v"] += list(map(tuple, GV)); s["n"] += list(map(tuple, np.concatenate(gl["n"]))); s["u"] += list(map(tuple, np.concatenate(gl["u"]))); s["c"] += list(map(tuple, np.concatenate(gl["c"]))); s["a"] += [1.] * len(GV); s["m"] += [1.] * len(GV); s["f"] += [tuple(i + k for i in f) for f in gl["f"]]
    W = np.array(w["v"]); T_ = [t for f in w["f"] for t in ([f] if len(f) == 3 else [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)])]; tree = BVHTree.FromPolygons([Vector(v) for v in W], T_); ao = shade(W, np.array(w["n"]), tree); w["a"] = list(np.minimum(np.array(w["a"]), ao)); parts = p.build(name, ENV, (MATS["solid"], MATS["leaf"], MATS["glow"]))
    for o in parts: o.name = name + ("_leaf" if "_leaves" in o.name else "_glow" if "_glow" in o.name else "_solid")
    print(name, {o.name: tris(o) for o in parts}, round(time.time() - t0, 1), "s", flush=True)
# ---- building parts
SL, SD, SW, STO, STW, WD, WL, RED, CREAM, BRASS = "#5a5c93", "#3b3c70", "#8b5f93", "#a08fae", "#c6a09e", "#6e3f34", "#a86c48", "#9c3436", "#e9cfae", "#c98a42"
def stones(b, w, h, d=.3, row=.34, cols=(STO, STW, "#8d7b9c")):
    """A wall of dressed stones along x, its front on z = 0."""
    y = 0; r = b.r
    while y < h - .02:
        q = min(row * r.uniform(.85, 1.15), h - y); q = h - y if h - y - q < .12 else q; x = -w / 2 - r.uniform(0, .3)
        while x < w / 2: L = r.uniform(.42, .85); a, e = max(x, -w / 2), min(x + L, w / 2); x += L; (e - a > .06) and b.box(((a + e) / 2, y + q / 2, -d / 2 + r.uniform(0, .035)), (e - a - .02, q - .02, d), r.choice(cols), STONE, 0, jitter=.13, skip=("-z",))
        y += q
def roof(b, w, run, rise, over=.3, rows=7, n=11, cols=(SL, SD, SW), m=SLATE, curve_=.16):
    """Two slopes of overlapping shingles with a soft sag, a ridge of capping stones and barge boards. Ridge along x at height `rise` over the eaves."""
    for sg in (-1, 1):
        for j in range(rows):
            u0, u1 = j / rows, (j + 1.35) / rows; f = lambda u: np.array((0, rise * (1 - u) - curve_ * math.sin(min(u, 1) * math.pi) * rise * .6, sg * (run + over) * u)); p0, p1 = f(u0), f(u1); L = np.linalg.norm(p1 - p0); an = math.degrees(math.atan2(-(p1 - p0)[1], (p1 - p0)[2] * sg)); x = -w / 2 - over - b.r.uniform(0, .2)
            while x < w / 2 + over: q = b.r.uniform(.7, 1.3) * (w + 2 * over) / n; a, e = max(x, -w / 2 - over), min(x + q, w / 2 + over); x += q; (e - a > .05) and b.box(((a + e) / 2, (p0 + p1)[1] / 2 + .05 + b.r.uniform(0, .02), (p0 + p1)[2] / 2), (e - a - .015, .05, L), b.r.choice(cols), m, 0, rot=(sg * an, 0, b.r.uniform(-.8, .8)), jitter=.16, skip=("-y",))
        for e in (-1, 1): b.beam((e * (w / 2 + over), rise + .02, 0), (e * (w / 2 + over), -rise * 0 + f(1)[1] - .02, sg * (run + over)), .09, .2, WD)
    for i in range(6): b.box((-w / 2 - over + (i + .5) * (w + 2 * over) / 6, rise + .1, 0), ((w + 2 * over) / 6 - .02, .14, .26), b.r.choice((SD, SL)), m, .03)
def window(b, x, y, w, h, z=0, arch=False, frame=WD):
    b.box((x, y, z + .01), (w, h, .04), "#ffb04d", PAINT, 0, group="glow"); [b.box((x + s * (w / 2 + .04), y, z + .05), (.09, h + .16, .14), frame, WOOD) for s in (-1, 1)]; [b.box((x, y + s * (h / 2 + .04), z + .05), (w + .2, .09, .16), frame, WOOD) for s in (-1, 1)]; b.box((x, y, z + .05), (.045, h, .07), frame, WOOD, .004); b.box((x, y, z + .05), (w, .045, .07), frame, WOOD, .004); b.box((x, y - h / 2 - .12, z + .12), (w + .3, .07, .26), STW, STONE, .015)
def door(b, x, w, h, z=0, col=RED):
    for i in range(4): b.box((x - w / 2 + (i + .5) * w / 4, h / 2, z + .03), (w / 4 - .012, h, .07), col, WOOD, .008)
    [b.box((x + s * (w / 2 + .07), h / 2, z + .05), (.14, h + .1, .2), WD, WOOD) for s in (-1, 1)]; b.box((x, h + .09, z + .05), (w + .4, .18, .22), WD, WOOD); [b.box((x, y, z + .075), (w * .9, .06, .02), "#47496f", METAL, .004) for y in (h * .25, h * .78)]; b.ball((x + w * .33, h * .5, z + .11), .045, BRASS, METAL, 8); b.box((x, .05, z + .3), (w + .5, .12, .5), STW, STONE, .03)
def lantern(b, x, y, z, k=1): b.box((x, y, z), (.16 * k, .22 * k, .16 * k), "#ffb04d", PAINT, 0, group="glow"); b.lathe((x, y + .11 * k, z), [(.15 * k, 0), (.10 * k, .07 * k), (.02, .13 * k)], "#47496f", METAL, 6); b.lathe((x, y - .15 * k, z), [(.10 * k, 0), (.12 * k, .04 * k)], "#47496f", METAL, 6)

def islet(name, R, depth, faces, seed, bump, build, trees=(), tufts=160, vines=16, path=None, keepout=(), spires=6, ground_n=64):
    if ONLY and name not in ONLY: return
    r = rim(R, seed); low = -.06 * R
    def top(a, q): a = np.asarray(a, float); R_ = np.interp(a % TAU / TAU * 720, np.arange(721), np.append(r, r[0])); x, z = np.cos(a) * R_ * q, np.sin(a) * R_ * q; return bump * np.exp(-(x * x + z * z) / (R * R * .30)) + .05 * R * fb(x * .9 / R * 3 + seed, x * 0, z * .9 / R * 3) * min(1, 1.4 - q if np.isscalar(q) else 1) + low * smooth(.72, 1.0, q) * .6
    at = lambda x, z: float(top(np.array([math.atan2(z, x)]), math.hypot(x, z) / np.interp(math.atan2(z, x) % TAU / TAU * 720, np.arange(721), np.append(r, r[0])))[0]); b = Build(seed); p = Plant(seed); build(b, at, p, r)
    for kind, x, z, s in trees: q = {"pine": lambda: pine(int(abs(x * 31 + z * 17)) % 97, 1), "red": lambda: broadleaf(int(abs(x * 13 + z * 7)) % 97, 1), "bush": lambda: bush(int(abs(x * 11 + z * 5)) % 97, 1)}[kind](); plant(p, q, x, at(x, z) - .08, z, s, x * 2.1 + z)
    grass(p, r, top, tufts, seed, keepout=keepout); roots(p, r, top, vines, depth, seed + 3)
    V, N_, U, col, F, flip = body(name, r, top, depth, faces, seed, spires); F = np.where(flip.reshape(-1, 3)[:, :1], F[:, ::-1], F); V2, N2, U2, C2, F2 = ground(r, top, ground_n, 9, path, seed); w = p.w; k = len(w["v"]); w["v"] += list(map(tuple, V2)); w["n"] += list(map(tuple, N2)); w["u"] += list(map(tuple, U2)); w["c"] += list(map(tuple, C2)); w["a"] += [1.] * len(V2); w["m"] += [.75] * len(V2); w["f"] += [tuple(i + k for i in f) for f in F2]
    finish(name, p, b, V, N_, U, col, F)

def cottage(b, at, p, r):
    y = at(.6, .4) - .12
    with b.at(.6, y, .4, ry=28):
        for z, ry in ((1.5, 0), (-1.5, 180)):
            with b.at(0, 0, z, ry=ry): stones(b, 4.2, 1.15)
        for x, ry in ((2.1, 90), (-2.1, -90)):
            with b.at(x, 0, 0, ry=ry): stones(b, 3.0, 1.15)
        b.box((0, 1.95, 0), (4.1, 1.7, 2.9), CREAM, PAINT, .02)
        for x in (-2.02, -.75, .75, 2.02):
            for z in (-1.46, 1.46): b.box((x, 1.95, z), (.16, 1.75, .12), WD)
        for z in (-1.48, 1.48): b.box((0, 1.2, z), (4.3, .16, .14), WD); b.box((0, 2.78, z), (4.3, .18, .16), WD); [b.beam((s * .8, 1.3, z), (s * 1.95, 2.7, z), .12, .1, WD) for s in (-1, 1)]
        for x in (-2.06, 2.06): b.box((x, 2.78, 0), (.14, .18, 3.0), WD); [b.box((x, 1.95, z), (.12, 1.7, .14), WD) for z in (-.5, .5)]; b.plate([(-1.45, 2.8), (1.45, 2.8), (0, 4.75)], .1, CREAM, PAINT) if 0 else None
        for x, ry in ((2.05, 90), (-2.05, -90)):
            with b.at(x, 0, 0, ry=ry): b.plate([(-1.5, 2.8), (1.5, 2.8), (0, 4.7)], .1, CREAM, PAINT); window(b, 0, 3.35, .62, .7, .06); b.beam((-1.5, 2.85, .05), (0, 4.65, .05), .14, .1, WD); b.beam((1.5, 2.85, .05), (0, 4.65, .05), .14, .1, WD)
        with b.at(0, 2.8, 0): roof(b, 4.2, 1.5, 2.05, .38, 7, 12)
        with b.at(0, 0, 1.55): door(b, -.1, .9, 1.9); window(b, -1.45, 1.85, .8, .8); window(b, 1.4, 1.85, .8, .8); lantern(b, .62, 1.9, .2, 1.1)
        with b.at(2.12, 0, 0, ry=90): window(b, 0, 1.8, 1.0, .8)
        for j in range(11): b.box((-1.35 + b.r.uniform(-.02, .02), 2.9 + j * .28, -.75), (.72 - .008 * j, .27, .66 - .006 * j), b.r.choice((STO, STW, "#8d7b9c")), STONE, .04, jitter=.12)
        b.box((-1.35, 6.0, -.75), (.86, .14, .8), STW, STONE, .03); [b.lathe((-1.35 + d, 6.06, -.75), [(.13, 0), (.11, .3), (.14, .34)], "#a35a44", STONE, 9) for d in (-.18, .18)]
        for i in range(7): b.box((-3.2 + i * .42, .38, 3.1 + .1 * math.sin(i)), (.1, .8, .1), WL, WOOD, .012, rot=(b.r.uniform(-4, 4), 0, b.r.uniform(-4, 4)))
        for h in (.3, .62): b.beam((-3.3, h, 3.1), (-.6, h, 3.1), .05, .09, WL)
        for i in range(3): b.lathe((2.75, .18 + .30 * (i == 2), 1.0 - .34 * (i % 2) - .17 * (i == 2)), [(.15, -.35), (.15, .35)], "#8a5a3c", .3125, 9, rot=(0, 0, 90))
    a = math.radians(62); R_ = float(np.interp(a / TAU * 720, np.arange(721), np.append(r, r[0]))); c, s = math.cos(a), math.sin(a); ya = at(c * R_ * .999, s * R_ * .999)                                # a spring, its brook and the fall over the edge
    P = [(c * R_ * k + .5 * math.sin(k * 7) * s * (1 - k), at(c * R_ * k, s * R_ * k) + .07, s * R_ * k - .5 * math.sin(k * 7) * c * (1 - k)) for k in np.linspace(.5, .985, 9)]; V, UV, F = [], [], []; side = np.array((-s, 0, c))
    for i, q in enumerate(P + [(c * (R_ + .25), ya - .05, s * (R_ + .25)), (c * (R_ + .62), ya - .7, s * (R_ + .62))] + [(c * (R_ + .75 + .5 * t), ya - .7 - 19 * t, s * (R_ + .75 + .5 * t)) for t in np.linspace(.08, 1, 9)]):
        wd = (.42 if i < 9 else .50 + .05 * (i - 9)) * (.55 + .45 * min(1, i / 3)); V += [np.array(q) - side * wd, np.array(q) + side * wd]; UV += [(0, i), (1, i)]; F += [(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i)] if i else []
    dist = np.concatenate([[0], np.cumsum([np.linalg.norm((V[2 * i] + V[2 * i + 1]) / 2 - (V[2 * i - 2] + V[2 * i - 1]) / 2) for i in range(1, len(V) // 2)])]); o = obj("isletA_fall", V, F, ENV, mat=MATS["fall"]); lv = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get("vertex_index", lv); o.data.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array([(UV[i][0], dist[i // 2] / dist[-1]) for i in lv], np.float32).ravel())
    for i in range(14): k = .5 + .48 * (i // 2) / 6; e = (-1) ** i; v = np.array((c * R_ * k, at(c * R_ * k, s * R_ * k) + .03, s * R_ * k)) + side * e * b.r.uniform(.5, .68); b.ball(v, (b.r.uniform(.14, .26), b.r.uniform(.1, .17), b.r.uniform(.14, .24)), b.r.choice((STO, STW, "#7b6590")), STONE, 7, jitter=.1)
def shrine(b, at, p, r):
    y = at(-1.2, 1.6) - .05
    with b.at(-1.2, y, 1.6, ry=-20):
        for s in (-1, 1): b.lathe((s * 1.25, 0, 0), [(.28, 0), (.28, .18), (.2, .22), (.17, 1.6), (.15, 3.1)], RED, PAINT, 12); b.box((s * 1.25, .1, 0), (.62, .22, .62), STO, STONE, .04)
        b.box((0, 2.45, 0), (3.1, .2, .17), RED, PAINT, .02); b.box((0, 2.82, 0), (.22, .6, .14), "#3b2a4c", WOOD)
        for i in range(8): x = (i - 3.5) * .5; b.box((x, 3.2 + .018 * x ** 2 * 1.6, 0), (.52, .2, .3), RED, PAINT, .02, rot=(0, 0, math.degrees(math.atan(.058 * x)))); b.box((x, 3.34 + .029 * x ** 2, 0), (.54, .1, .42), SD, SLATE, .02, rot=(0, 0, math.degrees(math.atan(.058 * x))))
        for s in (-1, 1): lantern(b, s * .7, 2.16, 0, 1.1)
    for i in range(6): k = i / 5; x, z = -1.5 + .9 * k, 2.9 - 2.9 * k; b.box((x, at(x, z) + .03, z), (1.0, .12, .5), STW, STONE, .035, rot=(0, -20 + b.r.uniform(-6, 6), 0))
    y = at(.3, -.9) - .05
    with b.at(.3, y, -.9, ry=-20):
        b.box((0, .18, 0), (1.9, .4, 1.5), STO, STONE, .04); b.box((0, .95, 0), (1.3, 1.15, .95), "#7a3f38", WOOD, .02); [b.box((s * .62, .95, t * .46), (.12, 1.2, .12), RED, PAINT) for s in (-1, 1) for t in (-1, 1)]; b.box((0, 1.0, .5), (.55, .7, .05), "#ffb04d", PAINT, 0, group="glow"); [b.box((x, 1.0, .54), (.04, .74, .05), WD, WOOD, .004) for x in (-.14, 0, .14)]
        with b.at(0, 1.55, 0): roof(b, 1.35, .62, .8, .32, 5, 6, curve_=.22)
    for x, z in ((-2.6, .2), (1.9, 1.2)): y = at(x, z); b.lathe((x, y, z), [(.24, 0), (.22, .12), (.1, .2), (.1, .7), (.24, .8), (.24, .86)], STO, STONE, 8); lantern(b, x, y + 1.02, z, 1.4); b.lathe((x, y + 1.2, z), [(.34, 0), (.16, .16), (.03, .3)], STO, STONE, 8)
def observatory(b, at, p, r):
    y = at(0, 0) - .15
    with b.at(0, y, 0, ry=-30):
        b.lathe((0, 0, 0), [(3.9, 0), (3.9, .3), (3.7, .36)], STW, STONE, 28)
        for j in range(9):
            n = 22; h = .36 + j * .33
            for i in range(n): a = (i + .5 * (j % 2)) / n * 360 + b.r.uniform(-.6, .6); R_ = 3.25; an = math.radians(a); b.box((math.sin(an) * R_, h + .165, math.cos(an) * R_), (R_ * TAU / n - .025, .31, .3), b.r.choice((STO, STW, "#8d7b9c", "#b59aa6")), STONE, 0, rot=(0, a, 0), jitter=.12, skip=("-z",))
        for i in range(8):
            a = i * 45 + 22.5; an = math.radians(a)
            with b.at(math.sin(an) * 3.4, .3, math.cos(an) * 3.4, ry=a): b.box((0, .25, .08), (.6, .5, .42), STW, STONE, .04); b.box((0, 1.6, .04), (.42, 2.4, .3), STW, STONE, .04); b.box((0, 2.95, .1), (.6, .3, .5), STW, STONE, .04)
        for i in (0, 1, 2, 3, 5, 6, 7):
            a = i * 45; an = math.radians(a)
            with b.at(math.sin(an) * 3.38, 0, math.cos(an) * 3.38, ry=a): (door(b, 0, 1.0, 2.1, .02, "#2c5f70") if i == 0 else window(b, 0, 1.95, .6, 1.2, .0)) ; b.lathe((0, 2.62 if i else 2.3, .05), [(.001, -.06), (.42, -.06), (.42, .06), (.001, .06)], STW, STONE, 12, rot=(90, 0, 0), sz=1)
        b.lathe((0, 3.3, 0), [(3.45, 0), (3.72, .12), (3.72, .30), (3.3, .38)], STW, STONE, 32); b.lathe((0, 3.66, 0), [(3.28, 0), (3.28, .28), (3.18, .32)], BRASS, METAL, 32)
        prof = [(3.1 * math.cos(t), 3.1 * math.sin(t) * .96) for t in np.linspace(0, 1.52, 9)]; b.lathe((0, 3.95, 0), prof, "#3f7f86", METAL, 32, sharp=60)
        for i in range(12): a = math.radians(i * 30 + 15); b.tube([(math.sin(a) * q * 1.008, 3.95 + h * 1.008, math.cos(a) * q * 1.008) for q, h in prof], .055, "#2f5f6e", METAL, 5)
        S = lambda t, x: (x, 3.95 + 3.16 * math.sin(t), 3.22 * math.cos(t)); T_ = np.linspace(.28, 1.38, 8)                                                        # the open slit with its rails
        for t0_, t1_ in zip(T_, T_[1:]): a_, b_ = S(t0_, 0), S(t1_, 0); b.beam(a_, b_, 1.0, .05, "#1a1636", PAINT, up=(0, math.sin(t0_), math.cos(t0_)))
        for sx in (-.56, .56): b.tube([S(t, sx) for t in T_], .075, BRASS, METAL, 6)
        d = unit((0, .62, .78)); o_ = np.array((0, 4.35, .6)); pt = lambda k: tuple(o_ + d * k); rot = (math.degrees(math.acos(d[1])), 0, 0)
        b.lathe(pt(0), [(.34, 0), (.34, 1.2), (.30, 1.25), (.30, 2.6), (.40, 2.7), (.44, 3.9), (.50, 3.95), (.50, 4.2), (.42, 4.22)], BRASS, METAL, 18, rot=rot, cols=[None, None, "#e0b070", None, None, "#e0b070", None, "#e0b070", None]); b.lathe(pt(4.12), [(.43, 0), (.001, .05)], "#9fe8ff", PAINT, 18, rot=rot, group="glow"); b.tube([pt(1.0) + np.array((.42, .1, 0)), pt(2.5) + np.array((.42, .1, 0))], .07, BRASS, METAL, 8)
        b.lathe((0, 6.95, 0), [(.3, 0), (.2, .14), (.05, .2), (.05, .75), (.14, .85), (.001, 1.0)], BRASS, METAL, 10); [b.box((0, .12 + .14 * (2 - i), 3.75 + i * .34), (1.9, .16, .4), STW, STONE, .03) for i in range(3)]; lantern(b, .95, 2.1, 3.62, 1.3); lantern(b, -.95, 2.1, 3.62, 1.3)
    for x, z, s in ((6.4, 3.2, 1.3), (-7.2, -1.8, 1.1), (-3.6, 7.2, .9)): q = PL.rock(int(abs(x * 10)), 1, (1.1, .8, .95)); plant(p, q, x, at(x, z) - .1, z, s, x)
def windmill(b, at, p, r):
    global MILL; y = MILL = at(0, 0) - .1
    with b.at(0, y, 0, ry=200):
        for j in range(12):
            n = 14; h = j * .34; R_ = 1.75 - .055 * j
            for i in range(n): a = (i + .5 * (j % 2)) / n * 360; an = math.radians(a); b.box((math.sin(an) * R_, h + .17, math.cos(an) * R_), (R_ * TAU / n - .02, .32, .28), b.r.choice((CREAM, "#d9bfa8", STW)), STONE, 0, rot=(0, a, 0), jitter=.08, skip=("-z",))
        b.lathe((0, 4.05, 0), [(1.35, 0), (1.42, .1), (1.42, .2), (1.2, .3)], WD, WOOD, 16)
        for j in range(5):
            q0, q1 = 1.45 * (1 - j / 5.2) ** .9, 1.45 * (1 - (j + 1) / 5.2) ** .9; n = max(6, int(14 - j * 2))
            for i in range(n): a = (i + .5 * (j % 2)) / n * 360; an = math.radians(a); qm = (q0 + q1) / 2 + .06; b.box((math.sin(an) * qm, 4.35 + j * .38, math.cos(an) * qm), (qm * TAU / n + .01, .05, .52), b.r.choice((RED, "#7d2a30", "#b24a42")), SLATE, 0, rot=(-90 + math.degrees(math.atan2(.38, q0 - q1)) + 90 - 0, a, 0), jitter=.14)
        b.lathe((0, 6.1, 0), [(.16, 0), (.05, .1), (.04, .5), (.10, .58), (.001, .7)], BRASS, METAL, 8)
        with b.at(0, 4.55, 1.35): b.lathe((0, 0, -.5), [(.13, 0), (.13, .55)], WD, WOOD, 10, rot=(90, 0, 0))
        s = SAILS = Build(77); globals()["SAILS"] = s
        with s.at(0, 0, 0):
            b_, b = b, s; b.lathe((0, 0, -.1), [(.13, 0), (.13, .35), (.2, .38), (.2, .55), (.06, .62)], WD, WOOD, 10, rot=(90, 0, 0))
            for k in range(4):
                with b.at(0, 0, .32, rz=k * 90 + 18):
                    b.box((0, 1.75, 0), (.10, 3.5, .10), WD); [b.box((.36, .7 + i * .34, .02), (.66, .045, .05), WL, WOOD, .004) for i in range(9)]; [b.box((x, 2.05, .02), (.045, 2.8, .05), WL, WOOD, .004) for x in (.20, .68)]; b.box((.40, 2.05, -.015), (.60, 2.72, .02), CREAM, CLOTH, 0, jitter=.03)
            b = b_
        with b.at(0, 0, 1.78): door(b, 0, .8, 1.7); window(b, 0, 2.9, .5, .6, -.16)
        for a in (80, 190, 285):
            an = math.radians(a)
            with b.at(math.sin(an) * 1.62, 0, math.cos(an) * 1.62, ry=a): window(b, 0, 2.3, .45, .6, .0)
    for i in range(9): a = .4 + i * .28; x, z = math.sin(a) * 3.6, math.cos(a) * 3.6; b.box((x, at(x, z) + .35, z), (.09, .8, .09), WL, WOOD, .01)
islet("isletA", 8.6, 12, 2600, 5, .9, cottage, [("pine", -4.6, -3.4, .95), ("pine", -6.0, -.6, .7), ("pine", -2.4, -6.0, .8), ("pine", 5.4, -3.2, .62), ("red", -4.9, 3.6, .62), ("bush", 3.9, 2.9, .8), ("bush", -1.8, 4.7, .7), ("bush", 2.4, -4.3, .9)], 230, 18, keepout=((.6, .4, 3.0),))
islet("isletB", 5.6, 9, 1900, 6, .6, shrine, [("red", 2.5, -2.5, .95), ("bush", -3.2, -1.7, .7), ("pine", -2.6, -3.3, .5), ("bush", 3.4, .9, .5)], 170, 13, keepout=((.3, -.9, 1.3),))
islet("isletC", 13, 17, 3800, 8, 1.3, observatory, [("pine", -8.4, 2.6, .95), ("pine", -9.2, -3.8, .8), ("pine", -6.4, -7.4, 1.0), ("pine", 1.4, -9.4, .85), ("pine", 8.0, -5.6, .9), ("red", 8.2, 1.2, .8), ("red", -6.2, 5.6, .7), ("bush", 5.0, 5.6, 1.), ("bush", -2.8, 8.6, .8), ("bush", 4.5, -6.6, 1.)], 330, 24, keepout=((0, 0, 4.3),))
def wild(b, at, p, r):
    for x, z, s in ((1.3, .9, .8), (-1.7, -.6, .6)): q = PL.rock(int(abs(x * 10)), 2, (1.1, .9, .95)); plant(p, q, x, at(x, z) - .1, z, s, x)
islet("isletE", 3.6, 7.5, 900, 12, .5, wild, [("pine", -.3, .4, .62), ("pine", 1.1, -1.0, .45), ("red", -1.2, 1.3, .34)], 70, 6, spires=4, ground_n=40)
islet("isletD", 6.4, 9.5, 2000, 9, .8, windmill, [("pine", -3.9, -2.2, .6), ("red", 3.6, -2.6, .55), ("bush", -3.4, 2.6, .7), ("bush", 2.9, 3.0, .6)], 180, 13, keepout=((0, 0, 2.2),))
if not ONLY or "isletD" in ONLY:                                                                                                          # the sails turn: they hang on a hub of their own
    a = math.radians(200); hub = bpy.data.objects.new("isletD_hub", None); ENV.objects.link(hub); hx, hy, hz = 1.35 * math.sin(a), MILL + 4.55, 1.35 * math.cos(a); hub.location = (hx, -hz, hy); hub.rotation_euler = (0, 0, a); SAILS.emit("isletD_sails", ENV, MATS); sl = bpy.data.objects["isletD_sails_solid"]; sl.name = "isletD_sails"; sl.parent = hub; print("sails", tris(sl))
if not ONLY or "keel" in ONLY:
    C_ = np.array(json.load(open(os.path.join(OUT, "coast.json")))); r = C_[:, 0]; ht = C_[:, 1]; top = lambda a, q: np.interp(np.asarray(a) % TAU / TAU * 720, np.arange(721), np.append(ht, ht[0])); p = Plant(3); roots(p, r, top, 70, 30, 4)
    V, N_, U, col, F, flip = body("keel", r, top, 50, 15000, 3, 15, 900, 110); F = np.where(flip.reshape(-1, 3)[:, :1], F[:, ::-1], F)
    q = random.Random(9); zero = lambda a, k: top(a, k)
    for i in range(900):
        a = q.random() * TAU; R_ = np.interp(a / TAU * 720, np.arange(721), np.append(r, r[0])) - q.uniform(-.1, .35); y = float(top(np.array([a]), 1)[0]); h = q.uniform(.4, .95); x, z = math.cos(a) * R_, math.sin(a) * R_; l = np.array((math.cos(a), 0, math.sin(a))); P_ = [np.array((x, y - .12, z)) + l * .55 * h * t * t + np.array((0, h * (t - .55 * t * t), 0)) for t in (0, .5, 1)]; c = mix(lin("#0d6a66"), lin("#4cc9aa"), q.random() ** 1.5); p.strip(P_, np.array((-l[2], 0, l[0])), h * 1.6, "fern", c * .7, c, .6, 1, (0, 1, 0), fold=.1)
    finish("keel", p, None, V, N_, U, col, F)
bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in ENV.objects]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, globals().get("FILE", "islands.glb")), export_format="GLB", use_selection=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_image_format="NONE"); print("ISLANDS", sum(tris(o) for o in ENV.objects if o.type == "MESH"), "tris", round(time.time() - t0, 1), "s", flush=True)
