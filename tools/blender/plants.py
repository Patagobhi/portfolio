"""Everything that grows: branch skeletons, bark skins, leaf cards. Used by 20_foliage.py (the island) and 30_workshop.py (the tree indoors).
Leaves are cards cut from one picture (leaf atlas). A distance version is made from the same skeleton by keeping every n-th card and enlarging it, so the outline, height and pivot stay the same."""
import math, random
import numpy as np
from simkit import *

CELL = {"leafA": (0, .5), "leafB": (.5, .5), "pine": (0, 0), "fern": (.5, 0)}                    # lower left corner of each quarter of the atlas
BARK, WOOD, STONE, LEAF, SMOOTH = .3125, .25, 0, .75, 1                                            # material numbers, see src/scenes/surface.js
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
pack = lambda u: (np.asarray(u) + 16) / 64

class Plant:
    """Collects triangles for two surfaces: wood (tiling bark) and leaves (atlas)."""
    def __init__(s, seed): s.r = random.Random(seed); s.w = dict(v=[], n=[], u=[], c=[], a=[], m=[], f=[]); s.l = dict(v=[], n=[], u=[], c=[], a=[], m=[], f=[]); s.g = dict(v=[], n=[], u=[], c=[], a=[], m=[], f=[]); s.card = 0
    def add(s, g, V, N, U, C_, A, F, m):
        k = len(g["v"]); g["v"] += list(map(tuple, V)); g["n"] += list(map(tuple, N)); g["u"] += list(map(tuple, U)); g["c"] += list(map(tuple, C_)); g["a"] += list(A); g["m"] += [m] * len(V); g["f"] += [tuple(i + k for i in f) for f in F]
    def limb(s, P, R, n, col, col2=None, flare=None, ao=None, m=BARK, lump=.0, cap=True):
        """A tapering branch. flare(j, angle) widens the foot into roots."""
        P = np.array(P, float); T, U, V = frames(P, (.3, .1, 1)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); vs, ns, us, cs, as_ = [], [], [], [], []; ph = s.r.random() * 6
        for j in range(len(P)):
            for i in range(n + 1):
                a = i / n * TAU; d = U[j] * math.cos(a) + V[j] * math.sin(a); k = R[j] * (flare(j, a) if flare else 1) * (1 + lump * math.sin(a * 3 + L[j] * 5 + ph) + lump * .6 * math.sin(a * 5 - L[j] * 9 + ph * 2)); vs.append(P[j] + d * k); ns.append(d); us.append((i / n * max(1, round(TAU * R[0] / .5)) * .5, L[j])); t = j / max(1, len(P) - 1); c = mix(np.array(col), np.array(col if col2 is None else col2), t); cs.append(c); as_.append(ao(P[j] + d * k, d) if ao else 1)
        q = n + 1; F = [(j * q + i, j * q + i + 1, (j + 1) * q + i + 1, (j + 1) * q + i) for j in range(len(P) - 1) for i in range(n)]; s.add(s.w, vs, ns, us, cs, as_, F, m)
    def leaf(s, p, out, size, cell, col, ao, normal, roll=None, bend=.18, aspect=1, keep=1, grow=1.0):
        """One card. Every keep-th one is drawn, grown to cover for the ones left out."""
        s.card += 1; r = s.r; roll = r.random() * TAU if roll is None else roll
        j = (r.random(), r.random())
        if s.card % keep: return
        out = unit(out); a = np.cross(out, (0, 1, 0) if abs(out[1]) < .95 else (1, 0, 0)); a = unit(a); b_ = np.cross(a, out); u, v = a * math.cos(roll) + b_ * math.sin(roll), -a * math.sin(roll) + b_ * math.cos(roll); h = size * .5 * grow; x0, y0 = CELL[cell]; e = .006; V, N, U = [], [], []
        for yy in (-1, 1):
            for xx in (-1, 0, 1): V.append(p + u * xx * h * aspect + v * yy * h - out * bend * h * abs(xx)); N.append(unit(np.asarray(normal) + u * xx * .25 + v * yy * .18)); U.append((x0 + e + (.5 - 2 * e) * (xx + 1) / 2, y0 + e + (.5 - 2 * e) * (yy + 1) / 2))
        s.add(s.l, V, N, U, [col] * 6, [ao] * 6, [(0, 1, 4, 3), (1, 2, 5, 4)], LEAF)
    def strip(s, P, side, w, cell, col, col2, ao0, ao1, up, keep=1, grow=1.0, fold=.25):
        """A bough or frond: the picture runs along a bending path; its two halves hang a little."""
        s.card += 1
        if s.card % keep: return
        P = np.array(P, float); x0, y0 = CELL[cell]; e = .006; V, N, U, C_, A = [], [], [], [], []; n = len(P)
        for j in range(n):
            t = j / (n - 1)
            for xx in (-1, 0, 1): V.append(P[j] + side * xx * w * .5 * grow - np.array((0, 1, 0)) * abs(xx) * fold * w * .5); V[-1][1] = max(V[-1][1], min(.06, P[0][1])); N.append(unit(up + side * xx * .5 + unit(P[-1] - P[0]) * .35)); U.append((x0 + e + (.5 - 2 * e) * (xx + 1) / 2, y0 + e + (.5 - 2 * e) * t)); C_.append(mix(np.array(col), np.array(col2), t)); A.append(mix(ao0, ao1, t))
        s.add(s.l, V, N, U, C_, A, [(j * 3 + i, j * 3 + i + 1, j * 3 + i + 4, j * 3 + i + 3) for j in range(n - 1) for i in (0, 1)], LEAF)
    def build(s, name, col, mats, extra=None):
        out = []
        for g, mt in zip((s.w, s.l, s.g), mats):
            if not g["v"]: continue
            V = np.array(g["v"]); o = obj(name + ("" if g is s.w else "_leaves" if g is s.l else "_glow"), V, g["f"], col, mat=mt); me = o.data; n = len(V); lay = me.uv_layers.new(name="UVMap"); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", lv); uv = np.array(g["u"]); uv = uv if g is s.l else pack(uv); lay.data.foreach_set("uv", uv[lv].astype(np.float32).ravel())
            c = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); c.data.foreach_set("color", np.concatenate([np.sqrt(np.clip(np.array(g["c"]), 0, 1)), np.clip(np.array(g["a"]), 0, 1)[:, None]], 1).astype(np.float32).ravel()); k = me.attributes.new("_LIGHT", "FLOAT_COLOR", "POINT"); k.data.foreach_set("color", np.concatenate([np.zeros((n, 3)), np.array(g["m"])[:, None]], 1).astype(np.float32).ravel()); me.color_attributes.active_color = me.color_attributes["Col"]
            me.normals_split_custom_set_from_vertices([B(v) for v in g["n"]]); out.append(o)
        return out

