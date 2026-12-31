"""The hero controller of the entry screen. Run in Blender with ROOT defined, after 05_entry_objects.py.
The body is one smooth signed-distance surface; every plate, seam and button is fitted to it, so nothing floats or sinks.
Moving parts (sticks, face buttons, d-pad, triggers, lights) stay separate objects so the site can animate them.
Axes while modelling: x right, y up on screen, z toward the viewer. Matte charcoal, offset sticks, round d-pad dish, glossy blank buttons: a plain gamepad without any brand marks."""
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
M = {k: mat(k, *v) for k, v in dict(shell=("#303136", .50), grip=("#26272b", .62), gloss=("#141518", .20), bumper=("#1b1c20", .30), rubber=("#1a1b1e", .66), well=("#0e0f11", .8), seam=("#08090a", .9)).items()}
NAMES = list(M)

# ---- the body as a distance field ----------------------------------------------------------------------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def rbox(p, c, s, r): q = np.abs(p - c) - (np.array(s) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cone(p, a, b, ra, rb, flat):  # rounded cone, squashed front to back
    k = np.array([1, 1, 1 / flat]); p, a, b = p * k, np.array(a) * k, np.array(b) * k; ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return (np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * flat
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def F(p):
    q = p.copy(); q[..., 0] = np.sqrt(q[..., 0] ** 2 + .012); x, y = q[..., 0].copy(), p[..., 1]
    q[..., 2] = q[..., 2] + .065 * x ** 2                                                        # the wings sweep back
    d = rbox(q, np.array([0, .14, 0]), (1.0, .55, .29), .24)
    d = smin(d, cone(q, (.94, .20, .0), (1.0, .10, .0), .57, .57, .54), .22)                      # shoulders
    d = smin(d, cone(q, (1.03, -.10, -.01), (1.37, -1.00, -.17), .50, .285, .74), .24)             # long tapered grips
    d = smin(d, cone(q, (.46, -.17, .0), (.50, -.17, .0), .36, .36, .64), .14)                     # swell under the d-pad and right stick
    dip = sm(-.034, .034, .40 + (.70 - y) * .62 - x) * sm(.26, .58, y) * sm(-.02, .10, p[..., 2])   # the bridge lies lower than the shoulders, with a soft crease between them
    return d + .055 * dip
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
    o = link("body", V, faces, ["shell", "grip", "seam"]); m = o.modifiers.new("d", "DECIMATE"); m.ratio = .52; m.use_symmetry = True      # thin out first, so the seams stay crisp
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
    kz = lambda x, y: -.10 - .065 * x * x + .05 * max(-.25 - y, 0) - .03 * max(y, 0)                  # front shell and back shell: the seam comes forward along the grips
    dark += seam(lambda c: Vector((c.x, c.z - kz(c.x, c.y), c.y)), lambda c: Vector((c.x, c.z, c.y + kz(c.x, c.z))), w=.009, deep=.018)
    bm.faces.index_update(); D = {f.index for f in dark if f.is_valid}
    for f in bm.faces:
        c = f.calc_center_median(); f.smooth = True
        f.material_index = 2 if f.index in D else 1 if c.z < kz(c.x, c.y) else 0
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
def socket(x, y, prof, mats, idx, hole, n=64):
    """A round recess that follows the shell: the shell is cut, then lined from `prof` = [(radius, height over the surface)]."""
    c = march(np.array([[x, y, 1.5]]), np.array([0, 0, -1.])); g = nrm(grad(c))[0]; r = nrm(np.cross([0, 1., 0], g)); u = np.cross(g, r); a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=hole, depth=.5, location=tuple(c[0])); k = bpy.context.object; k.rotation_euler = Vector((0, 0, 1)).rotation_difference(Vector(g)).to_euler()
    m = body_ob.modifiers.new("hole", "BOOLEAN"); m.object = k; m.operation = "DIFFERENCE"; m.solver = "EXACT"; bpy.context.view_layer.objects.active = body_ob; bpy.ops.object.modifier_apply(modifier="hole"); bpy.data.objects.remove(k, do_unlink=True)
    b = bmesh.new(); b.from_mesh(body_ob.data); C, G = Vector(c[0]), Vector(g)                        # the walls and floor of the cut are hidden by the lining
    def inside(f): w = f.calc_center_median() - C; h = w.dot(G); return (w - G * h).length < hole + .002 and -.262 < h < -.03
    bmesh.ops.delete(b, geom=[f for f in b.faces if inside(f) and all((lambda w: (w - G * w.dot(G)).length < hole + .003)(v.co - C) for v in f.verts)], context="FACES"); b.to_mesh(body_ob.data); b.free()
    V = [c[0] + g * prof[0][1]]; F_ = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]; ix = [idx[0]] * n
    for rad, h in prof[1:]:
        q = c[0] + rad * (np.cos(a)[:, None] * r + np.sin(a)[:, None] * u); P = march(q + g * .6, -g); V += list(P + g * h)
    for j in range(len(prof) - 2): p0, p1 = 1 + j * n, 1 + (j + 1) * n; F_ += [(p0 + i, p1 + i, p1 + (i + 1) % n, p0 + (i + 1) % n) for i in range(n)]; ix += [idx[j + 1]] * n
    return link("socket", V, F_, mats, idx=ix)
