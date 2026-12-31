"""The hero controller of the entry screen. Run in Blender with ROOT defined, after 05_entry_objects.py.
The body is one smooth signed-distance surface; every plate, seam and button is fitted to it, so nothing floats or sinks.
Moving parts (sticks, face buttons, d-pad, triggers, lights) stay separate objects so the site can animate them.
Axes while modelling: x right, y up on screen, z toward the viewer. An original design: proportions follow common gamepad ergonomics only."""
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector

sc = bpy.data.scenes["ENTRY_Objects"]; bpy.context.window.scene = sc
OUT = os.path.join(ROOT, "blender-projects", "_export"); os.makedirs(OUT, exist_ok=True)
col = bpy.data.collections.get("Controller") or bpy.data.collections.new("Controller")
if col.name not in sc.collection.children: sc.collection.children.link(col)
for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
for n in ("controller", "gear", "dpad", "planet", "shard"):
    if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)

lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def mat(name, c, rough=.35, metal=0, glow=0):
    m = bpy.data.materials.get("C_" + name) or bpy.data.materials.new("C_" + name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(c), 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Emission Color"].default_value = (*lin(c), 1); b.inputs["Emission Strength"].default_value = glow; return m
M = {k: mat(k, *v) for k, v in dict(shell=("#14717a", .34), plate=("#0f2a44", .42), grip=("#ff8a45", .5), cream=("#fff1dc", .32), brass=("#e8a94a", .22, 1), rubber=("#101c30", .72), seam=("#07182a", .8),
    amber=("#ffb33c", .22, 0, .18), coral=("#ff5f4d", .22, 0, .18), cyan=("#35d6e6", .22, 0, .18), magenta=("#f05fb8", .22, 0, .18), led=("#7ff6ff", .4, 0, 3.2), lamp=("#ffd591", .4, 0, 1.8)).items()}
NAMES = list(M)

# ---- the body as a distance field ----------------------------------------------------------------------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def rbox(p, c, s, r): q = np.abs(p - c) - (np.array(s) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cone(p, a, b, ra, rb, flat):  # rounded cone, squashed front to back
    k = np.array([1, 1, 1 / flat]); p, a, b = p * k, np.array(a) * k, np.array(b) * k; ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return (np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * flat
def F(p):
    q = p.copy(); q[..., 0] = np.sqrt(q[..., 0] ** 2 + .012)
    q[..., 2] = q[..., 2] + .10 * q[..., 0] ** 2 * .55                                            # the wings sweep back
    d = rbox(q, np.array([0, .16, 0]), (1.02, .50, .27), .25)
    d = smin(d, cone(q, (.98, .17, .0), (1.0, .10, .0), .56, .56, .52), .22)                      # shoulders
    d = smin(d, cone(q, (1.10, -.12, -.02), (1.40, -.98, -.22), .43, .285, .74), .20)              # grips
    d = smin(d, cone(q, (.44, -.27, -.02), (.46, -.27, -.02), .33, .33, .62), .14)                 # swell under the sticks
    return d
def grad(p, e=1e-3): return np.stack([(F(p + v) - F(p - v)) / (2 * e) for v in np.eye(3) * e], -1)
def snap(p, off=0., it=7):
    p = np.asarray(p, float).copy()
    for _ in range(it): g = grad(p); p -= ((F(p) - off) / np.maximum((g * g).sum(-1), .15))[..., None] * g
    return p
def march(o, d, n=90):
    o = np.asarray(o, float).copy(); d = np.asarray(d, float)
    s = o.copy()
    for _ in range(n): o = o + d * np.minimum(F(o) * .7, .3)[..., None]
    miss = np.abs(F(o)) > .004
    if miss.any(): q = s[miss] - ((s[miss] @ d) + .0)[:, None] * d; o[miss] = snap(q, it=14)          # past the edge: wrap round it
    return o
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def link(name, verts, faces, m, smooth=True, idx=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    for k in (m if isinstance(m, (list, tuple)) else [m]): me.materials.append(M[k])
    if idx is not None: me.polygons.foreach_set("material_index", idx)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons)); me.update(); o = bpy.data.objects.new(name, me); col.objects.link(o); return o

def body():
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = "body"; me = o.data
    N = 84; xs, ys, zs = np.linspace(-1.95, 1.95, N * 2), np.linspace(-1.5, .95, int(N * 1.3)), np.linspace(-.75, .55, int(N * .7))
    g = np.stack(np.meshgrid(xs, ys, zs, indexing="ij"), -1); d = F(g.reshape(-1, 3)).reshape(g.shape[:3])
    # surface nets: one vertex per crossing cell, then pull every vertex exactly onto the surface
    s = d < 0; nx, ny, nz = s.shape; cell = np.zeros((nx - 1, ny - 1, nz - 1), int)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): cell += s[i:nx - 1 + i, j:ny - 1 + j, k:nz - 1 + k]
    act = (cell > 0) & (cell < 8); ids = -np.ones(act.shape, int); ids[act] = np.arange(act.sum()); I = np.argwhere(act); step = np.array([xs[1] - xs[0], ys[1] - ys[0], zs[1] - zs[0]]); V = np.array([xs[0], ys[0], zs[0]]) + (I + .5) * step
    V = snap(V, it=12); faces = []
    for ax in range(3):
        a, b = [(1, 2), (2, 0), (0, 1)][ax]; sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3; sl0[ax] = slice(0, -1); sl1[ax] = slice(1, None); ch = s[tuple(sl0)] != s[tuple(sl1)]
        for e in np.argwhere(ch):
            e = list(e)
            if e[a] == 0 or e[b] == 0 or e[a] >= act.shape[a] or e[b] >= act.shape[b]: continue
            q = []
            for da, db in ((-1, -1), (0, -1), (0, 0), (-1, 0)): c = e.copy(); c[a] += da; c[b] += db; q.append(ids[tuple(c)])
            faces.append(tuple(map(int, q if s[tuple(e)] else q[::-1])))
    bpy.data.objects.remove(o, do_unlink=True)
    for _ in range(3):                                                                              # relax, then snap back: even quads
        acc = np.zeros_like(V); cnt = np.zeros(len(V)); fa = np.array(faces)
        for i in range(4): np.add.at(acc, fa[:, i], V[fa].mean(1)); np.add.at(cnt, fa[:, i], 1)
        V = snap(V * .4 + acc / cnt[:, None] * .6, it=5)
    o = link("body", V, faces, ["shell", "grip", "plate", "seam"]); m = o.modifiers.new("d", "DECIMATE"); m.ratio = .34; m.use_symmetry = True      # thin out first, so the seams stay crisp
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d"); me = o.data; me.vertices.foreach_set("co", snap(np.array([v.co for v in me.vertices]), it=4).ravel()); bm = bmesh.new(); bm.from_mesh(me)
    # seams: three parallel cuts, the middle one pressed in. Curved seams are cut in a bent space and bent back.
    def seam(h, inv, w=.011, deep=.020, keep=lambda c: True):
        for v in bm.verts: v.co = h(v.co)
        lay = [bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, t, 0), plane_no=(0, 1, 0), dist=1e-6)["geom_cut"] for t in (-w, 0, w)]
        mid = [v for v in bm.verts if abs(v.co.y) < 1e-5]; mark = [f for f in bm.faces if abs(f.calc_center_median().y) < w * .98 and all(abs(v.co.y) < w * 1.02 for v in f.verts)]
        for v in bm.verts: v.co = inv(v.co)
        mid = [v for v in mid if keep(v.co)]
        if mid:
            P = np.array([v.co for v in mid]); G = nrm(grad(P))
            for v, g_ in zip(mid, G): v.co -= Vector(g_ * deep)
        return [f for f in mark if keep(f.calc_center_median())]
    dark = []
    k1 = lambda x: .05 - 6.2 * max(1.04 - abs(x), 0) ** 1.5 + .10 * max(abs(x) - 1.04, 0)                 # where the soft grips begin
    dark += seam(lambda c: Vector((c.x, c.y - k1(c.x), c.z)), lambda c: Vector((c.x, c.y + k1(c.x), c.z)), keep=lambda c: abs(c.x) > .62)
    kz = lambda c: -.13 - .055 * c.x ** 2                                                            # front and back halves
    dark += seam(lambda c: Vector((c.x, c.z - kz(c), c.y)), lambda c: Vector((c.x, c.z, c.y - .13 - .055 * c.x ** 2)), deep=.016)
    bm.faces.index_update(); D = {f.index for f in dark if f.is_valid}
    for f in bm.faces:
        c = f.calc_center_median(); f.smooth = True
        f.material_index = 3 if f.index in D else 1 if abs(c.x) > .62 and c.y < k1(c.x) else 2 if c.z < kz(c) else 0
    bm.to_mesh(me); bm.free()
    return o