# ---- skeletons ------------------------------------------------------------------------------------------------------------
def curve(r, p0, d, length, n, wander, up=0.0, droop=0.0):
    P = [np.array(p0, float)]; d = unit(d)
    for i in range(n): d = unit(d + np.array([r.uniform(-1, 1), r.uniform(-.6, .6), r.uniform(-1, 1)]) * wander + np.array((0, up - droop * (i / n), 0))); P.append(P[-1] + d * length / n)
    return np.array(P)
def flare(roots, height, P, power=2.2, amount=1.5, ph=0):
    H = P[:, 1] - P[0][1]
    def f(j, a): k = max(0, 1 - H[j] / height) ** power; return 1 + k * (amount * (.45 + .55 * max(0, math.cos(a * roots + ph)) ** 1.5))
    return f

def broadleaf(seed, lod=0, h=4.3, trunk=.27, spread=1.9, flat=.80, puffs=9, cards=62, size=.74, base="#8e1f45", tip="#e8607a", bark="#5b3546", bark2="#7a4a50", lean=.35, fork=.36, shape=None):
    """h: height of the crown's centre; spread: how far the puffs of leaves sit from it."""
    p = Plant(seed); r = p.r; keep, grow = ((1, 1.0), (3, 1.62), (7, 2.35))[lod]; n0 = (11, 7, 5)[lod]; base, tip, bark, bark2 = lin(base), lin(tip), lin(bark), lin(bark2)
    top = np.array((lean * r.choice((-1, 1)), h * fork + .35, r.uniform(-.25, .25))); mid = np.array((top[0] * .15 - .1, h * fork * .5, top[2] * .9)); T = keys(np.linspace(0, 1, (12, 7, 5)[lod]), [(0, 0, -.25, 0), (.12, 0, .0, 0), (.55, *mid), (1, *top)]); R = trunk * (1 - .38 * np.linspace(0, 1, len(T))); gnd = lambda q, d: smooth(-.1, .7, q[1]) * .45 + .5
    p.limb(T, R, n0, bark, bark2, flare(5, .75, T, 2.0, 1.35, r.random() * 6), gnd, lump=.05)
    for i in range(5 if lod < 2 else 0): a = i / 5 * TAU + r.uniform(-.3, .3); L = r.uniform(.75, 1.15); d = np.array((math.sin(a), 0, math.cos(a))); q = [d * .12 + (0, .34, 0), d * .34 + (0, .12, 0), d * .62 * L + (0, .0, 0), d * 1.0 * L + (0, -.14, 0)]; p.limb(keys(np.linspace(0, 1, (6, 4, 3)[lod]), [(k / 3, *v) for k, v in enumerate(q)]), np.linspace(trunk * .52, .05, (6, 4, 3)[lod]), (7, 4, 3)[lod], bark, bark2, None, gnd)
    C0 = np.array((top[0] * .8, h, top[2] * .6)); S = []
    for i in range(puffs):
        last = i == puffs - 1; ring = i < math.ceil(puffs * .58); a = i * 2.39996 + r.uniform(-.2, .2); k = (1.0 if ring else .55); y = (r.uniform(-.28, .10) if ring else r.uniform(.35, .62)) * spread * flat; c = C0 + np.array((math.sin(a) * spread * k * r.uniform(.82, 1.05), y, math.cos(a) * spread * k * r.uniform(.82, 1.05))) if not last else C0 + np.array((0, spread * flat * .72, 0)); S.append((c, spread * r.uniform(.56, .70)))
        st = T[-1 - (i % 3 if lod == 0 else 0)]; d = c - st; m1 = st + d * .35 + np.array((0, -.10 * np.linalg.norm(d), 0)) + np.array((r.uniform(-.1, .1), 0, r.uniform(-.1, .1))); q = keys(np.linspace(0, 1, (7, 4, 3)[lod]), [(0, *st), (.4, *m1), (1, *(c - d * .10))]); p.limb(q, np.linspace(trunk * .50, .05, len(q)), (7, 5, 3)[lod], bark2, bark2, None, lambda q_, d_: .5, lump=.04)
        if lod == 0:
            for _ in range(3): a2 = r.random() * TAU; e = c + np.array((math.sin(a2), r.uniform(-.2, .5), math.cos(a2))) * S[-1][1] * .72; s0 = q[4]; p.limb(keys(np.linspace(0, 1, 4), [(0, *s0), (.5, *((s0 + e) / 2 - (0, .06, 0))), (1, *e)]), np.linspace(.055, .018, 4), 4, bark2, bark2, None, lambda q_, d_: .45)
    lo, hi = min(c[1] - q for c, q in S), max(c[1] + q for c, q in S)
    for c, Q in S:
        for i in range(cards):
            y = 1 - (i + .5) / cards * 1.72; rad = math.sqrt(max(0, 1 - y * y)); t = i * 2.39996 + r.random() * .4; d = np.array((math.cos(t) * rad, y * .86, math.sin(t) * rad)); q = c + d * Q * r.uniform(.66, 1.0); bur = min((np.linalg.norm(q - c2) / Q2 for c2, Q2 in S if c2 is not c), default=9); s1, s2, s3, s4 = (r.random() for _ in range(4))
            if bur < .55: p.card += 1; continue
            o = unit(q - C0); nrm = unit(d * .55 + o * .6 + np.array((0, .22, 0))); g = (q[1] - lo) / (hi - lo); light = np.clip(-.05 + .55 * g + .42 * max(0, d[1]) + .18 * max(0, -d[0]) + (s1 - .5) * .46, 0, 1); dark = np.clip(.10 + .46 * g + .44 * (y * .5 + .5) + .34 * min(1, max(0, bur - .55)), .12, 1); col = mix(base * mix(.62, 1, g), tip, light ** 1.25 * .85) * (1 + (s2 - .5) * .16)
            p.leaf(q - d * size * .22 * (grow - 1), unit(d + np.array((s3 - .5, s4 - .5, s1 - .5)) * 1.0), size * (.80 + .45 * s3), "leafA" if s4 < .5 else "leafB", col, dark, nrm, keep=keep, grow=grow)
    return p

