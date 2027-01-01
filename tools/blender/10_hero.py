"""The player, modelled from the three-view sheet. Shapes, hair, clothes, shoes, headphones, backpack; then one texture set is painted for all of it.
Run in Blender with ROOT defined. Rig and clips follow in 11_hero_rig.py."""
import sys; sys.path.insert(0, os.path.join(ROOT, "tools", "blender")) if (os := __import__("os")) else None
import importlib, simkit; importlib.reload(simkit); from simkit import *
random.seed(7); np.random.seed(7)
C = collection("CHARACTER_Simant"); PART = {}
S = .001967; px = lambda x, y, c=335: ((x - c) * S, (952 - y) * S)           # a point on the sheet, in metres

def mirror(o, name):
    d = o.copy(); d.data = o.data.copy(); C.objects.link(d); d.name = d.data.name = name; P = coords(d); P[:, 0] *= -1; setcoords(d, P); d.data.flip_normals(); return d
def body_rings(K, n=64, M=90, fn=None):
    """Upright loft. K rows: y, half width, depth front, depth back, centre x, centre z, squareness."""
    ys = np.linspace(K[0][0], K[-1][0], M); V = keys(ys, K); R = []
    for y, (w, f, b_, cx, cz, e) in zip(ys, V):
        row = []
        for i in range(n):
            a = i / n * TAU; c, s = sup(a, e); k = fn(y, a) if fn else 1; row.append((cx + w * c * k, y, cz + (f if s > 0 else b_) * s * k))
        R.append(row)
    return R
bump = lambda x, c, w: math.exp(-((x - c) / w) ** 2)

# ---- hoodie --------------------------------------------------------------------------------------------------------------
SH, EL, WR = np.array((.150, 1.185, 0.)), np.array((.300, 1.005, 0.)), np.array((.430, .855, .008))
def folds_torso(y, a):
    return 1 + .020 * bump(y, .935, .022) * (1 + .5 * math.sin(a * 3 + 1)) + .012 * math.sin(a * 4 + y * 55) * bump(y, .97, .05) + .010 * math.sin(y * 120 + 2 * math.sin(a * 2)) * bump(y, .945, .04)
torso = outward(obj("torso", *skin_rings(body_rings([(.843, .146, .094, .096, 0, 0, 2.5), (.848, .153, .101, .103, 0, 0, 2.5), (.895, .150, .094, .096, 0, 0, 2.5), (.915, .153, .102, .102, 0, 0, 2.5), (.945, .156, .107, .104, 0, 0, 2.5), (1.02, .150, .104, .100, 0, 0, 2.5), (1.08, .146, .101, .102, 0, 0, 2.5), (1.14, .149, .098, .104, 0, 0, 2.5), (1.185, .146, .090, .100, 0, 0, 2.4), (1.215, .126, .080, .092, 0, -.004, 2.3), (1.245, .095, .070, .080, 0, -.006, 2.2), (1.275, .07, .06, .062, 0, -.004, 2)], fn=folds_torso)), C))
def sleeve_fold(s, a):
    d = lambda c, w, amp, ph: 2.1 * amp * bump(s + .040 * math.sin(a + ph), c, w) * (.65 + .35 * math.sin(a * 2 + ph * 3)); return 1 + d(.40, .020, .05, 0) - d(.445, .018, .05, .4) + d(.49, .02, .055, 1) - d(.53, .018, .045, 2) + d(.58, .02, .05, 3) + d(.70, .026, .05, 1.4) - d(.755, .022, .055, 2.2) + d(.80, .022, .06, .3) - d(.845, .018, .04, 4) + d(.18, .03, .02, 2)
t = np.linspace(0, 1, 110)[:, None]; A0 = np.array((.085, 1.180, -.002)); arm_path = np.where(t < .16, A0 + (SH - A0) * (t / .16), np.where(t < .56, SH + (EL - SH) * ((t - .16) / .40), EL + (WR - EL) * ((t - .56) / .44)))
for _ in range(14): arm_path[1:-1] = (arm_path[:-2] + 2 * arm_path[1:-1] + arm_path[2:]) / 4
ra = keys(t[:, 0], [(0, .060), (.16, .066), (.30, .058), (.48, .053), (.60, .055), (.74, .060), (.84, .064), (.90, .058), (.925, .046), (.935, .045), (1, .0445)])[:, 0]
slv = tube("sleeveL", arm_path, ra, ra * .98, C, n=48, fn=sleeve_fold)
# the collar stands round the neck and runs out into the hood that hangs on his back
def collar():
    R = []; n, m = 72, 20
    for i in range(n):
        ph = i / n * TAU; s, c = math.sin(ph), math.cos(ph); front = .5 + .5 * c                                          # ph 0 = front
        ctr = np.array((.104 * s, 1.264 + .010 * (1 - front) - .030 * front ** 3, (.083 if c > 0 else .080) * c - .010)); rad = np.array((s, 0, c * .9)); rad /= np.linalg.norm(rad)
        th, hh, lean = .027 + .006 * (1 - front), .042 + .006 * front ** 2, .42; up = np.array((0, 1, 0)) * math.cos(lean) - rad * math.sin(lean)
        up /= np.linalg.norm(up); out = rad - up * rad.dot(up); out /= np.linalg.norm(out); row = []
        for j in range(m): a = j / m * TAU; x, y = sup(a, 2.3); row.append(ctr + out * x * th + up * y * hh + out * .006 * math.sin(ph * 5 + 1) * max(0, x))
        R.append(row)
    return outward(obj("collar", *skin_rings(R, closed=True), C))
