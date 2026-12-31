"""The controller of the entry screen, in a Blender file of its own.
    blender --background --factory-startup --python tools/blender/07_controller.py
writes blender-projects/controller.blend (the model to open and edit), four pictures and _export/controller.glb (for finish-export.mjs).
Built from the three-view sheet: light shell, textured grips, offset sticks, faceted d-pad dish, lettered domes, four back paddles.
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
M = {k: mat(k, *v) for k, v in dict(shell=("#7b7d80", .36), grip=("#2c2e31", .74), seam=("#17181b", .9), gloss=("#17181b", .16), bumper=("#2b2d31", .34), rubber=("#26282c", .62), well=("#121316", .8),
    metal=("#54575c", .30, .55), key=("#7b8086", .34), mark=("#b9bec4", .45), light=("#fff4dc", .3, 0, 1.6)).items()}
NAMES = list(M)

# ---- the body as a distance field ----------------------------------------------------------------------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def rbox(p, c, s, r): q = np.abs(p - c) - (np.array(s) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cone(p, a, b, ra, rb, flat):  # rounded cone, squashed front to back
    k = np.array([1, 1, 1 / flat]); p, a, b = p * k, np.array(a) * k, np.array(b) * k; ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return (np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * flat
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
# each grip is one sweep: centre (x, y, z) and radius at four heights, read off the sheet
_T = np.linspace(0, 1, 4); GRIP = np.stack([np.polyval(np.polyfit(_T, k, 3), np.linspace(0, 1, 22)) for k in ((.88, 1.085, 1.205, 1.232), (.12, -.33, -.70, -.965), (-.01, -.04, -.06, -.10), (.41, .385, .325, .205))], -1)
def grip(p):
    d = np.full(p.shape[:-1], 1e9)
    for x, y, z, r in GRIP: d = np.minimum(d, np.sqrt((p[..., 0] - x) ** 2 + (p[..., 1] - y) ** 2 + ((p[..., 2] - z) / 1.08) ** 2) - r)
    return d
def F(p):
    q = p.copy(); q[..., 0] = np.sqrt(q[..., 0] ** 2 + .012); x, y = q[..., 0].copy(), p[..., 1]
    q[..., 2] = q[..., 2] + .060 * x ** 2                                                        # the wings sweep back
    d = rbox(q, np.array([0, .19, 0]), (.93, .74, .30), .22)
    d = smin(d, cone(q, (.83, .47, .0), (.94, .14, .0), .375, .385, .84), .16)                      # shoulders
    d = smin(d, grip(q), .12)
    d = smin(d, cone(q, (.42, -.14, .0), (.46, -.14, .0), .37, .37, .72), .14)                     # swell under the d-pad and right stick
    dip = sm(-.09, .09, .48 + (.80 - y) * .5 - x) * sm(.62, .86, y)                                # the bridge lies lower than the shoulders
    top = p[..., 1] * .40 + q[..., 2] * .917 - .566                                               # the flat facet above the round button
    d = np.where(p[..., 2] > 0, -smin(-d, -top, .035), d)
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

def body():
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = "body"; me = o.data
    N = 84; xs, ys, zs = np.linspace(-1.95, 1.95, N * 2), np.linspace(-1.5, 1.15, int(N * 1.36)), np.linspace(-.85, .65, int(N * .77))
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
    kz = lambda x, y: -.10 - .060 * x * x + .05 * max(-.25 - y, 0) - .03 * max(y, 0)                  # where the front shell meets the back shell
    dark += seam(lambda c: Vector((c.x, c.z - kz(c.x, c.y), c.y)), lambda c: Vector((c.x, c.z, c.y + kz(c.x, c.z))), w=.007, deep=.014)
    # the rubber grips: a diagonal from the shoulder to the belly in front, a peak and a straight drop at the back
    def poly(pts):
        Y, X = zip(*pts); return lambda y: float(np.interp(y, Y, X))
    front = poly([(-1.6, -.2), (-.57, .65), (.16, 1.19), (.24, 1.222), (.34, 1.215), (.80, 1.09), (1.1, 1.0)]); top = poly([(.77, .21), (.90, .28), (1.33, .19), (1.8, .06)]); INNER = .77
    for side in (1, -1):
        ahead, behind = (lambda c, s_=side: c.z > kz(c.x, c.y) and c.x * s_ > 0), (lambda c, s_=side: c.z <= kz(c.x, c.y) and c.x * s_ > 0)
        dark += seam(lambda c, s_=side: Vector((c.y, c.x * s_ - front(c.y), c.z)), lambda c, s_=side: Vector(((c.y + front(c.x)) * s_, c.x, c.z)), w=.009, deep=.020, keep=ahead)
        dark += seam(lambda c, s_=side: Vector((c.y, c.x * s_ - INNER, c.z)), lambda c, s_=side: Vector(((c.y + INNER) * s_, c.x, c.z)), w=.009, deep=.020, keep=lambda c, k=behind: k(c) and c.y < top(INNER))
        dark += seam(lambda c: Vector((c.x, c.y - top(abs(c.x)), c.z)), lambda c: Vector((c.x, c.y + top(abs(c.x)), c.z)), w=.009, deep=.020, keep=lambda c, k=behind: k(c) and abs(c.x) > INNER)
    bm.normal_update(); bm.faces.index_update(); D = {f.index for f in dark if f.is_valid}
    for f in bm.faces:
        c = f.calc_center_median(); f.smooth = True; held = abs(c.x) > front(c.y) if c.z > kz(c.x, c.y) else abs(c.x) > INNER and c.y < top(abs(c.x))
        f.material_index = 2 if f.index in D else 1 if held else 0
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
ST = [(-.807, .42), (.41, -.075)]; DP = (-.418, -.10); FB = (.807, .40)
# stick wells: a raised collar moulded out of the shell, then a dark bowl
for x, y in ST: fixed.append(socket(x, y, [(0, -.12), (.14, -.12), (.185, -.10), (.202, -.05), (.208, .020), (.216, .034), (.230, .038), (.246, .032), (.270, .012), (.290, -.004)], ["well", "shell"], [0, 0, 0, 0, 1, 1, 1, 1, 1], .250))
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
    a, R = .082, .236; arc = lambda t0, t1, n: [(R * math.cos(t), R * math.sin(t)) for t in np.linspace(t0, t1, n)]; g = math.asin(a / R); parts = [lathe("disc", [(0, -.05), (.10, -.05), (.236, -.012), (.246, .004), (.252, .004), (.256, -.004), (.256, -.10)], ["gloss"], 64)]
    turn = lambda P, k: [(x * math.cos(k * math.pi / 2) - y * math.sin(k * math.pi / 2), x * math.sin(k * math.pi / 2) + y * math.cos(k * math.pi / 2)) for x, y in P]
    arm = [(a, -a)] + arc(-g, g, 7) + [(a, a)]; ctr = [(a, a), (-a, a), (-a, -a), (a, -a)]
    parts.append(prism("cross", [ctr] + [turn(arm, k) for k in range(4)], lambda p: .034 + .040 * max(0, max(abs(p[0]), abs(p[1])) - a) / (R - a), "metal"))
    q = .012; corner = [(a + q, a + q)] + arc(g + .055, math.pi / 2 - g - .055, 9)
    for k in range(4): parts.append(prism("facet", [turn(corner, k)], lambda p: .008 + .022 * (math.hypot(*p) - .13) / .1, "bumper"))
    return parts
moving.append(("dpad", [seat(join("dpad", dpad()), *DP, .012)]))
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
    fixed.append(seat(lathe("collar", [(0, .004), (.112, .004), (.117, .008), (.122, .006), (.126, -.012)], ["seam", "shell"], 48, [0, 0, 1, 1]), x, y, .002)); moving.append((f"btn{i}", [seat(join("b", [lathe("b", dome, ["gloss"], 48), text("YBAX"[i], .150, "mark", on_dome)]), x, y, -.004)]))
for i, (x, y) in enumerate(ST):
    cap = lathe("cap", [(0, 0.250), (.050, 0.251), (.095, 0.256), (.128, 0.266), (.146, 0.277), (.158, 0.283), (.172, 0.283), (.183, 0.276), (.189, 0.262), (.189, 0.248), (.183, 0.236), (.176, 0.226), (.178, 0.214), (.174, 0.202), (.150, 0.190), (.100, 0.172), (.088, 0.080), (.110, 0.010), (.160, -.05), (.19, -.10)], ["rubber", "well"], 64, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1])
    cap = seat(cap, x, y, -.030); cap.rotation_euler = [a * .4 for a in cap.rotation_euler]; moving.append(("stickL" if i == 0 else "stickR", [cap]))
# the small controls: two round keys with their signs, the pill, a pilot light, the profile lights, and the S button
def bar(x, y, w, h, z, m="mark"):
    o = link("bar", [(x - w, y - h, z), (x + w, y - h, z), (x + w, y + h, z), (x - w, y + h, z)], [(0, 1, 2, 3)], m, smooth=False); return o
key = [(0, .030), (.045, .029), (.058, .025), (.065, .016), (.067, .004), (.067, -.02)]
for s in (-1, 1):
    sign = [bar(0, d, .026, .0042, .0312) for d in (-.018, 0, .018)] if s > 0 else [bar(-.008, .010, .017, .0035, .0312), bar(-.022, .000, .0035, .0135, .0312), bar(-.008, -.010, .017, .0035, .0312), bar(.006, .000, .0035, .0135, .0312), bar(.018, -.004, .0035, .017, .0312), bar(.008, -.021, .0135, .0035, .0312)]
    fixed += [seat(lathe("ring", [(0, .003), (.070, .003), (.074, .005), (.079, -.006)], ["seam", "shell"], 40, [0, 0, 1]), s * .237, .407, .002), seat(join("key", [lathe("key", key, ["key"], 40)] + sign), s * .237, .407, 0)]
fixed += [plate("pill-gap", (0, .235), ("s", .094, .049, 2.6), "seam", up=.004, bevel=.004, n=44, rings=3), plate("pill", (0, .235), ("s", .086, .041, 2.6), "key", up=.026, bevel=.016, n=44, rings=4)]
fixed.append(seat(lathe("pilot", [(0, .006), (.010, .005), (.014, .001), (.015, -.01)], ["seam"], 20), 0, .407, 0))
for k, y in enumerate((-.040, -.100, -.160)): fixed += [plate("slot", (0, y), ("s", .040, .0135, 3.0), "seam", up=.003, bevel=.003, n=32, rings=3), plate("lamp", (0, y), ("s", .030, .0070, 3.0), "light" if k == 0 else "mark", up=.0055, bevel=.002, n=28, rings=3)]
fixed.append(seat(join("home", [lathe("home", [(0, .020), (.080, .019), (.098, .014), (.106, .006), (.112, .002), (.118, .006), (.126, .004), (.130, -.006)], ["mark", "seam", "shell"], 56, [0, 0, 0, 1, 1, 2, 2]), text("S", .200, "bumper", lambda r: .020)]), 0, .715, .002))
# shoulders: bumpers wrap the top edge either side of the bridge, triggers curl out behind them
def trigger(s):
    path = np.array([(.60, -.04, .15, .22), (.70, -.15, .165, .245), (.735, -.26, .165, .255), (.735, -.36, .160, .255), (.745, -.43, .140, .25), (.775, -.485, .105, .235), (.815, -.515, .060, .21), (.84, -.525, .025, .18)]); n, k = 48, 30
    t = np.linspace(0, len(path) - 1, k); i = np.minimum(t.astype(int), len(path) - 2); f = (t - i)[:, None]; ext = np.vstack([2 * path[0] - path[1], path, 2 * path[-1] - path[-2]]); a, b, c, d = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
    P = .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3); T = np.gradient(P[:, :2], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); o2 = outline(("s", 1, 1, 2.5), n); V = []
    for (y, z, th, w), (ty, tz) in zip(P, T): V += [(s * .86 + ox * w - s * .10 * (z + .3), y - tz * -oy * th, z + ty * -oy * th) for ox, oy in o2]
    m = len(V); V.append((s * .86 - s * .10 * (P[-1][1] + .3), P[-1][0] + T[-1][0] * .02, P[-1][1] + T[-1][1] * .02)); return link("trigger", V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)] + [((k - 1) * n + i, (k - 1) * n + (i + 1) % n, m) for i in range(n)], "bumper")
for s in (-1, 1):
    v = (s * .30, .95, .16)
    fixed += [plate("bumper-gap", (s * .775, .86, -.02), ("s", .352, .160, 5.0), "seam", up=.010, bevel=.006, n=80, rings=6, view=v, rot=-s * .16), plate("bumper", (s * .775, .86, -.02), ("s", .340, .148, 5.0), "bumper", up=.052, bevel=.036, n=80, rings=8, view=v, rot=-s * .16)]
    moving.append(("trigL" if s < 0 else "trigR", [trigger(s)]))
fixed += [plate("bridge-gap", (0, .86, -.02), ("s", .425, .150, 6.0), "seam", up=.006, bevel=.005, n=64, rings=5, view=(0, .96, .28)), plate("bridge", (0, .86, -.02), ("s", .414, .139, 6.0), "bumper", up=.022, bevel=.018, n=64, rings=6, view=(0, .96, .28))]
fixed += [plate("port", (0, .86, -.10), ("s", .072, .022, 3.0), "seam", up=.0245, bevel=.003, n=36, rings=3, view=(0, 1, 0)), plate("pair", (.20, .86, -.06), ("o", .022, .022), "key", up=.030, bevel=.006, n=28, rings=3, view=(0, 1, 0))]
# the back: battery cover with its arrow, two sliders, four paddles, the lower slot
B = (0, 0, -1)
fixed += [plate("cover-gap", (0, .385), ("s", .575, .405, 14.0), "seam", up=.003, bevel=.004, n=96, rings=10, view=B), plate("cover", (0, .385), ("s", .565, .395, 14.0), "shell", up=.016, bevel=.013, n=96, rings=10, view=B)]
fixed += [plate("arrow", (0, .080), ("o", .034, .034), "seam", up=.0180, bevel=.002, n=3, rings=2, view=B, rot=math.pi / 2), plate("arrow-bar", (0, .045), ("s", .032, .006, 4.0), "seam", up=.0180, bevel=.002, n=24, rings=2, view=B)]
fixed += [plate("slot", (0, -.29), ("s", .068, .013, 3.0), "seam", up=.004, bevel=.003, n=32, rings=3, view=B)]
for s in (-1, 1):
    fixed += [plate("track", (s * .685, .09), ("s", .046, .112, 3.0), "seam", up=.004, bevel=.004, n=40, rings=3, view=B), plate("slider", (s * .685, .045), ("s", .034, .054, 2.6), "key", up=.034, bevel=.010, n=36, rings=4, view=B)]
    def paddle(pts, lift, r0, r1):
        """A polished lever: a tapered bar swept along the back, standing clear of the shell."""
        P = np.array(pts, float); t = np.linspace(0, len(P) - 1, 22); i = np.minimum(t.astype(int), len(P) - 2); f = (t - i)[:, None]; E = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); a, b, c, d = E[i], E[i + 1], E[i + 2], E[i + 3]
        L = .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3); S = march(np.c_[L, np.full(len(L), -1.6)], np.array([0, 0, 1.])); N = nrm(grad(S)); T = nrm(np.gradient(S, axis=0)); W = nrm(np.cross(N, T)); n = 20; o2 = outline(("s", 1, 1, 2.6), n); V = []; m = len(L)
        for k in range(m):
            e = min(1, math.sqrt(max(0, 1 - (1 - min(k, m - 1 - k) / 2.5) ** 2)) if min(k, m - 1 - k) < 2.5 else 1); r = (r0 + (r1 - r0) * k / (m - 1)) * max(e, .25); up = lift * sm(0, 6, k) + .012
            V += [S[k] + N[k] * (up + oy * .026 * max(e, .35)) + W[k] * ox * r for ox, oy in o2]
        F_ = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(m - 1) for i in range(n)] + [tuple(range(n))[::-1], tuple((m - 1) * n + i for i in range(n))]
        o = link("paddle", V, F_, "metal"); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
    fixed += [paddle([(s * .42, -.155), (s * .56, -.150), (s * .70, -.160), (s * .83, -.215)], .060, .070, .066), paddle([(s * .42, -.325), (s * .56, -.330), (s * .70, -.385), (s * .80, -.545)], .060, .070, .060)]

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
for q in (("Key", (-3, -4, 5), 3, 420), ("Fill", (5, -4, 1), 4, 170, (.86, .92, 1)), ("Rim", (3, 5, 4), 3, 420, (1, .93, .84)), ("Back fill", (-4, 5, 2), 4, 260)): light(*q)
w = bpy.data.worlds.new("Studio"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.46, .47, .49, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .9; sc.world = w
cams = {}
for n, at in dict(Front=(0, -8, -.12), Side=(8, 0, -.12), Back=(0, 8, -.12), Hero=(-3.4, -7.2, 2.6)).items():
    d = bpy.data.cameras.new(n); o = bpy.data.objects.new("Camera " + n, d); sc.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector((0, 0, -.12)) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); d.type = "PERSP" if n == "Hero" else "ORTHO"; d.ortho_scale = 3.7; d.lens = 85; cams[n] = o
sc.camera = cams["Hero"]
try: sc.render.engine = "BLENDER_EEVEE"
except TypeError: sc.render.engine = "BLENDER_EEVEE_NEXT"
sc.view_settings.view_transform = "Standard"; sc.render.resolution_x, sc.render.resolution_y = 900, 760; sc.render.image_settings.file_format = "PNG"
FONT.pack(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender-projects", "controller.blend"), compress=True)
for n, c in cams.items(): sc.camera = c; sc.render.filepath = os.path.join(OUT, f"controller-{n.lower()}.png"); bpy.ops.render.render(write_still=True)
print("TRIANGLES", sum(TRIS.values()), TRIS)