def pine(seed, lod=0, h=6.6, r0=1.75, tiers=13, base="#0f5d62", tip="#46c7ac", trunk=.17, per=11):
    """Whorls of hanging boughs, long at the foot and short at the top."""
    p = Plant(seed); r = p.r; keep, grow = ((1, 1.0), (2, 1.50), (3, 1.9))[lod]; base, tip, bark = lin(base), lin(tip), lin("#54384c"); m = (9, 5, 3)[lod]; T = np.array([(.06 * math.sin(t * 5 + seed), -.25 + (h * .97 + .25) * t, .06 * math.cos(t * 4)) for t in np.linspace(0, 1, m)]); p.limb(T, trunk * (1 - .93 * np.linspace(0, 1, m)), (9, 6, 4)[lod], bark, bark, flare(5, .5, T, 1.8, .9), lambda q, d: .45 + .3 * smooth(0, .8, q[1]))
    for t in range(tiers):
        f = t / (tiers - 1); y = .95 + (h - 1.25) * f ** .92; R = r0 * (1 - f) ** .88 + .16; n = max(4, round(per * (1 - f * .55))); off = r.random() * TAU; drop = .50 - .55 * f
        for i in range(n):
            a = off + i / n * TAU + r.uniform(-.16, .16); L = R * r.uniform(.82, 1.14); d = np.array((math.sin(a), 0, math.cos(a))); side = np.array((d[2], 0, -d[0])); y0 = y + r.uniform(-.10, .10); K = (5, 4, 3)[lod]; q = [np.array((0, y0, 0)) + d * L * s_ + np.array((0, L * (.16 * math.sin(s_ * 2.2) - drop * s_ ** 1.7), 0)) for s_ in np.linspace(.04, 1, K)]; c = base * r.uniform(.85, 1.15); c2 = mix(c, tip, .55 + .35 * f + r.uniform(-.12, .12)); w = min(L * 1.05, TAU * R / n * 1.9 + .16)
            p.strip(q, side, w, "pine", c, c2, .28 + .25 * f, .95, unit(np.array((0, .8, 0)) + d * .55), keep=keep, grow=grow, fold=.62); p.card -= 1                  # a bough is a roof of needles ...
            p.strip([v - np.array((0, w * .17 * grow * s_, 0)) for v, s_ in zip(q, np.linspace(.2, 1, K))], np.array((0, 1, 0)), w * .72, "pine", c * .62, mix(c, c2, .5), .22 + .25 * f, .72, unit(d * .8 + side * r.choice((-.5, .5)) + np.array((0, .25, 0))), keep=keep, grow=grow, fold=0)   # ... with twigs hanging under it
    for i in range(6): a = i / 6 * TAU; d = np.array((math.sin(a), 0, math.cos(a))); p.card = 0; p.strip([np.array((0, h * (.90 + .018 * i), 0)) + d * (.02 + .17 * s_) + np.array((0, s_ * .20 - .10 * s_ * s_, 0)) for s_ in (0, .5, 1)], np.array((d[2], 0, -d[0])), .17, "pine", mix(base, tip, .35), mix(base, tip, .75), .9, 1, unit(d + np.array((0, .6, 0))), fold=0)
    return p

