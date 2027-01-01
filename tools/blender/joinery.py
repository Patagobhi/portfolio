"""Carpentry for rooms and furniture: bevelled boards with the grain running along them, cushions, turned and bent parts. Everything is gathered per surface and emitted as one mesh.
Material numbers are the ones in src/scenes/surface.js."""
import math, random, contextlib
import numpy as np
from simkit import *

STONE, WOOD, BARK, SLATE, CLOTH, LEAF, METAL, GLAZE, PAINT, EARTH = 0, .25, .3125, .5, .625, .75, .875, .9375, 1, 0
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
def rotm(rx=0, ry=0, rz=0):
    a, b, c = map(math.radians, (rx, ry, rz)); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]); return Y @ X @ Z

class Build:
    def __init__(s, seed=1): s.r = random.Random(seed); s.g = {}; s.R, s.T = np.eye(3), np.zeros(3); s.charts = []; s.planes = {}; s.baking = False; s.dens = 1.0
    # ---- light pictures: big flat things get their own patch ("chart") in the room's light picture, small ones carry light in their corners
    def chart(s, w, h, k=1.0): s.charts.append([w, h, k * s.dens, None]); return len(s.charts) - 1
    def plane(s, name, fn, P, k=1.0):
        """One patch shared by everything that lies in the same wall, floor or roof. fn: world point -> metres on the patch."""
        c = s.planes.setdefault(name, dict(id=s.chart(0, 0, k), fn=fn)); q = np.array([fn(p) for p in P]); ch = s.charts[c["id"]]; c["lo"] = np.minimum(c.get("lo", q.min(0)), q.min(0)); c["hi"] = np.maximum(c.get("hi", q.max(0)), q.max(0)); return c["id"], q
    def flat(s, name, V, F, k=1.0): i, q = s.plane(name, lambda p: (p[0], p[2]), [s.point(v) for v in V], k); return [(i, [tuple(q[j]) for j in f]) for f in F]
    def pack(s, size, pad=2):
        """Shelf packing at the highest resolution that fits. Returns texels per metre."""
        for c in s.planes.values(): ch = s.charts[c["id"]]; ch[0], ch[1] = c["hi"] - c["lo"]
        def lay(d):
            R = sorted(((i, max(1, math.ceil(max(c[0], c[1]) * d * c[2])), max(1, math.ceil(min(c[0], c[1]) * d * c[2])), c[1] > c[0]) for i, c in enumerate(s.charts)), key=lambda r: (-r[2], -r[1])); x = y = pad; row = 0; out = {}
            for i, w, h, turn in R:
                w2, h2 = w + 2 * pad, h + 2 * pad
                if w2 > size: return None
                if x + w2 > size: x = pad; y += row; row = 0
                if y + h2 > size: return None
                out[i] = (x + pad, y + pad, w, h, turn); x += w2; row = max(row, h2)
            return out
        lo, hi = 8, 400
        for _ in range(14): mid = (lo + hi) / 2; lo, hi = (mid, hi) if lay(mid) else (lo, mid)
        for i, r in lay(lo).items(): s.charts[i][3] = r
        s.size = size; return lo
    def lightuv(s, c, u, v):
        x, y, w, h, turn = s.charts[c][3]; W, H = max(1e-6, s.charts[c][0]), max(1e-6, s.charts[c][1]); a, b_ = (v / H, u / W) if turn else (u / W, v / H); return ((x + .5 + a * (w - 1)) / s.size, (y + .5 + b_ * (h - 1)) / s.size)
    @contextlib.contextmanager
    def at(s, x=0, y=0, z=0, ry=0, rx=0, rz=0, k=1):
        R, T = s.R, s.T; s.T = R @ np.array((x, y, z), float) + T; s.R = R @ rotm(rx, ry, rz) * k
        try: yield s
        finally: s.R, s.T = R, T
    def point(s, p): return s.R @ np.asarray(p, float) + s.T
    def add(s, V, N_, U, col, m, F, group="solid", jitter=0, a=None, lm=None):
        g = s.g.setdefault("baked" if lm else group, dict(v=[], n=[], u=[], c=[], m=[], f=[], a=[], l=[], k=0)); g["l"] += lm or []; V = np.asarray(V, float); N_ = np.asarray(N_, float); n = len(V); col = np.asarray(lin(col) if isinstance(col, str) else col, float); col = np.broadcast_to(col, (n, 3)) * (1 + (s.r.uniform(-jitter, jitter) if jitter else 0)); nn = N_ @ s.R.T; nn = nn / (np.linalg.norm(nn, axis=1)[:, None] + 1e-12)
        g["v"].append(V @ s.R.T + s.T); g["n"].append(nn); g["u"].append(np.asarray(U, float)); g["c"].append(col); g["m"].append(np.full(n, m, float)); g["a"].append(np.ones(n) if a is None else np.asarray(a, float)); g["f"] += [tuple(int(i) + g["k"] for i in f) for f in F]; g["k"] += n
    def box(s, c, size, col, m=WOOD, b=.008, rot=(0, 0, 0), jitter=.09, group="solid", skip=(), grain=None, plane=None, dens=1.0):
        """A board with worn edges: flat faces, rounded arrises, grain along its length. skip: faces nobody sees, such as "-y"."""
        h = np.array(size, float) / 2; b = min(b, .42 * h.min()); b = 0 if b < .0022 else b; R = rotm(*rot); g = int(np.argmax(h)) if grain is None else grain; off = (s.r.random() * 8, s.r.random() * 8); V, N_, U, ids = [], [], [], {}
        for n in range(3):
            t = [a for a in range(3) if a != n]
            for sg in (-1, 1):
                for a in (-1, 1):
                    for d in (-1, 1):
                        p = np.zeros(3); p[n] = sg * h[n]; p[t[0]] = a * (h[t[0]] - b); p[t[1]] = d * (h[t[1]] - b); e = np.zeros(3); e[n] = sg; k = [0, 0, 0]; k[n] = sg; k[t[0]] = a; k[t[1]] = d; ids[(n, *k)] = len(V); V.append(p); N_.append(e)
                        if n != g: o = [q for q in t if q != g][0]; U.append((p[g] + off[0], p[o] + sg * n * .37 + off[1]))
                        else: U.append((p[t[0]] * .5 + off[0], p[t[1]] + off[1]))
        F, L = [], []; d3 = sorted(size); big = s.baking and group == "solid" and (plane or d3[2] > .45 or d3[1] > .14); area = {n: h[(n + 1) % 3] * h[(n + 2) % 3] for n in range(3)}; pat = {}; names = {(0, -1): "-x", (0, 1): "+x", (1, -1): "-y", (1, 1): "+y", (2, -1): "-z", (2, 1): "+z"}
        def quad(q, on):
            P = [V[i] for i in q]; nrm = np.cross(P[1] - P[0], P[2] - P[0]); q = tuple(q) if nrm @ sum(P) > 0 else tuple(q[::-1]); F.append(q)
            if not big: return
            if plane: L.append(None); return
            n, sg = max((e for e in on if names[e] not in skip), key=lambda e: area[e[0]]); t = [a for a in range(3) if a != n]
            if (n, sg) not in pat: pat[(n, sg)] = s.chart(2 * h[t[0]], 2 * h[t[1]], dens * (.45 if n == 1 and sg < 0 else 1))
            L.append((pat[(n, sg)], [(V[i][t[0]] + h[t[0]], V[i][t[1]] + h[t[1]]) for i in q]))
        for n in range(3):
            t = [a for a in range(3) if a != n]
            for sg in (-1, 1):
                if names[(n, sg)] in skip: continue
                q = []
                for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1)): k = [0, 0, 0]; k[n] = sg; k[t[0]] = a; k[t[1]] = d; q.append(ids[(n, *k)])
                quad(q, [(n, sg)])
        for a in range(3) if b else ():                                                                                     # the twelve edges
            n1, n2 = [q for q in range(3) if q != a]
            for s1 in (-1, 1):
                for s2 in (-1, 1):
                    if names[(n1, s1)] in skip and names[(n2, s2)] in skip: continue
                    q = []
                    for n, e in ((n1, -1), (n1, 1), (n2, 1), (n2, -1)): k = [0, 0, 0]; k[n1] = s1; k[n2] = s2; k[a] = e; q.append(ids[(n, *k)])
                    quad(q, [(n1, s1), (n2, s2)])
        for sx in (-1, 1) if b else ():
            for sy in (-1, 1):
                for sz in (-1, 1):
                    on = [(0, sx), (1, sy), (2, sz)]
                    if any(names[e] not in skip for e in on): quad([ids[(n, sx, sy, sz)] for n in range(3)], on)
        P = np.array(V) @ R.T + np.array(c, float)
        if big and plane: ci, q = s.plane(plane[0], plane[1], P @ s.R.T + s.T, dens); L = [(ci, [tuple(q[i]) for i in f]) for f in F]
        s.add(P, np.array(N_) @ R.T, U, col, m, F, group, jitter, lm=L if big else None)
    def beam(s, p0, p1, w, h, col, m=WOOD, up=(0, 1, 0), **k):
        """A timber from p0 to p1, w across and h deep along `up`."""
        p0, p1 = np.array(p0, float), np.array(p1, float); d = unit(p1 - p0); u = np.array(up, float); u = unit(u - d * (d @ u)) if abs(d @ unit(u)) < .98 else unit(np.cross(d, (1, 0, .1))); w_ = np.cross(u, d); R0, T0 = s.R, s.T; s.T = R0 @ ((p0 + p1) / 2) + T0; s.R = R0 @ np.stack([w_, u, d], 1); s.box((0, 0, 0), (w, h, np.linalg.norm(p1 - p0)), col, m, **k); s.R, s.T = R0, T0
    def soft(s, c, size, r, col, m=CLOTH, puff=(0, 0, 0), n=8, rot=(0, 0, 0), jitter=.02, group="solid", fn=None, scale=1):
        """A cushion, pad or moulded shell: a box rounded by r whose faces bulge by puff."""
        h = np.array(size, float) / 2; r = min(r, h.min() * .98); R = rotm(*rot); t = np.linspace(-1, 1, n + 1); V, U, F = [], [], []
        for a in range(3):
            q = [x for x in range(3) if x != a]
            for sg in (-1, 1):
                k = len(V)
                for i in range(n + 1):
                    for j in range(n + 1): p = np.zeros(3); p[a] = sg; p[q[0]] = t[i]; p[q[1]] = t[j]; V.append(p); U.append((t[i] * h[q[0]] * scale, t[j] * h[q[1]] * scale))
                for i in range(n):
                    for j in range(n): f = (k + i * (n + 1) + j, k + (i + 1) * (n + 1) + j, k + (i + 1) * (n + 1) + j + 1, k + i * (n + 1) + j + 1); F.append(f if (sg > 0) == (a != 1) else f[::-1])
        Q = np.array(V); P = Q * h; inner = np.clip(P, -(h - r), h - r); d = P - inner; l = np.linalg.norm(d, axis=1)[:, None]; P = inner + d / np.maximum(l, 1e-9) * np.where(l > 0, r, 0); w = np.cos(np.clip(Q, -1, 1) * math.pi / 2)
        for a in range(3):
            if puff[a]: q = [x for x in range(3) if x != a]; P[:, a] += np.sign(Q[:, a]) * np.abs(Q[:, a]) ** 3 * puff[a] * (w[:, q[0]] * w[:, q[1]]) ** .7
        if fn: P = fn(P)
        N_ = np.zeros_like(P); key = {}
        idx = np.array([key.setdefault(tuple(np.round(p, 5)), len(key)) for p in P]); acc = np.zeros((len(key), 3))
        for f in F:
            a_, b_, c_ = P[f[0]], P[f[1]], P[f[2]]; e = np.cross(b_ - a_, P[f[3]] - a_) + np.cross(c_ - b_, P[f[3]] - b_)
            for i in f: acc[idx[i]] += e
        N_ = acc[idx]; s.add(P @ R.T + np.array(c, float), N_ @ R.T, U, col, m, F, group, jitter)
    def lathe(s, c, prof, col, m=PAINT, n=20, rot=(0, 0, 0), cols=None, group="solid", jitter=.03, sharp=38, sx=1, sz=1):
        """A turned part. prof: (radius, height) from bottom to top. Corners sharper than `sharp` degrees stay crisp."""
        P = [np.array(p, float) for p in prof]; R = rotm(*rot); D = [unit((b - a)) if np.linalg.norm(b - a) > 1e-9 else np.array((1., 0)) for a, b in zip(P, P[1:])]; nr = [np.array((d[1], -d[0])) for d in D]; rows = []
        for i in range(len(P)):
            if i == 0: rows.append((P[i], nr[0], i, 1))
            elif i == len(P) - 1: rows.append((P[i], nr[-1], i, 0))
            elif math.degrees(math.acos(np.clip(D[i - 1] @ D[i], -1, 1))) > sharp: rows += [(P[i], nr[i - 1], i, 0), (P[i], nr[i], i, 1)]
            else: rows.append((P[i], unit(nr[i - 1] + nr[i]), i, 1))
        V, N_, U, C_, F, l = [], [], [], [], [], 0; base = lin(col) if isinstance(col, str) else np.array(col)
        for k, (p, q, i, _) in enumerate(rows):
            if k: l += np.linalg.norm(p - rows[k - 1][0])
            cc = base if not cols or cols[i] is None else lin(cols[i])
            for j in range(n + 1): a = j / n * TAU; V.append((math.sin(a) * p[0] * sx, p[1], math.cos(a) * p[0] * sz)); N_.append((math.sin(a) * q[0], q[1], math.cos(a) * q[0])); U.append((j / n * max(.25, round(TAU * max(p_[0] for p_ in P) * 4) / 4), l)); C_.append(cc)
        for k in range(len(rows) - 1):
            if rows[k][3] == 0: continue
            for j in range(n): F.append((k * (n + 1) + j, k * (n + 1) + j + 1, (k + 1) * (n + 1) + j + 1, (k + 1) * (n + 1) + j))
        s.add(np.array(V) @ R.T + np.array(c, float), np.array(N_) @ R.T, U, np.array(C_), m, F, group, jitter)
    def ball(s, c, r, col, m=PAINT, n=14, **k): r3 = (r, r, r) if np.isscalar(r) else r; s.lathe(c, [(r3[0] * math.sin(t), -r3[1] * math.cos(t)) for t in np.linspace(.001, math.pi - .001, n // 2 + 2)], col, m, n, sharp=180, sz=r3[2] / r3[0], **k)
    def tube(s, P, R, col, m=METAL, n=8, group="solid", jitter=.02, caps=True):
        P = np.array(P, float); R = np.full(len(P), R, float) if np.isscalar(R) else np.array(R, float); T, A, B_ = frames(P, (.13, .2, 1)); V, N_, U, F = [], [], [], []; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        for i in range(len(P)):
            for j in range(n + 1): a = j / n * TAU; d = A[i] * math.cos(a) + B_[i] * math.sin(a); V.append(P[i] + d * R[i]); N_.append(d); U.append((L[i], j / n * TAU * R.max()))
        F = [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(len(P) - 1) for j in range(n)]
        if caps:
            for i, sg in ((0, -1), (len(P) - 1, 1)):
                k = len(V); V.append(P[i]); N_.append(T[i] * sg); U.append((0, 0))
                for j in range(n): a = j / n * TAU; V.append(P[i] + (A[i] * math.cos(a) + B_[i] * math.sin(a)) * R[i]); N_.append(T[i] * sg); U.append((math.cos(a) * R[i], math.sin(a) * R[i]))
                F += [(k, k + 1 + j, k + 1 + (j + 1) % n) if sg > 0 else (k, k + 1 + (j + 1) % n, k + 1 + j) for j in range(n)]
        s.add(V, N_, U, col, m, F, group, jitter)
    def plate(s, pts, t, col, m=PAINT, **k):
        """A flat shape cut from sheet: pts in xy, thickness t along z, convex."""
        c = np.mean(pts, 0); n = len(pts); V = [(x, y, t / 2) for x, y in pts] + [(x, y, -t / 2) for x, y in pts]; N_ = [(0, 0, 1)] * n + [(0, 0, -1)] * n; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]; area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n)); F = F if area > 0 else [f[::-1] for f in F]
        for i in range(n): a, b = np.array(pts[i]), np.array(pts[(i + 1) % n]); d = unit(b - a) * (1 if area > 0 else -1); o = len(V); V += [(*a, t / 2), (*a, -t / 2), (*b, -t / 2), (*b, t / 2)]; N_ += [(d[1], -d[0], 0)] * 4; F.append((o, o + 1, o + 2, o + 3) if area > 0 else (o + 3, o + 2, o + 1, o))
        s.add(V, N_, [(v[0], v[1]) for v in V], col, m, F, **k)
    def emit(s, name, col, mats):
        """One object per group. Attributes as the game reads them: Col = sqrt(colour) + shade, _LIGHT.a = material number, UVMap = metres packed into 0..1."""
        out = {}; s.lo = {c["id"]: c["lo"] for c in s.planes.values()}
        for k, g in s.g.items():
            V = np.concatenate(g["v"]); o = obj(f"{name}_{k}", V, g["f"], col, mat=mats[k]); me = o.data; n = len(V); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", lv); me.uv_layers.new(name="UVMap").data.foreach_set("uv", ((np.concatenate(g["u"])[lv] + 16) / 64).astype(np.float32).ravel()); 
            if g["l"]: me.uv_layers.new(name="light").data.foreach_set("uv", np.array([s.lightuv(c_, x - (s.lo.get(c_, (0, 0))[0]), y - (s.lo.get(c_, (0, 0))[1])) for c_, q in g["l"] for x, y in q], np.float32).ravel())
            c = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); c.data.foreach_set("color", np.concatenate([np.sqrt(np.clip(np.concatenate(g["c"]), 0, 1)), np.concatenate(g["a"])[:, None]], 1).astype(np.float32).ravel()); q = me.attributes.new("_LIGHT", "FLOAT_COLOR", "POINT"); q.data.foreach_set("color", np.concatenate([np.zeros((n, 3)), np.concatenate(g["m"])[:, None]], 1).astype(np.float32).ravel()); me.color_attributes.active_color = me.color_attributes["Col"]; me.normals_split_custom_set_from_vertices([B(v) for v in np.concatenate(g["n"])]); out[k] = o
        return out
