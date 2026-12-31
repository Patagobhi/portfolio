"""The controller of the entry screen, in a Blender file of its own.
    blender --background --factory-startup --python tools/blender/07_controller.py
writes blender-projects/controller.blend (the model to open and edit), five pictures and _export/controller.glb (for finish-export.mjs).
Built from the three-view sheet: purple shell, cyan textured grips, orange stick rings, horn triggers and paddles, cyan trim.
Sheet pixels -> model units: x = (px - 295.5) / 140.3, y = (379 - py) / 140.3 in the front view; z = (663.6 - px) / 140.3 in the side view.
The maker's emblem on that sheet is a trademark, so the round top button carries a plain S instead.
The body is one smooth signed-distance surface; every plate, seam and button is fitted to it, so nothing floats or sinks.
Moving parts (sticks, face buttons, d-pad, triggers) stay separate objects so the site can animate them.
Axes while modelling: x right, y up on screen, z toward the viewer. The saved file stands it upright."""
import bpy, bmesh, math, os, shutil, tempfile
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.name = "Controller"
OUT = os.path.join(ROOT, "blender-projects", "_export"); os.makedirs(OUT, exist_ok=True)
col = bpy.data.collections.new("Controller parts"); sc.collection.children.link(col)

lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def mat(name, c, rough=.35, metal=0, glow=0):
    m = bpy.data.materials.get("C_" + name) or bpy.data.materials.new("C_" + name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(c), 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Emission Color"].default_value = (*lin(c), 1); b.inputs["Emission Strength"].default_value = glow; return m
M = {k: mat(k, *v) for k, v in dict(shell=("#4a2866", .36), grip=("#6bbfd4", .74), seam=("#24123a", .8), gripseam=("#2b7488", .8), gloss=("#23284a", .16), bumper=("#23284a", .30, .15), rubber=("#23284a", .60), well=("#12142a", .8),
    accent=("#e8741e", .26), cyan=("#36d6e7", .30, 0, .25), light=("#36d6e7", .3, 0, 1.6), key=("#3a2154", .34), etch=("#8465a3", .5), paper=("#cfefff", .4, 0, .3), yellow=("#f4b832", .4), red=("#f0562a", .4)).items()}
NAMES = list(M)

# ---- the body as a distance field ----------------------------------------------------------------------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def rbox(p, c, s, r): q = np.abs(p - c) - (np.array(s) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cone(p, a, b, ra, rb, flat):  # rounded cone, squashed front to back
    k = np.array([1, 1, 1 / flat]); p, a, b = p * k, np.array(a) * k, np.array(b) * k; ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return (np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * flat
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
# each grip is one sweep: centre (x, y, z) and radius at four heights, read off the sheet
_T = np.linspace(0, 1, 4); GRIP = np.stack([np.polyval(np.polyfit(_T, k, 3), np.linspace(0, 1, 22)) for k in ((.93, 1.125, 1.235, 1.262), (.12, -.33, -.68, -.965), (-.02, -.07, -.135, -.165), (.42, .40, .355, .20))], -1)
def grip(p):
    d = np.full(p.shape[:-1], 1e9)
    for x, y, z, r in GRIP: d = np.minimum(d, np.sqrt((p[..., 0] - x) ** 2 + (p[..., 1] - y) ** 2 + ((p[..., 2] - z) / 1.16) ** 2) - r)
    return d
NOTCH = True
def F(p):
    q = p.copy(); q[..., 0] = np.sqrt(q[..., 0] ** 2 + .012); x, y = q[..., 0].copy(), p[..., 1]
    q[..., 2] = q[..., 2] + .060 * x ** 2                                                        # the wings sweep back
    d = rbox(q, np.array([0, .215, 0]), (.93, .765, .30), .22)
    d = smin(d, rbox(q, np.array([0, .42, -.20]), (.74, .44, .24), .20), .16)                      # the battery housing
    d = smin(d, cone(q, (.87, .47, .0), (.985, .14, .0), .385, .398, .84), .16)                      # shoulders
    d = smin(d, cone(q, (.80, .60, .0), (.915, .42, .0), .375, .385, .86), .10)
    d = smin(d, grip(q), .12)
    d = smin(d, cone(q, (.42, -.14, .0), (.46, -.14, .0), .37, .37, .72), .14)                     # swell under the d-pad and right stick
    d = smin(d, rbox(q, np.array([.90, .475, -.33]), (.30, .20, .27), .175), .16)             # the shelf each trigger sits on
    dip = sm(-.09, .09, .48 + (.80 - y) * .5 - x) * sm(.62, .90, y) * sm(-.25, -.05, p[..., 2])                                # the bridge lies lower than the shoulders
    top = p[..., 1] * .50 + p[..., 2] * .866 - .608 - np.maximum(x - (.60 - (y - .755) * .9), 0) * .55                                               # the flat facet above the round button
    d = np.where(p[..., 2] > 0, -smin(-d, -top, .010), d)
    if NOTCH: d = -smin(-d, rbox(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1), np.array([1.09, .97, -.64]), (.42, .345, .46), .05), .035)   # the open notch each trigger moves in
    return d + .035 * dip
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

def poly(pts):
    Y, X = zip(*pts); return lambda y: float(np.interp(y, Y, X))
# outlines read off the sheet: (y, x) of the grip in front, at the back, and of the moulding line down its spine; (x, y) of the arch at the back
FRONT = [(-1.6, .95), (-.60, .72), (-.52, .672), (-.44, .665), (-.38, .69), (-.007, 1.066), (.19, 1.255), (.25, 1.298), (.33, 1.308), (.42, 1.290), (.563, 1.244), (.80, 1.17), (1.2, 1.05)]
INNER = [(-1.6, .9), (-.60, .66), (-.50, .635), (-.40, .650), (-.04, .735), (.15, .775), (1.2, .80)]; TOP = [(.5, .10), (.77, .16), (.85, .245), (.96, .295), (1.10, .305), (1.25, .27), (1.36, .20), (1.46, .09), (1.7, -.1)]; SPINE = [(-1.3, 1.29), (-1.17, 1.27), (-.6, 1.165), (.0, 1.04), (.30, .98), (.9, .965)]; CROWN = .80
def body():
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = "body"; me = o.data
    N = 88; xs, ys, zs = np.linspace(-1.95, 1.95, N * 2), np.linspace(-1.5, 1.15, int(N * 1.36)), np.linspace(-.98, .55, int(N * .77))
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
    o = link("body", V, faces, ["shell", "grip", "seam", "gripseam"]); m = o.modifiers.new("d", "DECIMATE"); m.ratio = .44; m.use_symmetry = True      # thin out first, so the seams stay crisp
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
    dark, thin = [], []
    kz = lambda x, y: -.06 - .045 * x * x - .07 * max(.1 - y, 0)                                       # where the front shell meets the back shell
    thin += seam(lambda c: Vector((c.x, c.z - kz(c.x, c.y), c.y)), lambda c: Vector((c.x, c.z, c.y + kz(c.x, c.z))), w=.006, deep=.012)
    brow = lambda y: .60 - (y - .755) * .9                                                              # the crease of the panel above the round button
    thin += seam(lambda c: Vector((c.x, c.y - .755, c.z)), lambda c: Vector((c.x, c.y + .755, c.z)), w=.0035, deep=.007, keep=lambda c: c.z > .05 and abs(c.x) < .60)
    for side in (1, -1): thin += seam(lambda c, s_=side: Vector((c.y, c.x * s_ - brow(c.y), c.z)), lambda c, s_=side: Vector(((c.y + brow(c.x)) * s_, c.x, c.z)), w=.0035, deep=.007, keep=lambda c, s_=side: c.z > .05 and c.x * s_ > 0 and .755 < c.y < .97)
    # the grips: a strip up the side, a corner under the shoulder, a diagonal to the belly; at the back an arch and a slanted drop
    front, inner, top, spine = poly(FRONT), poly(INNER), poly(TOP), poly(SPINE)
    for side in (1, -1):
        ahead, behind = (lambda c, s_=side: c.z > kz(c.x, c.y) and c.x * s_ > 0), (lambda c, s_=side: c.z <= kz(c.x, c.y) and c.x * s_ > 0)
        for f, w_, keep_, bag in ((front, .0055, lambda c, k=ahead: k(c) and c.y < CROWN, dark), (inner, .008, lambda c, k=behind: k(c) and c.y < top(inner(c.y)), dark), (spine, .0045, lambda c, k=behind: k(c) and c.y < .62, thin)):
            bag += seam(lambda c, s_=side, f=f: Vector((c.y, c.x * s_ - f(c.y), c.z)), lambda c, s_=side, f=f: Vector(((c.y + f(c.x)) * s_, c.x, c.z)), w=w_, deep=.018 if w_ > .006 else .009, keep=keep_)
    dark += seam(lambda c: Vector((c.x, c.y - top(abs(c.x)), c.z)), lambda c: Vector((c.x, c.y + top(abs(c.x)), c.z)), w=.008, deep=.018, keep=lambda c: c.z <= kz(c.x, c.y) and abs(c.x) > inner(c.y))
    dark += seam(lambda c: Vector((c.x, c.y - CROWN, c.z)), lambda c: Vector((c.x, c.y + CROWN, c.z)), w=.008, deep=.018, keep=lambda c: c.z > kz(c.x, c.y) and abs(c.x) > front(c.y) + .01)
    bm.normal_update(); bm.faces.index_update(); D = {f.index for f in dark if f.is_valid}; S_ = {f.index for f in thin if f.is_valid}
    for f in bm.faces:
        c = f.calc_center_median(); f.smooth = True; held = abs(c.x) > front(c.y) and c.y < CROWN if c.z > kz(c.x, c.y) else abs(c.x) > inner(c.y) and c.y < top(abs(c.x))
        f.material_index = 2 if f.index in D else (3 if held else 2) if f.index in S_ else 1 if held else 0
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
ST = [(-.823, .456), (.424, -.036)]; DP = (-.424, -.071); FB = (.823, .44)
# stick wells: a bright turned ring standing in the shell, then a dark bowl
for x, y in ST: fixed.append(socket(x, y, [(0, -.12), (.14, -.12), (.172, -.10), (.186, -.05), (.192, .022), (.199, .034), (.214, .038), (.229, .034), (.236, .024), (.238, .004), (.246, .001), (.252, .006), (.268, .002), (.276, -.004)], ["well", "accent", "seam", "shell"], [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 3, 3, 3], .250))
fixed.append(socket(*DP, [(0, -.050), (.12, -.047), (.22, -.034), (.268, -.018), (.282, -.006), (.290, .001), (.297, .002), (.304, -.003)], ["shell"], [0] * 7, .290))
def prism(name, faces, top, m, floor=-.06, w=.006):
    """Facets with their own heights, closed underneath, top edges broken so they catch the light."""
    bm = bmesh.new(); V = {}
    def v(p, z): return V.setdefault((round(p[0], 5), round(p[1], 5), round(z, 5)), None) or V.__setitem__((round(p[0], 5), round(p[1], 5), round(z, 5)), bm.verts.new((*p, z))) or V[round(p[0], 5), round(p[1], 5), round(z, 5)]
    for f in faces: bm.faces.new([v(p, top(p)) for p in f])
    rim = [e for e in bm.edges if len(e.link_faces) == 1]; lip = [e for e in bm.edges]
    r = bmesh.ops.extrude_edge_only(bm, edges=rim)["geom"]
    for x in r:
        if isinstance(x, bmesh.types.BMVert): x.co.z = floor
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=[e for e in lip if e.is_valid and e.calc_face_angle(0) > .06], offset=w, segments=2, profile=.6, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(M[m]); o = bpy.data.objects.new(name, me); col.objects.link(o); return auto(o, 24)
def dpad():
    a, R = .076, .222; arc = lambda t0, t1, n: [(R * math.cos(t), R * math.sin(t)) for t in np.linspace(t0, t1, n)]; g = math.asin(a / R)
    parts = [lathe("disc", [(0, -.03), (.10, -.03), (.215, -.006), (.232, .008), (.238, .012), (.248, .012), (.254, .004), (.256, -.10)], ["cyan", "gloss"], 72, [0, 0, 0, 0, 1, 1, 1])]
    turn = lambda P, k: [(x * math.cos(k * math.pi / 2) - y * math.sin(k * math.pi / 2), x * math.sin(k * math.pi / 2) + y * math.cos(k * math.pi / 2)) for x, y in P]
    arm = [(a, -a)] + arc(-g, g, 7) + [(a, a)]; ctr = [(a, a), (-a, a), (-a, -a), (a, -a)]
    parts.append(prism("cross", [ctr] + [turn(arm, k) for k in range(4)], lambda p: .030 + .034 * max(0, max(abs(p[0]), abs(p[1])) - a) / (R - a), "bumper", w=.009))
    return parts
moving.append(("dpad", [seat(join("dpad", dpad()), *DP, .012)]))
for k in range(16):
    if k % 4 == 0: continue
    t = k * math.pi / 8; fixed.append(plate("tick", (DP[0] + math.cos(t) * .322, DP[1] + math.sin(t) * .322), ("s", .020, .0035, 4.0), "etch", up=.0022, bevel=.001, n=12, rings=2, rot=t))
FONT_SRC, FONT_TMP = os.path.join(ROOT, "node_modules", "@fontsource", "outfit", "files", "outfit-latin-700-normal.woff2"), os.path.join(tempfile.gettempdir(), "outfit-700.woff2")
shutil.copyfile(("\\\\?\\" if os.name == "nt" else "") + FONT_SRC, FONT_TMP); FONT = bpy.data.fonts.load(FONT_TMP)    # by way of the temp folder: Blender cannot open very long Windows paths
def text(ch, size, m, lift):
    """A letter lying on a curved cap: `lift(r)` is the height of the cap at that radius."""
    cu = bpy.data.curves.new("t", "FONT"); cu.body = ch; cu.font = FONT; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.offset = 0; cu.resolution_u = 3; t = bpy.data.objects.new("t", cu); col.objects.link(t); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t, do_unlink=True); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); long = [e for e in bm.edges if e.calc_length() > size * .16]
    if long: bmesh.ops.subdivide_edges(bm, edges=long, cuts=2); bmesh.ops.triangulate(bm, faces=bm.faces)
    x0, x1, y0, y1 = min(v.co.x for v in bm.verts), max(v.co.x for v in bm.verts), min(v.co.y for v in bm.verts), max(v.co.y for v in bm.verts)
    for v in bm.verts: v.co.x -= (x0 + x1) / 2; v.co.y -= (y0 + y1) / 2; v.co.z = lift(math.hypot(v.co.x, v.co.y)) + .0016
    bm.normal_update()
    for f in bm.faces:
        if f.normal.z < 0: f.normal_flip()
    me.materials.clear(); bm.to_mesh(me); bm.free(); me.materials.append(M[m]); o = bpy.data.objects.new("letter", me); col.objects.link(o); return o
