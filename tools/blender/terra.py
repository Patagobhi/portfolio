"""Torn-off rock, turf, roots and small building parts, shared by the floating islands and the climb. Set ENV, MATS and t0 before use."""
import math, random, time
import bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from simkit import *
from plants import Plant, faces_of, unit
from joinery import STONE, WOOD, SLATE, METAL, PAINT, CLOTH
ENV = MATS = None; t0 = time.time()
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
def body(name, r, top, depth, faces, seed, spires=7, na=300, nt=84, under=True, tight=False):
    """Rock below a rim r(angle) at height top(angle, share of the radius). Returns world points, normals, uv, colour and shade per corner.
    tight: for rock you stand on. It stays inside its rim, never rises above it, and ends in one point below."""
    g = np.random.default_rng(seed); R = float(np.mean(r)); k = np.linspace(0, 720, na, endpoint=False); a = k / 720 * TAU; rr = np.interp(k, np.arange(721), np.append(r, r[0])); t = np.linspace(0, 1, nt + 1) ** 1.05; A, T = np.meshgrid(a, t); RR = np.broadcast_to(rr, A.shape); y0 = np.broadcast_to(top(a, 1.0), A.shape)
    cl = .40; w = np.clip(T / cl, 0, 1); v = np.clip((T - cl) / (1 - cl), 0, 1); rad = np.where(T < cl, 1.0 + .035 * np.sin(w * 3.1) - .13 * w ** 1.6, .87 * (1 - v) ** .82); D = .30 * depth * w ** 1.15
    X, Z = np.cos(A) * RR * rad, np.sin(A) * RR * rad; B_ = .42 * depth * (1 - (rad / .87) ** 2) * (v > 0); sp = np.zeros_like(X)
    for i in range(spires): q, o = g.uniform(0, TAU), R * (0 if i == 0 else g.uniform(.15, .68)); h, wd = depth * (.34 if i == 0 else g.uniform(.10, .30)), R * (.26 if i == 0 else g.uniform(.09, .2)); sp = np.maximum(sp, h * np.clip(1 - np.hypot(X - math.cos(q) * o, Z - math.sin(q) * o) / wd, 0, 1) ** 1.25)
    Y = y0 - .05 - D - B_ - sp * (v > 0); f = 7 / R; hard = np.floor((Y + 1.4 * n3(X * .06 + seed, Y * 0, Z * .06)) / (depth * .052)); led = (np.sin(hard * 12.9898 + seed) * 43758.5453) % 1                            # layers of harder and softer stone
    frac = ((Y + 1.4 * n3(X * .06 + seed, Y * 0, Z * .06)) / (depth * .052)) % 1; ledge = (led - .5) * (1 - smooth(.80, 1, frac)) ; crack = 1 - np.abs(n3(np.cos(A) * R * .30 + seed, Y * .05, np.sin(A) * R * .30)) * 2.6; crack = np.clip(crack, 0, 1) ** 3
    out = (.085 * ledge + .11 * fb(X * f * .5, Y * f * .35, Z * f * .5) + .13 * cells(X * f * .8 + seed, Y * f * .42, Z * f * .8) + .05 * cells(X * f * 2.1, Y * f * 1.2 + seed, Z * f * 2.1) - .07 * crack + .02 * fb(X * f * 3, Y * f * 3, Z * f * 3, 3)) * R ** .72 * 1.7 * smooth(0, .035, T) * smooth(1.0, .9, T); out = np.clip(out, -.05, .09) * smooth(0, .22, T) if tight else out; X, Z = X + np.cos(A) * out, Z + np.sin(A) * out; lift = .25 * n3(X * .9, Y * .9, Z * .9) * smooth(0, .1, T); Y = Y + (np.minimum(lift, .3 * D) if tight else lift)
    P = np.stack([X, Y, Z], -1).reshape(-1, 3); q = [(j * na + i, j * na + (i + 1) % na, (j + 1) * na + (i + 1) % na, (j + 1) * na + i) for j in range(nt) for i in range(na)]
    o = obj(name, P, q, ENV)
    if tight: bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(o.data); bm.free()
    H = o.copy(); H.data = o.data.copy(); ENV.objects.link(H); m = o.modifiers.new("d", "DECIMATE"); m.ratio = faces / tris(o); t2 = o.modifiers.new("n", "DATA_TRANSFER"); t2.object = H; t2.use_loop_data = True; t2.data_types_loops = {"CUSTOM_NORMAL"}; t2.loop_mapping = "POLYINTERP_NEAREST"; active(o); apply(o)
    V, _, U, F = faces_of(o); cn = np.empty(len(o.data.loops) * 3, np.float32); o.data.corner_normals.foreach_get("vector", cn); cn = cn.reshape(-1, 3); L = np.array([x.loops for x in o.data.loop_triangles]).ravel(); N_ = np.stack([cn[L, 0], cn[L, 2], -cn[L, 1]], 1)
    fn = np.cross(V[1::3] - V[::3], V[2::3] - V[::3]); flip = np.full(len(V), ((fn * N_.reshape(-1, 3, 3).sum(1)).sum(1) < 0).mean() > .5);                                  # the whole skin is wound one way, so one vote decides for all
    [bpy.data.objects.remove(x) for x in (o, H)]
    th = np.arctan2(V[:, 2], V[:, 0]) % TAU; ty = top(th, 1.0); dpt = ty - V[:, 1]; lay = ((V[:, 1] + 1.4 * n3(V[:, 0] * .06 + seed, V[:, 1] * 0, V[:, 2] * .06)) / (depth * .052)); tone = (np.sin(np.floor(lay) * 12.9898 + seed) * 43758.5453) % 1; col = mix(ROCK, LIGHT, (.75 * tone * smooth(.2, .9, fb(V[:, 0] * .2, V[:, 1] * .3, V[:, 2] * .2) * .5 + .6))[:, None]); col = mix(col, DARK, np.clip(.15 + .62 * dpt / depth - .25 * tone, 0, .8)[:, None]); col = mix(col, WARM, (.35 * smooth(.5, .9, N_[:, 1] * .5 + .5))[:, None])
    hang = .035 * depth + .05 * depth * (n3(np.cos(th) * R * .55, V[:, 1] * 0 + seed, np.sin(th) * R * .55) * .5 + .5) + .03 * depth * n3(np.cos(th) * R * 1.7, V[:, 1] * 0 + seed, np.sin(th) * R * 1.7); green = smooth(hang + .5, hang - .3, dpt); ledgeg = smooth(.55, .85, N_[:, 1]) * smooth(.45 * depth, .1 * depth, dpt) * .8; col = mix(col, mix(MOSS, TIP, (.35 * tone)[:, None]), np.maximum(green, ledgeg)[:, None])
    return V, N_, U, col, F, flip