def hood():
    ys = np.linspace(1.290, 1.098, 46); V = keys(-ys, [(-1.290, .060, .022, -.085), (-1.276, .118, .046, -.085), (-1.25, .150, .066, -.084), (-1.21, .155, .076, -.084), (-1.17, .136, .074, -.088), (-1.135, .102, .060, -.092), (-1.110, .060, .040, -.094), (-1.098, .020, .018, -.096)]); R = []
    for y, (w, d, z) in zip(ys, V):
        row = []
        for i in range(56):
            a = i / 56 * TAU; c, s = sup(a, 2.1); k = 1 + .035 * math.sin(c * 4.2 + y * 40) * bump(y, 1.17, .05); drop = .012 * (c ** 2); row.append((w * c * k, y + drop, z + (d * .6 if s > 0 else d * k) * s))
        R.append(row)
    return outward(obj("hood", *skin_rings(R), C))
hoodie = join([torso, slv, mirror(slv, "sleeveR"), collar(), hood()], "hoodie"); remesh(hoodie, .0038, 5)
def hollow(o):                                                                                                       # room for the neck inside the collar
    P = coords(o); q = np.hypot(P[:, 0] / .084, (P[:, 2] + .006) / .066); k = (q < 1) & (P[:, 1] > 1.19); P[k, 1] = np.minimum(P[k, 1], 1.19 + .09 * q[k] ** 5); setcoords(o, P)
hollow(hoodie)
def pocket(o):
    P, N = coords(o), normals(o); w = .078 + np.clip((.985 - P[:, 1]) / .085, 0, 1) * .038; k = smooth(0, .007, w - np.abs(P[:, 0])) * smooth(0, .006, .985 - P[:, 1]) * smooth(.898, .906, P[:, 1]) * (P[:, 2] > .03); P += N * (k * .0062)[:, None]
    hem = smooth(.912, .904, P[:, 1]) * (np.abs(P[:, 0]) < .17); P -= N * (hem * .004)[:, None]; setcoords(o, P)
pocket(hoodie)

# ---- trousers --------------------------------------------------------------------------------------------------------------
HIP, KN, AN = np.array((.090, .76, 0.)), np.array((.112, .435, .006)), np.array((.124, .115, -.008))
pelvis = outward(obj("pelvis", *skin_rings(body_rings([(.690, .060, .060, .062, 0, 0, 2.2), (.715, .130, .084, .090, 0, 0, 2.2), (.75, .158, .096, .106, 0, 0, 2.3), (.80, .155, .097, .107, 0, 0, 2.4), (.832, .145, .094, .099, 0, 0, 2.5), (.855, .138, .088, .092, 0, 0, 2.5), (.895, .130, .082, .084, 0, 0, 2.5)], M=50)), C))
def leg_fold(s, a):
    d = lambda c, w, amp, ph: 2.1 * amp * bump(s + .026 * math.sin(a + ph), c, w) * (.65 + .35 * math.sin(a * 2 + ph * 3)); return 1 + d(.46, .020, .030, 0) - d(.50, .018, .03, 1) + d(.54, .018, .035, 2.4) + d(.70, .022, .045, .8) - d(.74, .018, .05, 1.5) + d(.785, .02, .06, 3) - d(.825, .016, .055, .2) + d(.865, .018, .06, 1.2) - d(.895, .014, .04, 2) + d(.25, .05, .015, 1)
s = np.linspace(0, 1, 110)[:, None]; top = np.array((.082, .80, -.002)); bot = np.array((.1235, .175, -.006)); lp = np.where(s < .08, top + (HIP - top) * s / .08, np.where(s < .55, HIP + (KN - HIP) * (s - .08) / .47, KN + (bot - KN) * (s - .55) / .45))
for _ in range(10): lp[1:-1] = (lp[:-2] + 2 * lp[1:-1] + lp[2:]) / 4
rz = keys(s[:, 0], [(0, .090), (.14, .098), (.35, .090), (.55, .083), (.72, .084), (.83, .085), (.895, .074), (.925, .058), (.94, .056), (1, .055)])[:, 0]; rx = keys(s[:, 0], [(0, .070), (.14, .079), (.35, .078), (.55, .077), (.72, .082), (.83, .082), (.895, .068), (.925, .050), (.94, .049), (1, .048)])[:, 0]
leg = tube("legL", lp, rz, rx, C, n=48, fn=leg_fold, e=2.2)
trousers = join([pelvis, leg, mirror(leg, "legR")], "trousers"); remesh(trousers, .0038, 5)
from mathutils.bvhtree import BVHTree
LEGS = BVHTree.FromObject(trousers, bpy.context.evaluated_depsgraph_get())
def cargo(m):
    """A bellows pocket with a flap and a button, laid onto the outside of the thigh."""
    os_ = [box("p", (0, 0, 0), (.112, .150, .026), C, .010, 2, sub=4), box("f", (0, .060, .008), (.122, .052, .024), C, .008, 2, sub=4), lathe("b", (0, .046, .021), [(.001, .006), (.007, .0055), (.009, .003), (.009, 0)], C, 12, (0, 0, 1))]
    o = join(os_, "pocketL"); P = coords(o)
    for i, (x, y, z) in enumerate(P):
        a = x / .092; yy = y + .600; ax = mix(HIP, KN, (HIP[1] - yy) / (HIP[1] - KN[1])); d = np.array((math.cos(a), 0, -math.sin(a) )); h = LEGS.ray_cast(Vector(B(ax + d * .3)), Vector(B(-d))); q = h[0]; P[i] = np.array((q.x, q.z, -q.y)) + d * (z + .008)
    setcoords(o, P); outward(o); return o