def faces_of(o):
    """Split a mesh into boxes-projected triangles: positions, smooth normals, metres-true uv."""
    o.data.calc_loop_triangles(); P, N_ = coords(o), normals(o); T = np.array([t.vertices for t in o.data.loop_triangles])[:, :]; V, NN = P[T], N_[T]; fn = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); ax = np.abs(fn).argmax(1); u = np.where(ax[:, None] == 0, V[..., 2], V[..., 0]); v = np.where(ax[:, None] == 1, V[..., 2], V[..., 1]); return V.reshape(-1, 3), NN.reshape(-1, 3), np.stack([u, v], -1).reshape(-1, 2), np.arange(len(T) * 3).reshape(-1, 3)

def boulder(p, at, size, s3, seed, faces, base="#8d7391", dark="#4b3b66", warm="#d6a493", moss="#1d8f83", mossy=.4, planes=13):
    """A weathered boulder: flat cleavage faces, rounded edges, moss where rain sits."""
    rg = np.random.default_rng(seed); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1); o = bpy.context.object; D = coords(o).astype(float); D /= np.linalg.norm(D, axis=1)[:, None]; n = rg.normal(size=(planes, 3)); n /= np.linalg.norm(n, axis=1)[:, None]; n = np.concatenate([n, [[0, 1, 0], [.1, -1, 0]]]); off = np.concatenate([rg.uniform(.70, 1.0, planes), [rg.uniform(.62, .8), .55]]); c = D @ n.T; q = np.where(c > .05, off / np.maximum(c, .05), 9); k = 14; R = -np.log(np.exp(-k * np.minimum(q, 3)).sum(1)) / k
    wob = sum(a * np.sin(D @ rg.normal(size=3) * f + rg.random() * 6) for f, a in ((3, .035), (6, .022), (11, .014), (19, .008), (31, .004))); P = D * (R * (1 + wob))[:, None] * np.array(s3); setcoords(o, P); H = o.copy(); H.data = o.data.copy(); bpy.context.scene.collection.objects.link(H)
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = faces / tris(o); t = o.modifiers.new("n", "DATA_TRANSFER"); t.object = H; t.use_loop_data = True; t.data_types_loops = {"CUSTOM_NORMAL"}; t.loop_mapping = "POLYINTERP_NEAREST"; active(o); apply(o)
    V, N_, U, F = faces_of(o); cn = np.empty(len(o.data.loops) * 3, np.float32); o.data.corner_normals.foreach_get("vector", cn); cn = cn.reshape(-1, 3); L = np.array([t.loops for t in o.data.loop_triangles]).ravel(); N_ = np.stack([cn[L, 0], cn[L, 2], -cn[L, 1]], 1); y = (V[:, 1] + .55 * s3[1]) / (1.3 * s3[1]); tone = .5 + .5 * np.sin(V @ rg.normal(size=3) * 2.2 + seed); col = mix(mix(lin(dark), lin(base), smooth(-.1, .6, y)[:, None]), lin(warm), (tone * .42 * smooth(.2, .8, N_[:, 1] * .5 + .5))[:, None]); patch = .5 + .5 * np.sin(V[:, 0] * 5.1 + seed) * np.sin(V[:, 2] * 4.3 + 1) * .9; g = smooth(.62, .92, N_[:, 1]) * smooth(.5 - mossy * .5, .75 - mossy * .4, patch); col = mix(col, lin(moss) * (.8 + .5 * patch[:, None]), (g * .85)[:, None])
    p.add(p.w, V * size + np.array(at), N_, U * size, col, np.clip(.35 + .75 * smooth(-.15, .45, y), 0, 1), F.tolist(), STONE); [bpy.data.objects.remove(x) for x in (o, H)]