ST = [(-.93, .36), (.50, -.17)]; DP = (-.50, -.17); FB = (.93, .36)
# stick wells: a raised collar moulded out of the shell, then a dark bowl
for x, y in ST: fixed.append(socket(x, y, [(0, -.12), (.17, -.12), (.225, -.10), (.246, -.05), (.252, .022), (.262, .036), (.280, .040), (.300, .034), (.330, .012), (.352, -.004)], ["well", "shell"], [0, 0, 0, 0, 1, 1, 1, 1, 1], .30))
fixed.append(socket(*DP, [(0, -.050), (.12, -.047), (.22, -.034), (.268, -.018), (.282, -.006), (.290, .001), (.297, .002), (.304, -.003)], ["shell"], [0] * 7, .290))
def cross(a, w, h, m):
    pts = [(w, w), (w, a), (-w, a), (-w, w), (-a, w), (-a, -w), (-w, -w), (-w, -a), (w, -a), (w, -w), (a, -w), (a, w)]; bm = bmesh.new(); vs = [bm.verts.new((x, y, 0)) for x, y in pts]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f]); top = [v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)]
    for v in top: v.co.z = h
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if min(v.co.z for v in e.verts) > h * .9 or abs(e.verts[0].co.z - e.verts[1].co.z) > h * .5], offset=.020, segments=4, profile=.6, affect="EDGES")
    bmesh.ops.inset_region(bm, faces=[f for f in bm.faces if f.normal.z > .99 and f.calc_area() > .02], thickness=.012)
    me = bpy.data.meshes.new("cross"); bm.to_mesh(me); bm.free(); me.materials.append(M[m]); o = bpy.data.objects.new("cross", me); col.objects.link(o)
    for v in me.vertices:                                                                            # the arms rise toward their ends
        if v.co.z > h * .5: v.co.z += .030 * min(math.hypot(v.co.x, v.co.y) / a, 1) ** 1.3 - .010
    return auto(o, 35)
moving.append(("dpad", [seat(join("dpad", [cross(.238, .084, .125, "gloss")]), *DP, -.092)]))
dome = [(0, .100), (.030, .0985), (.060, .094), (.084, .086), (.100, .074), (.108, .058), (.110, .040), (.110, -.03)]
for i in range(4):
    a = i * math.pi / 2; x, y = FB[0] + math.sin(a) * .232, FB[1] + math.cos(a) * .232
    fixed.append(seat(lathe("collar", [(0, .004), (.112, .004), (.117, .008), (.122, .006), (.126, -.012)], ["seam", "shell"], 48, [0, 0, 1, 1]), x, y, .002)); moving.append((f"btn{i}", [seat(lathe("b", dome, ["gloss"], 48), x, y, -.004)]))