dome = [(0, .100), (.030, .0985), (.060, .094), (.084, .086), (.100, .074), (.108, .058), (.110, .040), (.110, -.03)]; on_dome = lambda r: float(np.interp(r, [q[0] for q in dome[:7]], [q[1] for q in dome[:7]]))
for i in range(4):
    a = i * math.pi / 2; x, y = FB[0] + math.sin(a) * .222, FB[1] + math.cos(a) * .222
    fixed.append(seat(lathe("collar", [(0, .004), (.112, .004), (.117, .008), (.122, .006), (.126, -.012)], ["seam", "shell"], 48, [0, 0, 1, 1]), x, y, .002)); moving.append((f"btn{i}", [seat(join("b", [lathe("b", dome, ["gloss"], 48), text("YBAX"[i], .172, ("yellow", "red", "accent", "cyan")[i], on_dome)]), x, y, -.004)]))
for i, (x, y) in enumerate(ST):
    cap = lathe("cap", [(0, 0.196), (.050, 0.197), (.085, 0.201), (.108, 0.210), (.122, 0.220), (.132, 0.225), (.146, 0.225), (.158, 0.219), (.165, 0.207), (.166, 0.180), (.163, 0.150), (.156, 0.137), (.140, 0.130), (.100, 0.126), (.094, 0.118), (.094, 0.060), (.104, 0.020), (.140, -.03), (.170, -.08)], ["rubber", "accent", "well", "bumper"], 64, [3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2])
    cap = seat(cap, x, y, -.030); cap.rotation_euler = [a * .4 for a in cap.rotation_euler]; moving.append(("stickL" if i == 0 else "stickR", [cap]))