pk = cargo(1); pk2 = mirror(pk, "pocketR")
tee = outward(obj("tee", *skin_rings([[(x * k, y + .003 * math.sin(i / 64 * TAU * 5), z * k) for i in range(64) for x, z in [(sup(i / 64 * TAU, 2.5)[0] * w, sup(i / 64 * TAU, 2.5)[1] * d)]] for y, w, d, k in ((.900, .131, .083, 1), (.862, .1405, .0895, 1), (.845, .1435, .0925, 1), (.832, .152, .101, 1), (.818, .155, .104, 1), (.8145, .1535, .102, 1), (.818, .151, .099, 1), (.860, .142, .091, 1))], False, False), C))

# ---- head --------------------------------------------------------------------------------------------------------------
HC = np.array((0, 1.478, -.004))
HK = [(1.318, .030, .100, .030), (1.322, .040, .110, .045), (1.334, .060, .124, .070), (1.356, .085, .136, .098), (1.386, .112, .146, .122), (1.42, .134, .151, .142), (1.46, .1405, .153, .155), (1.51, .1405, .153, .160), (1.56, .134, .145, .156), (1.60, .116, .124, .140), (1.63, .088, .094, .110), (1.648, .052, .056, .068), (1.654, .012, .013, .016)]
def head():
    n, M = 64, 50; ys = 1.318 + (1.654 - 1.318) * (.5 - .5 * np.cos(np.linspace(0, math.pi, M))); V = keys(ys, HK); R = []
    for y, (w, f, b_) in zip(ys, V):
        row = []
        for i in range(n):
            a = i / n * TAU; c, s = sup(a, 2.25 if y < 1.56 else 2.1); x, z = w * c, (f if s > 0 else b_) * s - .004
            if s > 0:
                z += .026 * math.exp(-(x / .0125) ** 2 - ((y - 1.411) / .0135) ** 2) + .010 * math.exp(-(x / .010) ** 2 - ((y - 1.440) / .028) ** 2) + .006 * math.exp(-((abs(x) - .011) / .008) ** 2 - ((y - 1.405) / .007) ** 2)            # nose
                z -= .0070 * math.exp(-((abs(x) - .066) / .040) ** 2 - ((y - 1.458) / .034) ** 2)                                                                  # where the eyes sit
                z += .0055 * math.exp(-((abs(x) - .072) / .030) ** 2 - ((y - 1.400) / .022) ** 2)                                                                  # cheeks
                curve = 1.3745 + 8.5 * x * x; z += .0045 * math.exp(-(x / .020) ** 2 - ((y - curve + .0085) / .0060) ** 2) + .0025 * math.exp(-(x / .017) ** 2 - ((y - curve - .008) / .006) ** 2) - .0055 * math.exp(-((y - curve) / .0028) ** 2) * (1 - smooth(.026, .037, abs(x)))   # lips and the smile
                z -= .003 * math.exp(-((abs(x) - .037) / .006) ** 2 - ((y - 1.3835) / .006) ** 2); z += .004 * math.exp(-(x / .026) ** 2 - ((y - 1.338) / .016) ** 2)     # corners, chin
            row.append((x, y, z))
        R.append(row)
    return outward(obj("head", *skin_rings(R), C))
face = head(); neck = outward(obj("neck", *skin_rings(body_rings([(1.175, .070, .060, .064, 0, -.006, 2), (1.23, .054, .050, .054, 0, -.006, 2), (1.29, .050, .048, .052, 0, -.006, 2), (1.37, .056, .052, .060, 0, -.008, 2)], n=32, M=14)), C))
dg = bpy.context.evaluated_depsgraph_get(); FACE = BVHTree.FromObject(face, dg)
def on_face(x, y, lift=0):
    h = FACE.ray_cast(Vector(B((x, y, .4))), Vector((0, 1, 0))); q, nn = h[0], h[1]; return np.array((q.x, q.z, -q.y)) + np.array((nn.x, nn.z, -nn.y)) * lift
def patch(name, cx, cy, rx, ry, lift, dome=0, e=2, n=36, rings=5, shape=None):
    """A thin oval that follows the face: eyes are built up from these."""
    V, F = [on_face(cx, cy, lift + dome)], []
    for j in range(1, rings + 1):
        q = j / rings
        for i in range(n):
            a = i / n * TAU; c, s_ = sup(a, e); kx, ky = shape(a) if shape else (1, 1); V.append(on_face(cx + rx * c * q * kx, cy + ry * s_ * q * ky, lift + dome * (1 - q * q) - (.0028 if j == rings else 0)))
    F += [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + (j - 1) * n + i, 1 + (j - 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n, 1 + j * n + i) for j in range(1, rings) for i in range(n)]
    o = outward(obj(name, V, F, C)); N = normals(o)
    if N[:, 2].mean() < 0: o.data.flip_normals()
    return o