for i, (x, y) in enumerate(ST):
    cap = lathe("cap", [(0, .200), (.050, .201), (.095, .206), (.128, .216), (.146, .227), (.158, .233), (.172, .233), (.183, .226), (.189, .212), (.189, .198), (.183, .186), (.176, .176), (.178, .164), (.174, .152), (.150, .140), (.100, .122), (.088, .08), (.110, .01), (.160, -.05), (.19, -.10)], ["rubber", "well"], 64, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1])
    moving.append(("stickL" if i == 0 else "stickR", [seat(cap, x, y, -.030)]))
# menu keys and the pill between them
for s in (-1, 1): fixed += [seat(lathe("ring", [(0, .003), (.064, .003), (.069, .006), (.074, -.006)], ["seam", "shell"], 36, [0, 0, 1]), s * .235, .30, .002), seat(lathe("key", [(0, .040), (.03, .0385), (.048, .034), (.058, .024), (.060, .012), (.060, -.02)], ["gloss"], 36), s * .235, .30, 0)]
fixed += [plate("pill-gap", (0, .085), ("s", .092, .047, 2.6), "seam", up=.004, bevel=.004, n=44, rings=3), plate("pill", (0, .085), ("s", .083, .038, 2.6), "gloss", up=.030, bevel=.018, n=44, rings=4)]
# shoulders: bumpers wrap the top edge either side of the bridge, triggers curl out behind them
def trigger(s):
    path = np.array([(.40, -.06, .10, .24), (.58, -.17, .115, .265), (.70, -.31, .115, .275), (.735, -.45, .10, .27), (.70, -.57, .080, .255), (.62, -.66, .055, .235), (.55, -.70, .030, .21)]); n, k = 48, 30
    t = np.linspace(0, len(path) - 1, k); i = np.minimum(t.astype(int), len(path) - 2); f = (t - i)[:, None]; ext = np.vstack([2 * path[0] - path[1], path, 2 * path[-1] - path[-2]]); a, b, c, d = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
    P = .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3); T = np.gradient(P[:, :2], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); o2 = outline(("s", 1, 1, 3.0), n); V = []
    for (y, z, th, w), (ty, tz) in zip(P, T): V += [(s * .93 + ox * w - s * .10 * (z + .3), y - tz * -oy * th, z + ty * -oy * th) for ox, oy in o2]
    m = len(V); V.append((s * .93 - s * .10 * (P[-1][1] + .3), P[-1][0] + T[-1][0] * .02, P[-1][1] + T[-1][1] * .02)); return link("trigger", V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)] + [((k - 1) * n + i, (k - 1) * n + (i + 1) % n, m) for i in range(n)], "bumper")
for s in (-1, 1):
    v = (s * .16, .93, .30)
    fixed += [plate("bumper-gap", (s * .82, .66, .0), ("s", .452, .150, 5.0), "seam", up=.010, bevel=.006, n=80, rings=6, view=v, rot=-s * .10), plate("bumper", (s * .82, .66, .0), ("s", .440, .138, 5.0), "bumper", up=.034, bevel=.026, n=80, rings=8, view=v, rot=-s * .10)]
    moving.append(("trigL" if s < 0 else "trigR", [trigger(s)]))

shell = auto(join("controller", fixed), 38); parts = [shell]
for n, os_ in moving:
    o = auto(join(n, os_), 38)
    if n.startswith("trig"): bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    parts.append(o)
bm = bmesh.new()
for o in parts: bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if o is not shell else None; (bm.to_mesh(o.data) if o is not shell else None); bm.clear()
bm.free()
CONTROLLER = [o.name for o in parts]; TRIS = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts}

if "planet" in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects["planet"], do_unlink=True)
for o in sc.objects:
    if o.type == "MESH": o.hide_render = False
keep = [o for o in sc.objects if o.type == "MESH"]; stash = {o.name: o.location.copy() for o in keep}
for o in keep:
    if o.name not in CONTROLLER: o.location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in keep]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "entry.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_yup=False, export_animations=False, export_texcoords=False, export_materials="EXPORT")
for o in keep: o.location = stash[o.name]
EXPORTED = sorted(o.name for o in keep)