# the small controls: two round keys with their signs, the pill, a pilot light, the profile lights, and the S button
def bar(x, y, w, h, z, m="etch"):
    o = link("bar", [(x - w, y - h, z), (x + w, y - h, z), (x + w, y + h, z), (x - w, y + h, z)], [(0, 1, 2, 3)], m, smooth=False); return o
key = [(0, .030), (.045, .029), (.058, .025), (.065, .016), (.067, .004), (.067, -.02)]
for s in (-1, 1):
    sign = [bar(0, d, .026, .0042, .0312) for d in (-.018, 0, .018)] if s > 0 else [bar(-.008, .010, .017, .0035, .0312), bar(-.022, .000, .0035, .0135, .0312), bar(-.008, -.010, .017, .0035, .0312), bar(.006, .000, .0035, .0135, .0312), bar(.018, -.004, .0035, .017, .0312), bar(.008, -.021, .0135, .0035, .0312)]
    fixed += [seat(lathe("ring", [(0, .003), (.070, .003), (.074, .005), (.079, -.006)], ["seam", "shell"], 40, [0, 0, 1]), s * .239, .449, .002), seat(join("key", [lathe("key", key, ["key"], 40)] + sign), s * .239, .449, 0)]
fixed += [plate("pill-gap", (0, .271), ("s", .094, .049, 2.6), "seam", up=.004, bevel=.004, n=44, rings=3), plate("pill", (0, .271), ("s", .086, .041, 2.6), "key", up=.026, bevel=.016, n=44, rings=4)]
fixed.append(seat(lathe("pilot", [(0, .006), (.010, .005), (.014, .001), (.015, -.01)], ["seam"], 20), 0, .449, 0))
for k, y in enumerate((-.020, -.078, -.135)): fixed += [plate("slot", (0, y), ("s", .043, .0150, 3.0), "seam", up=.003, bevel=.003, n=32, rings=3), plate("lamp", (0, y), ("s", .034, .0085, 3.0), "light", up=.0055, bevel=.002, n=28, rings=3)]
fixed.append(seat(join("home", [lathe("home", [(0, .020), (.080, .019), (.098, .014), (.106, .006), (.112, .002), (.118, .006), (.126, .004), (.130, -.006)], ["light", "seam", "shell"], 56, [0, 0, 0, 1, 1, 2, 2]), text("S", .200, "shell", lambda r: .020)]), 0, .770, .002))
# shoulders: bumpers wrap the top edge either side of the bridge, triggers curl out behind them
def trigger(s):
    """A horn: it leaves the bumper level, dips, and flares up to a broad lip. Sections run front to back: (z, underside, top, half width)."""
    P0 = np.array([(-.08, .60, .84, .19), (-.20, .60, .826, .205), (-.32, .60, .812, .215), (-.42, .605, .830, .222), (-.51, .612, .880, .228), (-.565, .622, .925, .230), (-.595, .632, .936, .226), (-.618, .648, .925, .214), (-.632, .675, .895, .190), (-.638, .71, .85, .150)]); n, k = 44, 34
    t = np.linspace(0, len(P0) - 1, k); P = np.stack([np.interp(t, range(len(P0)), P0[:, i]) for i in range(4)], -1)
    for _ in range(2): P[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25
    o2 = outline(("s", 1, 1, 3.4), n); V = []
    for z, lo, hi, w in P: V += [(s * (.918 - .05 * (z + .35)) + ox * w, (lo + hi) / 2 + oy * (hi - lo) / 2 - .30 * max(ox * s, 0) ** 2 * (.5 + .5 * oy) * w + .34 * max(-ox * s, 0) ** 1.5 * (.5 - .5 * oy) * w - .045 * (.5 - .5 * oy), z + .03 * (ox ** 2)) for ox, oy in o2]
    m = len(V); V.append(tuple(np.mean(V[-n:], 0) - np.array([0, 0, .002]))); return link("trigger", V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)] + [((k - 1) * n + i, (k - 1) * n + (i + 1) % n, m) for i in range(n)], "accent")