def rock(seed, lod, s3, mossy=.35, chips=3):
    p = Plant(seed); r = p.r; n = (620, 170, 64)[lod]; boulder(p, (0, .30 * s3[1], 0), 1.12, s3, seed, n, mossy=mossy)
    for i in range(chips): a = i / chips * TAU + r.uniform(-.5, .5); s = r.uniform(.2, .42); boulder(p, (math.sin(a) * (.78 * s3[0] + s * .35), s * .22, math.cos(a) * (.78 * s3[2] + s * .35)), s, (r.uniform(.8, 1.3), r.uniform(.6, 1.2), r.uniform(.8, 1.2)), seed * 7 + i, n // 4, mossy=r.uniform(.1, .5), base=r.choice(("#8d7391", "#7b6590", "#a07f97")), planes=9)
    return p

def slab(seed):
    """A worn flagstone: uneven outline, rounded rim, slightly dished."""
    p = Plant(seed); r = p.r; n = 18; k = [r.uniform(.43, .54) for _ in range(7)]; R = lambda a: np.interp(a % TAU, np.linspace(0, TAU, 8), k + [k[0]]) * (1 + .02 * math.sin(a * 9 + seed)); rows = [(1.0, -.12, 1.0), (1.0, .062, .75), (.985, .080, .5), (.955, .088, .18), (.6, .086, 0), (0, .084, 0)]; V, N_, U, C_, A = [], [], [], [], []; c0, c1 = lin("#a9809a"), lin("#d8ab9c"); t = r.random()
    for q, y, out in rows:
        for i in range(n): a = i / n * TAU; x, z = math.sin(a) * R(a) * q, math.cos(a) * R(a) * q; V.append((x, y, z)); N_.append(unit((math.sin(a) * out, 1 - out * .9, math.cos(a) * out))); U.append((x + seed * .37, z + y * (out > .9))); C_.append(mix(c0, c1, np.clip(t * .6 + .3 * (q < .97) + r.uniform(-.06, .06), 0, 1))); A.append(.5 if y < 0 else .85 if q > .97 else 1)
    p.add(p.w, V, N_, U, C_, A, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n)], STONE); return p