def chunk(name, r, depth, faces, seed, n=72):
    """One closed piece of island to stand on: rock sealed by a lid, and turf that folds over the edge and hangs down in blades. Returns (rock, turf), each as points, normals, uv, colours, faces."""
    flat = lambda a, q: np.zeros_like(np.asarray(a, float)); at = lambda a: np.interp(np.asarray(a) % TAU / TAU * 720, np.arange(721), np.append(r, r[0])); V, N_, U, col, F, flip = body(name, r, flat, depth, faces, seed, 4, 120, 46, tight=True); U = np.array(U); F = np.array(F); F = np.where(flip.reshape(-1, 3)[:, :1], F[:, ::-1], F)
    def edges(V, F):                                                                                                                        # edges that only one face uses: the open rim
        _, id = np.unique(np.round(V * 2e3).astype(np.int64), axis=0, return_inverse=True); id = id.ravel(); c = {}
        for f in id[F]: 
            if len(set(f)) == 3: 
                for i in range(3): e = tuple(sorted((int(f[i]), int(f[(i + 1) % 3])))); c[e] = c.get(e, 0) + 1
        return id, sorted({v for e, k in c.items() if k == 1 for v in e})
    id, rim_ = edges(V, F); ring = []
    for v in rim_: m = id == v; p = V[m][0]; a = math.atan2(p[2], p[0]) % TAU; q = np.array((math.cos(a) * float(at(a)), -.05, math.sin(a) * float(at(a)))); V[m] = q; ring.append((a, q))
    ring = [q for _, q in sorted(ring, key=lambda k: k[0])]; k = len(V); V = np.concatenate([V, [(0, -.05, 0)], ring]); N_ = np.concatenate([N_, np.tile((0., 1., 0.), (len(ring) + 1, 1))]); U = np.concatenate([U, V[k:, [0, 2]]]); col = np.concatenate([col, np.tile(DARK, (len(ring) + 1, 1))]); F = np.concatenate([F, [(k, k + 1 + (i + 1) % len(ring), k + 1 + i) for i in range(len(ring))]]); left = edges(V, F)[1]; assert not left, f"{name}: {len(left)} points on an open edge"
    a = np.arange(n) / n * TAU; R_ = at(a); hang = .055 + .075 * np.clip(n3(np.cos(a) * 3 + seed, np.sin(a) * 3, a * 0) + .5, 0, 1) + .075 * (np.arange(n) % 2) * (.6 + .4 * n3(np.cos(a) * 9, np.sin(a) * 9 + seed, a * 0)); rows = [(R_ * q, 0 * a, (0, 1, 0)) for q in (.25, .5, .72, .9)] + [ (R_ + .03, 0 * a, (.25, .97, 0)), (R_ + .066, 0 * a - .022, (.8, .6, 0)), (R_ + .072, 0 * a - .06, (1, .1, 0)), (R_ + .05, -.06 - hang, (.95, -.3, 0)), (R_ - .05, -.05 - hang * .8, (.2, -1, 0))]
    P, M = [(0, 0, 0)], [(0, 1, 0)]
    for q, y, m in rows: P += [(math.cos(t) * s, h, math.sin(t) * s) for t, s, h in zip(a, q, y)]; m = np.array(m) / np.linalg.norm(m); M += [(math.cos(t) * m[0], m[1], math.sin(t) * m[0]) for t in a]
    P, M = np.array(P), np.array(M); G = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j + 1) * n + (i + 1) % n, 1 + (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n)]
    t = fb(P[:, 0] * 1.1 + seed, P[:, 2] * 0, P[:, 2] * 1.1) * .8 + .5; C_ = mix(lin("#0b5a5c"), lin("#4cc79f"), np.clip(t, 0, 1)[:, None]); e = np.arange(len(P)) > 5 * n; C_ = np.where(e[:, None], mix(C_, lin("#56d3b4"), .30), C_); C_[1 + 7 * n:] *= .62; return (V, N_, U, col, F), (P, M, np.stack([P[:, 0], P[:, 2] + P[:, 1]], 1), C_, G)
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