NOTCH = False                                                                                     # the bumpers ride on the whole shoulder, not into the notch
for s in (-1, 1):
    v = (s * .30, .93, .24)
    fixed += [plate("bumper-gap", (s * .775, .88, -.02), ("s", .354, .180, 5.0), "seam", up=.012, bevel=.006, n=80, rings=6, view=v, rot=-s * .16), plate("bumper", (s * .775, .88, -.02), ("s", .342, .168, 5.0), "bumper", up=.078, bevel=.040, n=80, rings=8, view=v, rot=-s * .16)]
    moving.append(("trigL" if s < 0 else "trigR", [trigger(s)]))
NOTCH = True
fixed += [plate("bridge-gap", (0, .86, -.02), ("s", .425, .150, 6.0), "seam", up=.006, bevel=.005, n=64, rings=5, view=(0, .96, .28)), plate("bridge", (0, .86, -.02), ("s", .414, .139, 6.0), "bumper", up=.022, bevel=.018, n=64, rings=6, view=(0, .96, .28))]
fixed += [plate("port", (0, .86, -.10), ("s", .072, .022, 3.0), "seam", up=.0245, bevel=.003, n=36, rings=3, view=(0, 1, 0)), plate("pair", (.20, .86, -.06), ("o", .022, .022), "key", up=.030, bevel=.006, n=28, rings=3, view=(0, 1, 0))]
# the back: battery cover with its arrow, two sliders, four paddles, the lower slot
B = (0, 0, -1)
fixed += [plate("cover-gap", (0, .435), ("s", .588, .432, 14.0), "seam", up=.003, bevel=.004, n=96, rings=10, view=B), plate("cover", (0, .435), ("s", .578, .422, 14.0), "shell", up=.016, bevel=.013, n=96, rings=10, view=B)]
fixed += [plate("arrow", (0, .105), ("o", .034, .052), "cyan", up=.0180, bevel=.002, n=3, rings=2, view=B, rot=math.pi / 2), plate("arrow-bar", (0, .066), ("s", .036, .006, 4.0), "cyan", up=.0180, bevel=.002, n=24, rings=2, view=B)]
fixed += [plate("slot", (0, -.214), ("s", .074, .015, 3.0), "seam", up=.004, bevel=.003, n=32, rings=3, view=B)]
for s in (-1, 1):
    fixed += [plate("track", (s * .705, .094), ("s", .046, .132, 3.0), "bumper", up=.004, bevel=.004, n=40, rings=3, view=B), plate("slider", (s * .705, .062), ("s", .030, .046, 2.6), "accent", up=.034, bevel=.010, n=36, rings=4, view=B)]
    def paddle(pts, lift, r0, r1):
        """A polished lever: a tapered bar swept along the back, standing clear of the shell."""
        P = np.array(pts, float); t = np.linspace(0, len(P) - 1, 22); i = np.minimum(t.astype(int), len(P) - 2); f = (t - i)[:, None]; E = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); a, b, c, d = E[i], E[i + 1], E[i + 2], E[i + 3]
        L = .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3); S = march(np.c_[L, np.full(len(L), -1.6)], np.array([0, 0, 1.])); N = nrm(grad(S)); T = nrm(np.gradient(S, axis=0)); W = nrm(np.cross(N, T)); n = 20; o2 = outline(("s", 1, 1, 4.0), n); V = []; m = len(L)
        for k in range(m):
            e = min(1, math.sqrt(max(0, 1 - (1 - min(k, m - 1 - k) / 1.6) ** 2)) if min(k, m - 1 - k) < 1.6 else 1); r = (r0 + (r1 - r0) * k / (m - 1)) * max(e, .55); up = lift * sm(0, 6, k) + .012
            V += [S[k] + N[k] * (up + oy * .024 * max(e, .5)) + W[k] * ox * r for ox, oy in o2]
        F_ = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(m - 1) for i in range(n)] + [tuple(range(n))[::-1], tuple((m - 1) * n + i for i in range(n))]
        o = link("paddle", V, F_, "accent"); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
    fixed += [paddle([(s * .41, -.120), (s * .56, -.118), (s * .72, -.138), (s * .865, -.225)], .060, .066, .068), paddle([(s * .41, -.300), (s * .56, -.302), (s * .72, -.355), (s * .845, -.525)], .060, .070, .058)]
    fixed += [plate("etch", (s * .335, y), ("s", .022, .0035, 4.0), "etch", up=.0022, bevel=.001, n=12, rings=2, view=B) for y in (-.112, -.130, -.290, -.308)]