EY = 1.4545; EX = .0665
def eye(m):
    lid = lambda a: (1, 1 if math.sin(a) < 0 else .90); w = patch("white", EX * m, EY, .0355, .0345, .0016, .0030, 2.25, shape=lid); ir = patch("iris", (EX - .0035) * m, EY - .001, .0262, .0288, .0032, .0032, 2, 32, 4); pu = patch("pupil", (EX - .0035) * m, EY - .0005, .0150, .0172, .0046, .0032, 2, 26, 3)
    g1 = patch("glint", (EX - .0035) * m + .0085, EY + .0125, .0070, .0080, .0064, .0030, 2, 18, 2); g2 = patch("glint2", (EX - .0035) * m - .0085, EY - .0125, .0036, .0038, .0062, .0028, 2, 12, 2)
    P = []; W_ = []
    for i in range(23):
        u = i / 22; a = math.pi * (1.06 - 1.12 * u); P.append(on_face(EX * m + .0372 * math.cos(a) * 1.0, EY - .002 + .0340 * max(-.10, math.sin(a)), .0036)); W_.append(.0062 * math.sin(math.pi * min(1, max(.0, u * .92 + .04))) ** .6 + .0006)
    lash = tube("lash", P, np.array(W_) * .75, W_, C, n=8, up=(0, 0, 1)); return [w, ir, pu, g1, g2, lash]
eyes = {m: eye(m) for m in (1, -1)}
def brow(m):
    P, W_ = [], []
    for i in range(17): u = i / 16; x = .026 + .078 * u; P.append(on_face(x * m, 1.5135 + .0125 * math.sin(u * 2.35) - .010 * max(0, u - .55), .0022)); W_.append(.0092 * (math.sin(math.pi * (u * .78 + .13)) ** .55))
    return tube("brow", P, .0045, np.array(W_), C, n=10, up=(0, 0, 1))
brows = [brow(1), brow(-1)]
ear = [outward(obj("ear", *skin_rings([[(.139 * m + .012 * m * math.sin(j / 7 * math.pi), 1.445 + .030 * math.cos(i / 16 * TAU) * (.55 + .45 * math.sin(j / 7 * math.pi)), -.012 + .020 * math.sin(i / 16 * TAU)) for i in range(16)] for j in range(8)]), C)) for m in (1, -1)]

# ---- hair: a cap under layered, leaf-shaped locks ----------------------------------------------------------------------------
def skull(az, el, r=1.0):
    """az 0 = front, 90 = his left; el 90 = crown. Hair-side surface."""
    a, e = math.radians(az), math.radians(el); d = np.array((math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))); k = np.array((.156, .198, .160 if d[2] > 0 else .172)); return HC + np.array((0, .012, -.006)) + d * k * r
def lock(name, P0, P1, w, th=.42, lift=.06, curl=(0, 0, 0), n=8, m=10, root=.62, e=1.7, spike=False):
    P0, P1 = np.array(P0, float), np.array(P1, float); mid = (P0 + P1) / 2; cen = HC + np.array((0, .0, -.01)); out = mid - cen; out /= np.linalg.norm(out); L = np.linalg.norm(P1 - P0); c1 = P0 + (P1 - P0) * .30 + out * lift + np.array(curl) * .4; c2 = P0 + (P1 - P0) * .70 + out * lift * .85 + np.array(curl)
    s_ = np.linspace(0, 1, m)[:, None]; P = (1 - s_) ** 3 * P0 + 3 * s_ * (1 - s_) ** 2 * c1 + 3 * s_ ** 2 * (1 - s_) * c2 + s_ ** 3 * P1; u = s_[:, 0]; W_ = w * np.where(u < .38, root + (1 - root) * np.sin(u / .38 * math.pi / 2), np.maximum(1 - ((u - .38) / .62) ** 1.9, .012))
    if spike: W_ = w * np.maximum(1 - u ** 1.25, .010)
    T, U, V = frames(P, out); R = []
    for j in range(m):
        o_ = P[j] - cen; o_ = o_ - T[j] * o_.dot(T[j]); o_ /= np.linalg.norm(o_) + 1e-9; v = np.cross(T[j], o_); row = []
        for i in range(n): a = i / n * TAU; c, q = sup(a, e); row.append(P[j] + v * W_[j] * c + o_ * W_[j] * th * (q if q > 0 else q * .55))
        R.append(row)
    o = outward(obj(name, *skin_rings(R), C)); attr(o, "lock_s", np.append(np.repeat(u, n), [0, 1])); attr(o, "lock_a", np.append(np.tile([math.cos(i / n * TAU) for i in range(n)], m), [0, 0])); attr(o, "lock_id", np.full(m * n + 2, random.random())); return o