body_ob = body()

# ---- parts fitted to the body --------------------------------------------------------------------------
def outline(kind, n):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(a), np.sin(a)
    if kind[0] == "o": return np.stack([c * kind[1], s * kind[2]], -1)
    e = 2 / kind[3]; return np.stack([np.sign(c) * abs(c) ** e * kind[1], np.sign(s) * abs(s) ** e * kind[2]], -1)
def plate(name, at, shape, m, up=.02, bevel=.014, rot=0, n=56, rings=7, dish=0., view=(0, 0, 1), flat=False, dome=0., inner=0.):
    """A thin panel that follows the body: outline in the view plane, projected on, lifted by `up`, edges rolled into the body."""
    w = nrm(np.array(view, float)); r = nrm(np.cross([0, 1, 0], w) if abs(w[1]) < .9 else np.array([1., 0, 0])); u = np.cross(w, r); o2 = outline(shape, n); c, s = math.cos(rot), math.sin(rot); o2 = o2 @ np.array([[c, s], [-s, c]])
    big = np.abs(o2).max(); e = 1 - bevel / big; k = 6 if bevel > .03 else 2; prof = [(inner + (e - inner) * (i + (0 if inner else 1)) / (rings - (1 if inner else 0)), up) for i in range(rings)]
    prof += [(e + bevel / big * math.sin(q), up - bevel * (1 - math.cos(q))) for q in ((i + 1) / k * math.pi / 2 for i in range(k))] + [(1, -.03)]
    base = np.array(at, float); P2 = [np.zeros((1, 2))] + [o2 * t for t, _ in prof]; H = [np.array([up])] + [np.full(n, h) for _, h in prof]; T = [np.zeros(1)] + [np.full(n, t) for t, _ in prof]
    P2, H, T = np.concatenate(P2), np.concatenate(H), np.concatenate(T); H = H - dish * (1 - np.minimum(T / .8, 1) ** 2) + dome * np.sqrt(np.maximum(1 - T ** 2, 0))
    start = (base[0] * np.array([1, 0, 0]) + base[1] * np.array([0, 1, 0]) + (base[2] if len(base) > 2 else 0) * np.array([0, 0, 1])) + P2[:, :1] * r + P2[:, 1:] * u + w * 1.5
    S = march(start, -w)
    if flat: g0 = nrm(grad(S[:1]))[0]; c0 = S[0]; S = c0 + (S - c0) - ((S - c0) @ g0)[:, None] * g0; V = S + g0 * H[:, None]
    else: V = S + nrm(grad(S)) * H[:, None]
    f = [] if inner else [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for k in range(len(prof) - 1): a, b = 1 + k * n, 1 + (k + 1) * n; f += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
    o = link(name, V, f, m); return o
def lathe(name, prof, m, n=48, idx=None):
    """Turned part around +z: prof = [(radius, height)]."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); V = [(0, 0, prof[0][1])] + [(r * math.cos(t), r * math.sin(t), h) for r, h in prof[1:] for t in a]
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]; ix = [idx[0] if idx else 0] * n
    for k in range(len(prof) - 2): p, q = 1 + k * n, 1 + (k + 1) * n; f += [(p + i, q + i, q + (i + 1) % n, p + (i + 1) % n) for i in range(n)]; ix += [idx[k + 1] if idx else 0] * n
    return link(name, V, f, m, idx=ix)
def seat(o, x, y, lift=0., view=(0, 0, 1)):
    """Stand an object on the body at (x, y), facing along the surface normal there."""
    p = march(np.array([[x, y, 1.5]]), np.array([0, 0, -1.])); g = nrm(grad(p))[0]; o.location = Vector(p[0] + g * lift); o.rotation_euler = Vector((0, 0, 1)).rotation_difference(Vector(g)).to_euler(); return o
def join(name, parts, origin=None):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts: p.select_set(True); bpy.context.view_layer.objects.active = p
    bpy.context.view_layer.update(); bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = name; return o
def auto(o, deg=42):
    o.data.shade_smooth() if hasattr(o.data, "shade_smooth") else None
    for e in o.data.edges: e.use_edge_sharp = False
    try: o.data.set_sharp_from_angle(angle=math.radians(deg))
    except Exception: pass
    return o

fixed, moving = [body_ob], []
# faceplate: a dark visor that runs from stick to stick and rises into the middle
fixed += [plate("visor", (0, -.10), ("s", .80, .36, 3.4), "plate", up=.010, bevel=.012, n=88, rings=10)]
fixed += [plate("pad-rim", (0, .35), ("s", .47, .235, 4.6), "brass", up=.016, bevel=.012, n=72, rings=2, inner=.9), plate("pad", (0, .35), ("s", .452, .217, 4.6), "plate", up=.026, bevel=.012, n=72, rings=6)]
for s in (-1, 1): moving += [("ledL" if s < 0 else "ledR", [plate("led", (s * .545, .33), ("s", .016, .20, 2.6), "led", up=.017, bevel=.008, n=28, rings=3, rot=s * .10)])]
star = ["....x....", "...xxx...", "xxxxxxxxx", ".xxxxxxx.", "..xxxxx..", ".xxx.xxx.", ".xx...xx."]
def pixel_star(u, m, h):
    V, f = [], []
    for j, r in enumerate(star):
        for i, c in enumerate(r):
            if c == "x":
                x, y, k = (i - 4) * u, (3 - j) * u, len(V); e = u * .47; V += [(x + a * e, y + b * e, z) for z in (0, h) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                f += [(k + 4, k + 5, k + 6, k + 7)] + [(k + a, k + (a + 1) % 4, k + 4 + (a + 1) % 4, k + 4 + a) for a in range(4)]
    return link("star", V, f, m, False)
fixed.append(seat(pixel_star(.026, "lamp", .012), 0, .36, .026))
# d-pad dish and cross, face-button dish, stick wells
LX, BY, RX = -.985, .285, .985
for x in (LX, RX): fixed += [plate("ring", (x, BY), ("o", .372, .372), "brass", up=.016, bevel=.012, n=72, rings=2, inner=.88), plate("dish", (x, BY), ("o", .352, .352), "plate", up=.022, bevel=.01, n=72, rings=6, dish=.020)]
def cross(a, w, h, m):
    pts = [(w, w), (w, a), (-w, a), (-w, w), (-a, w), (-a, -w), (-w, -w), (-w, -a), (w, -a), (w, -w), (a, -w), (a, w)]; bm = bmesh.new(); vs = [bm.verts.new((x, y, 0)) for x, y in pts]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f]); top = [v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)]
    for v in top: v.co.z = h
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if min(v.co.z for v in e.verts) > h * .9 or abs(e.verts[0].co.z - e.verts[1].co.z) > h * .5], offset=.018, segments=3, profile=.6, affect="EDGES")
    me = bpy.data.meshes.new("cross"); bm.to_mesh(me); bm.free(); me.materials.append(M[m]); o = bpy.data.objects.new("cross", me); col.objects.link(o)
    for v in me.vertices:                                                                            # arms rise, the middle is a thumb rest
        d = math.hypot(v.co.x, v.co.y)
        if v.co.z > h * .5: v.co.z += .026 * min(d / a, 1) ** 1.4 - .006
    return auto(o, 35)
def arrow(a, r, z, m="amber"): t = [(0, .034), (-.030, -.018), (.030, -.018)]; c, s = math.cos(a), math.sin(a); return link("arrow", [((x * c - (y + r) * s), (x * s + (y + r) * c), z) for x, y in t], [(0, 1, 2)], m, False)
dp = join("dpad", [cross(.262, .088, .085, "cream")] + [arrow(i * math.pi / 2, .185, .1005) for i in range(4)]); moving.append(("dpad", [seat(dp, LX, BY, .012)]))
def button(m): return lathe("b", [(0, .108), (.045, .107), (.075, .102), (.094, .090), (.101, .072), (.101, .0), (.119, .0), (.119, .012), (.112, .016)][:6] + [(.101, -.01)], [m])
for i, m in enumerate(("amber", "coral", "cyan", "magenta")):
    a = i * math.pi / 2; x, y = RX + math.sin(a) * .208, BY + math.cos(a) * .208
    fixed.append(seat(lathe("collar", [(0, .008), (.108, .008), (.120, .014), (.126, .006), (.126, -.01)], ["rubber"], 40), x, y, .008)); moving.append((f"btn{i}", [seat(button(m), x, y, -.004)]))
for s in (-1, 1):
    x, y = s * .455, -.245
    fixed += [plate("well-ring", (x, y), ("o", .306, .306), "brass", up=.022, bevel=.012, n=64, rings=2, inner=.86), plate("well", (x, y), ("o", .286, .286), "seam", up=.028, bevel=.008, n=64, rings=6, dish=.03)]
    cap = lathe("cap", [(0, .216), (.06, .216), (.100, .222), (.135, .236), (.158, .243), (.176, .240), (.186, .228), (.188, .205), (.180, .188), (.150, .176), (.092, .150), (.080, .08), (.12, .02), (.19, -.012)], ["rubber", "cream" if s < 0 else "grip", "plate"], 60, [0, 0, 0, 1, 1, 1, 0, 0, 0, 2, 2, 2, 2])
    grip = [];
    for i in range(30):                                                                               # knurled rim
        t = i / 30 * 2 * math.pi; c, q = math.cos(t), math.sin(t); r0, r1, w = .184, .196, .009; V = [(r * c - k * q, r * q + k * c, z) for z in (.196, .226) for r, k in ((r0, -w), (r1, -w * .7), (r1, w * .7), (r0, w))]; grip.append(link("k", V, [(4, 5, 6, 7), (1, 2, 6, 5), (0, 1, 5, 4), (2, 3, 7, 6), (3, 2, 1, 0)], "rubber", False))
    moving.append(("stickL" if s < 0 else "stickR", [seat(join("stick", [cap] + grip), x, y, -.004)]))
# small keys, speaker and player lights
for s in (-1, 1): fixed += [plate("key", (s * .635, .475), ("s", .030, .058, 2.8), "cream", up=.030, bevel=.012, n=28, rings=4, rot=-s * .28)]
fixed += [plate("home", (0, .035), ("o", .062, .062), "cream", up=.034, bevel=.012, n=36, rings=4), plate("home2", (0, .035), ("o", .036, .036), "lamp", up=.038, bevel=.004, n=28, rings=3)]
for j in range(2):
    for i in range(6 - j): fixed.append(plate("hole", ((i - (5 - j) / 2) * .044, -.115 - j * .038), ("o", .0105, .0105), "seam", up=.0125, bevel=.001, n=8, rings=1))
moving.append(("players", [plate("p", ((i - 1.5) * .060, -.215), ("s", .019, .0075, 3), "led", up=.015, bevel=.003, n=16, rings=2) for i in range(4)]))
# shoulders: bumper and trigger follow the top edge
for s in (-1, 1):
    v = (s * .10, .80, .60); fixed.append(plate("bumper", (s * .90, .52, .0), ("s", .40, .105, 3.6), "cream", up=.052, bevel=.045, n=64, rings=6, view=v, rot=-s * .16))
    t = plate("trigger", (s * .97, .56, -.16), ("s", .285, .175, 2.7), "grip", up=.165, bevel=.15, n=56, rings=5, view=(s * .14, .86, -.42), rot=-s * .12); moving.append(("trigL" if s < 0 else "trigR", [t]))
# screws in the grips, facing out
for s in (-1, 1): fixed.append(seat(lathe("screw", [(0, .006), (.018, .006), (.026, .012), (.032, .006), (.032, -.01)], ["brass"], 20), s * 1.415, -.86, .002))

shell = auto(join("controller", fixed), 38); parts = [shell]
for n, os_ in moving:
    o = auto(join(n, os_), 38)
    if n.startswith(("led", "play", "trig")): bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    parts.append(o)
bm = bmesh.new()
for o in parts: bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if o is not shell else None; (bm.to_mesh(o.data) if o is not shell else None); bm.clear()
bm.free()
CONTROLLER = [o.name for o in parts]; TRIS = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts}

# ---- two more things for the sky: a ringed planet and a splinter of the portal ---------------------------
def planet():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=.46); o = bpy.context.object; [c.objects.unlink(o) for c in list(o.users_collection)]; col.objects.link(o); me = o.data
    for m in ("shell", "cream", "amber", "plate"): me.materials.append(M[m])
    from mathutils import noise
    for v in me.vertices: n = v.co.normalized(); v.co = n * (.46 + .035 * max(0, noise.noise(n * 2.3 + Vector((3, 1, 7)))) ** .6)
    for f in me.polygons: n = f.center.normalized(); k = noise.noise(n * 2.3 + Vector((3, 1, 7))); f.material_index = 2 if k > .16 else 1 if abs(n.y) > .88 else 0; f.use_smooth = True
    ring = lathe("r", [(.60, 0), (.60, .012), (.66, .016), (.70, .010), (.70, -.010), (.66, -.016), (.60, -.012)], ["brass"], 72); ring2 = lathe("r", [(.75, 0), (.75, .008), (.82, .008), (.82, -.008), (.75, -.008)], ["cream"], 72)
    for r_ in (ring, ring2):
        b = bmesh.new(); b.from_mesh(r_.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[0]], context="VERTS"); b.to_mesh(r_.data); b.free(); r_.rotation_euler = (1.25, .22, 0)
    return auto(join("planet", [o, ring, ring2]), 30)
def shard():
    V, f = [(0, .62, 0), (0, -.50, 0)], []; R = [(.20, .10, 0), (.10, .02, .16), (-.15, .14, .12), (-.21, -.04, -.03), (-.04, .08, -.17), (.14, -.06, -.12)]; V += R
    for i in range(6): a, b = 2 + i, 2 + (i + 1) % 6; f += [(0, b, a), (1, a, b)]
    core = link("s", V, f, ["led"], False); bpy.context.view_layer.objects.active = core
    edge = link("e", V, f, ["amber"], False); w = edge.modifiers.new("w", "WIREFRAME"); w.thickness = .030; w.use_even_offset = True; bpy.context.view_layer.objects.active = edge; bpy.ops.object.modifier_apply(modifier="w"); return join("shard", [core, edge])
extra = [planet(), shard()]
for o in extra: b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
for o in sc.objects:
    if o.type == "MESH": o.hide_render = False
keep = [o for o in sc.objects if o.type == "MESH"]; stash = {o.name: o.location.copy() for o in keep}
for o in keep:
    if o.name not in CONTROLLER: o.location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in keep]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "entry.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_yup=False, export_animations=False, export_texcoords=False, export_materials="EXPORT")
for o in keep: o.location = stash[o.name]
extra[0].location = (0, -2.2, 0); extra[1].location = (1.4, -3.8, 0)
EXPORTED = sorted(o.name for o in keep)