def petals(p, c, up, col, n, L, w, cup, core, rows=3, tip=None):
    """A blossom: curved petals round a domed centre."""
    up = unit(up); a = unit(np.cross(up, (.3, .1, 1))); b = np.cross(up, a); col, tip = lin(col), lin(tip or col); ph = p.r.random() * 6
    for k in range(n):
        t0 = ph + k / n * TAU; d = a * math.cos(t0) + b * math.sin(t0); s = np.cross(up, d); V, N_, U, C_, A = [], [], [], [], []
        for j in range(rows): t = j / (rows - 1); y = .10 * L + L * t; h = cup * L * math.sin(t * 2.3) - (.16 * L * t * t); hw = w * (.45, 1.0, .42)[j] if rows == 3 else w * math.sin(.5 + t * 2.3); [(V.append(c + d * y + up * (h + abs(q) * .12 * L) + s * hw * q), N_.append(unit(up + d * .25 - s * q * .3)), U.append((0, 0)), C_.append(mix(col * .72, tip, t)), A.append(.55 + .45 * t)) for q in (-1, 1)]
        p.add(p.w, V, N_, U, C_, A, [(j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) for j in range(rows - 1)], LEAF)
    R = L * .30; V, N_, C_ = [c + up * R * .9], [up], [lin(core)]; m = 6
    for k in range(m): t0 = k / m * TAU; d = a * math.cos(t0) + b * math.sin(t0); V.append(c + d * R + up * R * .15); N_.append(unit(d + up * .6)); C_.append(lin(core) * .6)
    p.add(p.w, V, N_, [(0, 0)] * (m + 1), C_, [1] * (m + 1), [(0, 1 + k, 1 + (k + 1) % m) for k in range(m)], LEAF)