locks = []; L = lambda *a, **k: locks.append(lock("lock", *a, **k)); F = lambda x, y, z: (*px(x, y), z)
# crown and the two tall ones
K = dict(spike=True, th=.62); L(skull(-26, 62), F(281, 36, .045), .066, lift=.016, curl=(-.030, .006, .0), **K); L(skull(16, 68), F(362, 32, .030), .060, lift=.006, curl=(.034, -.012, -.004), **K); L(skull(62, 62), (.118, 1.775, -.030), .058, lift=.010, curl=(.022, -.004, 0), **K); L(skull(-82, 60), (-.150, 1.752, -.035), .058, lift=.012, curl=(-.014, .004, 0), **K); L(skull(150, 66), (.040, 1.786, -.110), .062, lift=.010, curl=(0, .006, -.02), **K); L(skull(-138, 64), (-.080, 1.772, -.105), .060, lift=.010, curl=(-.01, 0, -.01), **K)
L(skull(0, 88, .9), skull(4, 40, 1.10), .080, lift=.020, th=.45); L(skull(90, 88, .9), skull(92, 40, 1.12), .080, lift=.020, th=.45); L(skull(-90, 88, .9), skull(-92, 40, 1.12), .080, lift=.020, th=.45); L(skull(180, 88, .9), skull(178, 40, 1.12), .084, lift=.020, th=.45)
# the fringe, swept to his right from a parting over his left brow
L(skull(8, 64), F(229, 170, .100), .066, lift=.056, curl=(-.02, .030, .022), th=.40); L(skull(6, 60), F(262, 158, .140), .058, lift=.050, curl=(-.01, .020, .020), th=.40); L(skull(14, 56), F(298, 163, .158), .050, lift=.040, curl=(-.012, .016, .010), th=.42); L(skull(18, 56), F(338, 168, .160), .048, lift=.036, curl=(-.016, .010, .008), th=.42); L(skull(26, 54), F(374, 160, .150), .046, lift=.034, curl=(-.006, .01, .006))
L(skull(34, 52), F(410, 186, .100), .050, lift=.036, curl=(.016, .018, .01), th=.42); L(skull(2, 70), F(224, 117, .070), .046, lift=.036, curl=(-.02, .02, .01), th=.44); L(skull(-20, 60), F(244, 140, .120), .042, lift=.034, curl=(-.02, .01, .02)); L(skull(28, 62), F(428, 128, .060), .044, lift=.034, curl=(.014, .02, .01))
L(skull(0, 76), F(300, 98, .168), .046, lift=.030, curl=(-.02, .02, .0), th=.45); L(skull(22, 72), F(392, 100, .135), .042, lift=.028, curl=(.016, .016, .0)); L(skull(-58, 50), (-.205, 1.572, .045), .042, lift=.03, curl=(-.008, .01, .01)); L(skull(62, 48), (.196, 1.560, .030), .042, lift=.03, curl=(.01, .01, .01)); L(skull(-50, 32), (-.157, 1.478, .088), .030, lift=.018, th=.34); L(skull(50, 32), (.155, 1.474, .086), .030, lift=.018, th=.34); L(skull(-64, 26), (-.160, 1.440, .060), .026, lift=.012, th=.34); L(skull(64, 26), (.158, 1.436, .058), .026, lift=.012, th=.34)
# sides and back in overlapping rows, each tip standing off a little
def row(el, el2, n, a0, a1, w, out, off, jit=7, th=.40, lift=.034):
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n + random.uniform(-jit, jit) * .5; da = random.uniform(-10, 10) + (8 if a < 180 else -8) * off; L(skull(a, el + random.uniform(-4, 4), .97), skull(a + da, el2 + random.uniform(-6, 6), out + random.uniform(-.03, .05)), w * random.uniform(.9, 1.15), lift=lift * random.uniform(.8, 1.2), th=th)
row(-14, -66, 6, 132, 228, .034, .86, 0, lift=.010, th=.34); row(2, -50, 9, 92, 268, .037, .97, 0, lift=.018, th=.36); row(24, -24, 9, 76, 284, .042, 1.16, .3, lift=.028); row(42, 2, 8, 80, 280, .047, 1.25, .5); row(60, 24, 7, 72, 288, .050, 1.29, .5); row(76, 44, 6, 90, 270, .048, 1.26, .4); L(skull(178, 70), skull(181, 2, 1.20), .058, lift=.05, th=.36)
def cap():
    n, m = 48, 22; R = []
    for j in range(m):
        row_ = []
        for i in range(n):
            az = i / n * 360; fr = .5 + .5 * math.cos(math.radians(az)); low = -46 + 92 * fr ** 1.15 - (10 if 50 < az < 80 or 280 < az < 310 else 0); el = low + (89.5 - low) * (j / (m - 1)); row_.append(skull(az, el, .985 if j else .90))
        R.append(row_)
    o = outward(obj("cap", *skin_rings(R), C)); attr(o, "lock_s", np.full(len(o.data.vertices), .2)); attr(o, "lock_a", np.zeros(len(o.data.vertices))); attr(o, "lock_id", np.full(len(o.data.vertices), .3)); return o
hair = join([cap(), *locks], "hair")