# the lit trim between shell and grip, along the diagonal
for s in (-1, 1):
    f = poly(FRONT); y = np.linspace(.20, -.27, 40); L = snap(march(np.stack([s * np.array([f(v) for v in y]), y, np.full(40, 1.5)], -1), np.array([0, 0, -1.])), .001); N = nrm(grad(L)); T = nrm(np.gradient(L, axis=0)); W = nrm(np.cross(N, T)); a = np.linspace(0, 2 * np.pi, 8, endpoint=False); V = []
    for k in range(40): e = max(.1, min(1, k / 6, (39 - k) / 6)); V += [L[k] + W[k] * math.cos(t) * .011 * e + N[k] * math.sin(t) * .008 * e for t in a]
    o = link("trim", V, [(k * 8 + i, k * 8 + (i + 1) % 8, (k + 1) * 8 + (i + 1) % 8, (k + 1) * 8 + i) for k in range(39) for i in range(8)], "light"); b_ = bmesh.new(); b_.from_mesh(o.data); bmesh.ops.recalc_face_normals(b_, faces=b_.faces); b_.to_mesh(o.data); b_.free(); fixed.append(o)

shell = auto(join("controller", fixed), 38); parts = [shell]
for n, os_ in moving:
    o = auto(join(n, os_), 38)
    if n.startswith("trig"): bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    parts.append(o)