def flowers(seed, cols, core, kind, n=7):
    p = Plant(seed); r = p.r; stem, leaf0, leaf1 = lin("#1c6b57"), "#10584f", "#4fc39a"
    for i in range(n):
        a = i * 2.39996; d = .06 + .25 * math.sqrt(i / n); x, z = math.sin(a) * d, math.cos(a) * d; h = r.uniform(.26, .46); l = np.array((math.sin(a), 0, math.cos(a))) * r.uniform(.04, .12); top = np.array((x, h, z)) + l; P = [np.array((x, -.03, z)), np.array((x, h * .55, z)) + l * .3, top]; p.limb(P, (.008, .006, .005), 3, stem, stem, None, lambda q, e: .4 + 1.3 * q[1], m=LEAF); c = r.choice(cols); up = unit(np.array((0, 1, 0)) + l * 3.2 + np.array((r.uniform(-.2, .2), 0, r.uniform(-.2, .2)) ))
        if kind == "daisy": petals(p, top, up, c[0], 9, .062, .017, .12, core, tip=c[1])
        elif kind == "poppy": petals(p, top, up, c[0], 5, .068, .042, .62, core, tip=c[1])
        else:
            for k in range(9): t = k / 8; b = k * 2.39996; q = P[1] + (top - P[1]) * (.25 + .9 * t); o = np.array((math.sin(b), .35, math.cos(b))); petals(p, q + o * .012, unit(o), c[0], 4, .030 * (1.15 - .55 * t), .011, .35, core, rows=2, tip=c[1])
        for k in range(2): b = a + k * 2.6 + .6; o = np.array((math.sin(b), 0, math.cos(b))); L = r.uniform(.12, .19); p.strip([np.array((x, .02, z)) + o * L * s_ + np.array((0, L * .9 * math.sin(s_ * 2.2), 0)) for s_ in (0, .5, 1)], np.array((o[2], 0, -o[0])), .05, "fern" if kind == "daisy" else "leafB", lin(leaf0), lin(leaf1), .4, 1, unit(np.array((0, .9, 0)) + o * .3), fold=.2)
    return p