# ---- headphones ------------------------------------------------------------------------------------------------------------
def phones():
    parts = {}; ZP, YP = -.022, 1.452
    def cup(m):
        ax = np.array((m, -.10, .0)); ax = ax / np.linalg.norm(ax); c = np.array((.158 * m, YP, ZP)); mk = lambda nm, prof, n=40: lathe(nm, c, [(r * 1.13 if r > .002 else r, h * 1.15) for r, h in prof], C, n, ax)
        cushion = mk("cushion", [(.001, -.016), (.050, -.016), (.062, -.010), (.065, 0), (.062, .010), (.058, .013), (.001, .013)]); shell = mk("shell", [(.001, .010), (.060, .010), (.067, .014), (.0705, .022), (.0705, .036), (.067, .046), (.060, .053), (.055, .0555), (.053, .0555), (.001, .054)], 44)
        ring = mk("ring", [(.0385, .054), (.0525, .054), (.0528, .0585), (.0500, .0612), (.0420, .0612), (.0395, .0590), (.0390, .054)], 44); disc = mk("disc", [(.001, .054), (.0385, .054), (.0385, .0575), (.036, .0598), (.020, .0605), (.001, .0605)], 36)
        arm_ = tube("yoke", [(.186 * m, YP + .060, ZP), (.1865 * m, YP + .090, ZP), (.184 * m, YP + .124, ZP)], .0150, .0062, C, n=12, up=(0, 0, 1), e=3); clip = box("clip", (.1835 * m, YP + .140, ZP), (.022, .050, .050), C, .007, 3, (0, 0, 7 * m)); return {"cushion": cushion, "shell": shell, "ring": ring, "disc": disc, "yoke": arm_, "clip": clip}
    for m in (1, -1):
        for k, o in cup(m).items(): parts.setdefault(k, []).append(o)
    P = [(.1835 * math.cos(a) * (1 + .03 * math.sin(a * 2) ** 2), 1.588 + .124 * math.sin(a), ZP - .010 * math.sin(a)) for a in np.linspace(math.radians(2), math.radians(178), 41)]
    parts["band"] = [tube("band", P, .0240, .0088, C, n=16, up=(0, 0, 1), e=3.2)]; Q = [(x * .955, 1.588 + (y - 1.588) * .935, z) for x, y, z in P[4:-4]]; parts["pad"] = [tube("pad", Q, .0190, .0066, C, n=12, up=(0, 0, 1), e=2.6)]; return parts
PH = phones()

# ---- hands: one skin over a palm, four fingers and a thumb, relaxed ------------------------------------------------------------
def hand():
    d = WR - EL; d = d / np.linalg.norm(d); f = np.array((0, 0, 1.)); side = np.cross(f, d); side /= np.linalg.norm(side)                                  # d: down the arm, f: toward the front (thumb side), side: out of the back of the hand, away from the body
    at = lambda a, b_, c: WR + d * a + f * b_ + side * c; os_ = [tube("w", [at(-.030, 0, 0), at(.0, 0, 0), at(.018, .001, 0), at(.045, .002, .001), at(.072, .001, 0), at(.084, 0, -.002)], [.026, .0265, .030, .037, .036, .028], [.022, .021, .020, .020, .018, .014], C, n=20, up=(0, 0, 1), e=2.5)]
    for z, L_, r, sp in ((.0270, .054, .0118, .10), (.0092, .060, .0123, .03), (-.0090, .056, .0118, -.04), (-.0262, .044, .0105, -.12)):
        P = [at(.066, z, 0)]; a = .10
        for k in range(8): a += .21; P.append(P[-1] + (d * math.cos(a) - side * math.sin(a)) * (L_ / 7) + f * sp * L_ / 9)
        os_.append(tube("fi", P, np.linspace(r, r * .80, 9), np.linspace(r, r * .80, 9), C, n=12))
    P = [at(.014, .020, -.004), at(.034, .043, -.010), at(.055, .055, -.018), at(.074, .058, -.026), at(.084, .057, -.030)]; os_.append(tube("th", P, [.0155, .0150, .0130, .0118, .0095], [.0155, .0150, .0130, .0118, .0095], C, n=12))
    for P_, r in ((None, None),): pass
    o = join(os_, "handL"); remesh(o, .0024, 7); P = coords(o); setcoords(o, WR + (P - WR) * 1.18); quads(o, 1150); return o
hL = hand(); hR = mirror(hL, "handR")