bm = bmesh.new()
for o in parts: bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if o is not shell else None; (bm.to_mesh(o.data) if o is not shell else None); bm.clear()
bm.free()
CONTROLLER = [o.name for o in parts]; TRIS = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts}

bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in parts]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "controller.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_yup=False, export_animations=False, export_texcoords=False, export_materials="EXPORT")

# ---- the file you open: upright, lit, with a camera for each view of the sheet ---------------------------
def nodes(m): return m.node_tree.nodes, m.node_tree.links
N_, L_ = nodes(M["grip"]); v = N_.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 62; v.inputs["Randomness"].default_value = .35; t = N_.new("ShaderNodeTexCoord"); b = N_.new("ShaderNodeBump"); b.inputs["Strength"].default_value = .5; b.inputs["Distance"].default_value = .010
L_.new(t.outputs["Object"], v.inputs["Vector"]); L_.new(v.outputs["Distance"], b.inputs["Height"]); L_.new(b.outputs["Normal"], N_["Principled BSDF"].inputs["Normal"])     # the site draws the same grain in its shader
stand = bpy.data.objects.new("Controller stand", None); sc.collection.objects.link(stand); stand.rotation_euler = (math.pi / 2, 0, 0); stand.empty_display_size = .3
for o in parts: o.parent = stand
def light(name, at, size, power, colour=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA"); d.size = size; d.energy = power; d.color = colour; o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = at; o.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
for q in (("Key", (-3, -4, 5), 3, 210), ("Fill", (5, -4, 1), 4, 80, (.86, .92, 1)), ("Rim", (3, 5, 4), 3, 230, (1, .93, .84)), ("Back fill", (-4, 5, 2), 4, 120)): light(*q)
w = bpy.data.worlds.new("Studio"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.80, .79, .85, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .62; sc.world = w
cams = {}
for n, at in dict(Front=(0, -8, -.12), Side=(8, 0, -.12), Back=(0, 8, -.12), Hero=(-3.4, -7.2, 2.6), Rear=(3.6, 7.0, 2.8)).items():
    d = bpy.data.cameras.new(n); o = bpy.data.objects.new("Camera " + n, d); sc.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector((0, 0, -.12)) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); d.type = "PERSP" if n in ("Hero", "Rear") else "ORTHO"; d.ortho_scale = 3.7; d.lens = 85; cams[n] = o
sc.camera = cams["Hero"]
try: sc.render.engine = "BLENDER_EEVEE"
except TypeError: sc.render.engine = "BLENDER_EEVEE_NEXT"
sc.view_settings.view_transform = "Standard"; sc.render.resolution_x, sc.render.resolution_y = 900, 760; sc.render.image_settings.file_format = "PNG"
FONT.pack(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender-projects", "controller.blend"), compress=True)
for n, c in cams.items(): sc.camera = c; sc.render.filepath = os.path.join(OUT, f"controller-{n.lower()}.png"); bpy.ops.render.render(write_still=True)
print("TRIANGLES", sum(TRIS.values()), TRIS)