def mushrooms(seed):
    p = Plant(seed); r = p.r
    for x, z, h, R in ((0, 0, .30, .135), (.15, .08, .19, .088), (-.12, .11, .15, .070), (.05, -.13, .11, .052)):
        n = 12; lean = np.array((x * .25, 0, z * .25)); top = np.array((x, h, z)) + lean; p.limb([np.array((x, -.03, z)), np.array((x, h * .5, z)) + lean * .3, top], (R * .36, R * .23, R * .22), 8, lin("#d9b9a8"), lin("#fff0dc"), None, lambda q, d: .45 + 2 * q[1], m=SMOOTH)
        for g, pr, c0, c1, m in ((p.w, [(1.0, -.10), (1.04, .02), (.94, .26), (.68, .50), (.34, .64), (0, .68)], "#a3243f", "#ef5a4c", SMOOTH), (p.g, [(1.0, -.10), (.55, -.02), (.2, .0)], "#ff9a5a", "#ffc98a", SMOOTH)):
            V, N_, C_, A = [], [], [], []
            for j, (q, y) in enumerate(pr):
                for i in range(n): a = i / n * TAU; d = np.array((math.sin(a), 0, math.cos(a))); V.append(top + d * R * q + np.array((0, y * R * 1.25, 0))); N_.append(unit(d * q + np.array((0, .2 + max(0, y) * 1.6 if g is p.w else -1, 0)))); C_.append(mix(lin(c0), lin(c1), j / (len(pr) - 1)) * (.55 if g is p.g else 1)); A.append(.7 + .3 * (j > 1))
            F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(pr) - 1) for i in range(n)]; p.add(g, V, N_, [(0, 0)] * len(V), C_, A, F if g is p.w else [f[::-1] for f in F], m)
        for k in range(6): a = k * 2.4 + x * 9; e = r.uniform(.35, .85); y = math.sqrt(max(0, 1 - e * e)); d = unit((math.sin(a) * e, y, math.cos(a) * e)); c = top + np.array((d[0] * R * 1.0, d[1] * R * .86, d[2] * R * 1.0)); u = unit(np.cross(d, (.2, .1, 1))); v = np.cross(d, u); s = R * r.uniform(.10, .17); p.add(p.w, [c + d * .004] + [c + (u * math.cos(t) + v * math.sin(t)) * s - d * .002 for t in np.linspace(0, TAU, 7)[:-1]], [d] * 7, [(0, 0)] * 7, [lin("#ffe9cf")] * 7, [1] * 7, [(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)], SMOOTH)
    return p

def bush(seed, lod=0, base="#0f5d62", tip="#46c7ac", cards=46, size=.50, r0=.78, h=.66):
    p = Plant(seed); r = p.r; keep, grow = ((1, 1), (3, 1.62), (5, 2.0))[lod]; base, tip = lin(base), lin(tip); S = [(np.array((math.sin(a) * .34, h * .45, math.cos(a) * .34)), .52 * r.uniform(.85, 1.1)) for a in (0, 2.1, 4.2)] + [(np.array((.02, h * .72, 0)), .50)]
    for c, Q in S:
        for i in range(cards):
            y = 1 - (i + .5) / cards * 1.35; rad = math.sqrt(max(0, 1 - y * y)); t = i * 2.39996; d = np.array((math.cos(t) * rad, y * .9, math.sin(t) * rad)); q = (c + d * Q * r.uniform(.7, 1.0)) * np.array((r0 / .78, 1, r0 / .78)); s1, s2, s3, s4 = (r.random() for _ in range(4))
            if q[1] < .02: p.card += 1; continue
            g = np.clip(q[1] / 1.1, 0, 1); p.leaf(q, unit(d + np.array((s1 - .5, s2 - .2, s3 - .5)) * .9), size * (.8 + .4 * s2), "leafB" if s4 < .6 else "leafA", mix(base * .75, tip, np.clip(g * .8 + (s1 - .5) * .3, 0, 1)), np.clip(.30 + .8 * g, .25, 1), unit(d + np.array((0, .5, 0))), keep=keep, grow=grow)
    return p

def fern(seed, n=13, L=.62, base="#155a3a", tip="#63b052", w=.24, p=None, at=(0, 0, 0), arch=.62):
    p = p or Plant(seed); r = p.r; base, tip = lin(base), lin(tip); at = np.array(at, float)
    for i in range(n):
        a = i * 2.39996 + r.uniform(-.2, .2); k = .55 + .45 * (i / n); l = L * r.uniform(.8, 1.15); d = np.array((math.sin(a), 0, math.cos(a))); up = mix(1.05, .45, k) * arch * 1.4; P = [at + d * l * s_ * k * .95 + np.array((0, l * (up * math.sin(s_ * 2.35) - .10 * s_ * s_), 0)) for s_ in np.linspace(.0, 1, 5)]; p.strip(P, np.array((d[2], 0, -d[0])), w * r.uniform(.85, 1.15), "fern", base, mix(base, tip, r.uniform(.6, 1)), .35, 1, unit(np.array((0, .9, 0)) + d * .3), fold=.18)
    return p