# ---- shoes ------------------------------------------------------------------------------------------------------------------
def shoe():
    """Built pointing forward at the origin, then turned a little outward under the ankle. Ankle at z = 0."""
    Z0, Z1 = -.100, .205; half = lambda z: keys([z], [(-.100, .018, -.004), (-.094, .034, -.004), (-.075, .047, -.004), (-.03, .0515, -.002), (.04, .056, .002), (.10, .068, .003), (.15, .071, .0), (.180, .060, -.004), (.196, .041, -.006), (.205, .016, -.008)])[0]
    def outline(k, n=72):
        zs = [Z0 + (Z1 - Z0) * (.5 - .5 * math.cos(i / (n / 2) * math.pi)) for i in range(n // 2 + 1)]; R_ = [(half(z)[1] + half(z)[0] * k, z) for z in zs]; L_ = [(half(z)[1] - half(z)[0] * k, z) for z in zs[1:-1]][::-1]; c = (0, .05); return [(c[0] + (x - c[0]), c[1] + (z - c[1]) * (1 + (k - 1) * .45)) for x, z in R_ + L_]
    toe = lambda z: .012 * smooth(.12, .205, z) ** 1.5 + .005 * smooth(-.06, -.10, z)
    R = [[(x, y + toe(z) * (1 if y < .03 else .8), z) for x, z in outline(k)] for y, k in ((.0, .90), (.003, .98), (.010, 1.03), (.022, 1.045), (.030, 1.03), (.0325, 1.005), (.0355, 1.005), (.038, 1.03), (.046, 1.035), (.052, 1.01), (.055, .95))]; sole = outward(obj("sole", *skin_rings(R), C))
    zs = np.concatenate([np.linspace(-.092, .19, 34), [.1965, .2005]]); H = keys(zs, [(-.092, .100, .80), (-.085, .150, .90), (-.060, .176, .98), (-.02, .180, 1.0), (.030, .170, 1.0), (.060, .146, 1.0), (.095, .126, 1.0), (.130, .1155, 1.0), (.165, .104, .99), (.19, .082, .93), (.1965, .070, .84), (.2005, .057, .60)]); R = []; n = 32
    for z, (h, k) in zip(zs, H):
        w, c = half(z); w *= k * 1.0; row_ = []; ank = smooth(.075, .0, z); tw = mix(w * .80, .046, ank)
        for i in range(n):
            a = i / n * TAU; cc, ss = sup(a, 2.3); y = .040 + (h - .040) * (.5 + .5 * ss); lean = smooth(.05, .16, y); row_.append((c + cc * mix(w, tw, lean * ank), y, z))
        R.append(row_)
    up = outward(obj("upper", *skin_rings(R), C)); P = coords(up); q = np.hypot(P[:, 0] / .040, (P[:, 2] + .020) / .052); k = (q < 1) & (P[:, 1] > .12); P[k, 1] -= .030 * smooth(1, .75, q[k]); k = (q >= 1) & (q < 1.5) & (P[:, 1] > .15); P[k, 1] += .004 * np.sin((q[k] - 1) / .5 * math.pi); setcoords(up, P)
    dg_ = bpy.context.evaluated_depsgraph_get(); T_ = BVHTree.FromObject(up, dg_)
    def over(x, z, lift):
        h = T_.ray_cast(Vector(B((x, .4, z))), Vector((0, 0, -1)));
        if h[0] is None: return None
        return np.array((h[0].x, h[0].z, -h[0].y)) + np.array((h[1].x, h[1].z, -h[1].y)) * lift
    def side_(ang, z, lift):                                                                                                     # around the instep: shoot inward at an angle
        c = np.array((half(z)[1], .070, z)); d = np.array((math.sin(ang), math.cos(ang), 0)); h = T_.ray_cast(Vector(B(c + d * .3)), Vector(B(-d))); q = h[0]; nn = h[1]; return np.array((q.x, q.z, -q.y)) + np.array((nn.x, nn.z, -nn.y)) * lift
    def belt(name, zc, wid, a0, a1, lift, skew=0, m=26):
        g = []; 
        for i in range(m):
            a = a0 + (a1 - a0) * i / (m - 1); z = zc + skew * a; g.append([side_(a, z + wid * v, l) for v, l in ((-.5, -.002), (-.5, lift * .75), (-.42, lift), (0, lift * 1.08), (.42, lift), (.5, lift * .75), (.5, -.002))])
        return outward(obj(name, *skin_rings(g), C))
    strap = belt("strap", .043, .040, -1.25, 1.30, .0075, .006); tab = belt("tab", .043, .030, .30, 1.02, .0115, .006, 14); low = belt("low", .084, .022, -.85, .85, .0055, 0, 18)
    tongue = outward(obj("tongue", *skin_rings([[(x * w, y + .002 * math.cos(x * 3), z + t_ * s__) for x, s__ in [(math.cos(i / 20 * TAU), math.sin(i / 20 * TAU))]] * 1 if False else [(math.cos(i / 20 * TAU) * w, y + math.sin(i / 20 * TAU) * .5 * t_ , z + math.sin(i / 20 * TAU) * t_) for i in range(20)] for y, z, w, t_ in ((.130, .074, .026, .006), (.155, .052, .031, .008), (.178, .034, .034, .009), (.196, .024, .033, .009), (.204, .021, .027, .006))]), C))
    sock = tube("sock", [(0, .13, -.014), (0, .165, -.012), (0, .215, -.010)], [.040, .040, .038], [.034, .034, .033], C, n=24, up=(0, 0, 1)); return {"sole": sole, "upper": up, "strap": strap, "tab": tab, "low": low, "tongue": tongue, "sock": sock}
SHOE = shoe()
def put_shoe(o):
    P = coords(o); a = math.radians(11); x, z = P[:, 0], P[:, 2]; P[:, 0], P[:, 2] = x * math.cos(a) + z * math.sin(a) + .1235, -x * math.sin(a) + z * math.cos(a) - .004; setcoords(o, P)
for k in SHOE: put_shoe(SHOE[k])
SHOES = {k: [o, mirror(o, k + "R")] for k, o in SHOE.items()}

# ---- drawstrings and the backpack ------------------------------------------------------------------------------------------------
dg = bpy.context.evaluated_depsgraph_get(); CHEST = BVHTree.FromObject(hoodie, dg)
def front(x, y, lift): h = CHEST.ray_cast(Vector(B((x, y, .5))), Vector((0, 1, 0))); return np.array((h[0].x, h[0].z, -h[0].y + lift))
strings, tips, eyelets = [], [], []
for m in (1, -1):
    x0 = .044 * m; P = [front(x0, 1.228, -.004), front(x0, 1.226, .007), *(front(x0 + .001 * m * k, 1.226 - .030 * k, .009 + .0012 * k) for k in range(1, 6))]; P.append(P[-1] + np.array((0, -.016, .001))); q = keys(np.linspace(0, 1, 26), [(i / (len(P) - 1), *p) for i, p in enumerate(P)])
    strings.append(tube("string", q, .0056, .0056, C, n=10)); e_ = q[-1]; tips.append(lathe("tip", e_ + np.array((0, -.026, .0015)), [(.001, 0), (.0062, .001), (.0070, .004), (.0066, .024), (.0060, .030), (.001, .031)], C, 12)); eyelets.append(lathe("eyelet", front(x0, 1.229, .0005), [(.004, 0), (.010, 0), (.0105, .002), (.008, .0036), (.0055, .003), (.0045, 0)], C, 16, (0, .25, 1)))
BK = BVHTree.FromObject(hoodie, dg)
def pack():
    Y, Z = 1.005, -.158; P = {}; P["bag"] = [box("bag", (0, Y, Z), (.212, .285, .105), C, .034, 5, sub=3)]; P["panel"] = [box("panel", (0, Y + .066, Z - .0505), (.172, .088, .016), C, .007, 3)]; P["screen"] = [box("screen", (0, Y + .066, Z - .0585), (.112, .023, .006), C, .0028, 2)]; P["pocket"] = [box("bpocket", (0, Y - .062, Z - .054), (.160, .108, .038), C, .014, 4, sub=2)]; P["flap"] = [box("bflap", (0, Y - .018, Z - .0605), (.168, .034, .034), C, .010, 3)]
    P["belt"], P["buckle"], P["web"] = [], [], []
    for m in (1, -1):
        P["belt"].append(box("belt", (.046 * m, Y - .050, Z - .0765), (.017, .082, .006), C, .002, 2)); P["buckle"].append(box("buckle", (.046 * m, Y - .052, Z - .0805), (.026, .022, .009), C, .003, 2)); P["buckle"].append(box("buckle2", (.046 * m, Y - .083, Z - .0795), (.021, .012, .007), C, .0025, 2))
        pts = [(.062 * m, Y + .120, Z + .030), (.088 * m, 1.165, -.120), (.114 * m, 1.208, -.070), (.126 * m, 1.222, -.004), (.122 * m, 1.196, .052), (.121 * m, 1.150, .082), (.130 * m, 1.105, .082), (.142 * m, 1.060, .060), (.150 * m, 1.025, .015), (.146 * m, 1.000, -.045), (.128 * m, .975, -.090), (.098 * m, .955, Z + .030)]; q = keys(np.linspace(0, 1, 60), [(i / (len(pts) - 1), *p) for i, p in enumerate(pts)]); q2 = []
        for p in q:                                                                                                          # lie on the hoodie, not in it
            r = BK.find_nearest(Vector(B(p))); c_, nn = np.array((r[0].x, r[0].z, -r[0].y)), np.array((r[1].x, r[1].z, -r[1].y)); q2.append(c_ + nn * .010 if (p - c_).dot(nn) < .03 and p[2] > -.11 else p)
        q2 = np.array(q2)
        for _ in range(8):
            q2[1:-1] = (q2[:-2] + 2 * q2[1:-1] + q2[2:]) / 4
            for i, p in enumerate(q2):
                r = BK.find_nearest(Vector(B(p))); c_, nn = np.array((r[0].x, r[0].z, -r[0].y)), np.array((r[1].x, r[1].z, -r[1].y)); d_ = (p - c_).dot(nn)
                if p[2] > -.11 and d_ < .008: q2[i] = p + nn * (.008 - d_)
        up = []; R = []
        T, _, _ = frames(q2)
        NN = np.array([(lambda r: (r[1].x, r[1].z, -r[1].y))(BK.find_nearest(Vector(B(p)))) for p in q2])
        for _ in range(16): NN[1:-1] = (NN[:-2] + 2 * NN[1:-1] + NN[2:]) / 4
        for p, t_, nn in zip(q2, T, NN):
            nn = nn - t_ * nn.dot(t_); nn /= np.linalg.norm(nn); v = np.cross(t_, nn); R.append([p + v * .0165 * sup(i / 12 * TAU, 4)[0] + nn * .0052 * sup(i / 12 * TAU, 4)[1] for i in range(12)])
        P["web"].append(outward(obj("web", *skin_rings(R), C)))
    P["handle"] = [tube("handle", [(.026 * math.cos(a), Y + .139 + .022 * math.sin(a), Z + .01) for a in np.linspace(0, math.pi, 13)], .0052, .0085, C, n=10, e=3)]; return P
BP = pack()
quads(hoodie, 6400); quads(trousers, 4400); 
IDS = ["hoodie", "trousers", "pocket", "tee", "head", "neck", "ear", "hand", "hair", "brow", "lash", "white", "iris", "pupil", "glint", "cushion", "shell", "ring", "disc", "yoke", "clip", "band", "pad", "sole", "upper", "strap", "tab", "low", "tongue", "sock", "string", "tip", "eyelet", "bag", "panel", "screen", "bpocket", "bflap", "belt", "buckle", "web", "handle"]
for o in C.objects:
    k = max((w for w in IDS if o.name.startswith(w)), key=len); attr(o, "part", np.full(len(o.data.vertices), IDS.index(k)))
    for a in ("lock_s", "lock_a", "lock_id"):
        if a not in o.data.attributes: attr(o, a, np.zeros(len(o.data.vertices)))
print("PARTS", {o.name: tris(o) for o in C.objects if tris(o) > 600}, "TOTAL", sum(tris(o) for o in C.objects), flush=True)
