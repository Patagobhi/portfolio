"""Shared helpers for the models made in Blender. All points are written in the web's axes (x right, y up, z forward) and turned into Blender's here."""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion, noise

TAU = math.tau
B = lambda p: (p[0], -p[2], p[1])                                   # web -> Blender
def lin(h): h = h.lstrip("#"); v = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t

def collection(name, parent=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name); p = parent or bpy.context.scene.collection
    if c.name not in [k.name for k in p.children] and not any(c.name in [q.name for q in k.children] for k in bpy.data.collections): p.children.link(c)
    return c
def obj(name, verts, faces, col, smooth_shade=True, mat=None):
    me = bpy.data.meshes.new(name); me.from_pydata([B(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if smooth_shade: me.shade_smooth()
    if mat: me.materials.append(mat)
    return o
def active(*os):
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in os: o.select_set(True)
    bpy.context.view_layer.objects.active = os[0]
def apply(o, *names):
    active(o)
    for n in names or [m.name for m in o.modifiers]: bpy.ops.object.modifier_apply(modifier=n)
def outward(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def join(os, name):
    active(*os); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o

def keys(ts, K):
    """Smooth curve through keyframes. K: list of (t, v...) rows."""
    K = np.array(K, float); x, Y = K[:, 0], K[:, 1:]; ts = np.atleast_1d(np.array(ts, float)); d = np.diff(Y, axis=0) / np.diff(x)[:, None]; m = np.zeros_like(Y); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1): m[i] = np.where(d[i - 1] * d[i] <= 0, 0, 2 * d[i - 1] * d[i] / (d[i - 1] + d[i] + 1e-12))
    i = np.clip(np.searchsorted(x, ts) - 1, 0, len(x) - 2); h = x[i + 1] - x[i]; t = np.clip((ts - x[i]) / h, 0, 1)[:, None]; h = h[:, None]
    return (2 * t**3 - 3 * t**2 + 1) * Y[i] + (t**3 - 2 * t**2 + t) * h * m[i] + (-2 * t**3 + 3 * t**2) * Y[i + 1] + (t**3 - t**2) * h * m[i + 1]
def skin_rings(rings, cap0=True, cap1=True, closed=False):
    """Rows of points -> quads, ends closed with a fan."""
    R, N = len(rings), len(rings[0]); V = [tuple(p) for r in rings for p in r]; F = []
    for j in range(R if closed else R - 1):
        for i in range(N): a, b_ = j * N + i, j * N + (i + 1) % N; c, d = ((j + 1) % R) * N + (i + 1) % N, ((j + 1) % R) * N + i; F.append((a, b_, c, d))
    for on, j in ((cap0, 0), (cap1, R - 1)):
        if on and not closed: V.append(tuple(np.mean(np.array(rings[j], float), axis=0))); k = len(V) - 1; F += [(k, j * N + (i + 1) % N, j * N + i) if j == 0 else (k, j * N + i, j * N + (i + 1) % N) for i in range(N)]
    return V, F
def sup(a, n): c, s = math.cos(a), math.sin(a); return math.copysign(abs(c) ** (2 / n), c), math.copysign(abs(s) ** (2 / n), s)
def frames(P, up=(0, 0, 1)):
    P = np.array(P, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; U = []; u = np.array(up, float)
    for t in T: u = u - t * u.dot(t); u /= np.linalg.norm(u) + 1e-12; U.append(u.copy())
    U = np.array(U); return T, U, np.cross(T, U)
def tube(name, P, ra, rb, col, n=12, up=(0, 0, 1), e=2, fn=None, mat=None, cap0=True, cap1=True, closed=False):
    """A skin swept along a path. ra along the up direction, rb across it. fn(s, angle) multiplies the radius."""
    P = np.array(P, float); m = len(P); ra, rb = (np.full(m, r) if np.isscalar(r) else np.array(r, float) for r in (ra, rb)); T, U, V = frames(P, up); R = []
    for j in range(m):
        row = []
        for i in range(n):
            a = i / n * TAU; c, s = sup(a, e); k = fn(j / (m - 1), a) if fn else 1; row.append(P[j] + U[j] * ra[j] * c * k + V[j] * rb[j] * s * k)
        R.append(row)
    return outward(obj(name, *skin_rings(R, cap0, cap1, closed), col, mat=mat))
def box(name, c, s, col, bevel=.01, seg=2, rot=(0, 0, 0), mat=None, taper=1, sub=0):
    """A box with rounded edges. s: full size."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x * s[0] * k, v.co.y * s[2] * k, v.co.z * s[1]))
    if sub: bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=sub, use_grid_fill=True)
    if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .5], offset=min(bevel, min(s) * .49), segments=seg, profile=.5, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); col.objects.link(o); me.shade_smooth()
    M = Matrix.Rotation(math.radians(90), 3, "X"); R = Euler([math.radians(a) for a in rot], "XYZ").to_matrix(); me.transform((M @ R @ M.transposed()).to_4x4()); me.transform(Matrix.Translation(B(c)))
    if mat: me.materials.append(mat)
    return o
def lathe(name, c, prof, col, n=24, axis=(0, 1, 0), mat=None, fn=None):
    """prof: (radius, height) along the axis."""
    a = np.array(axis, float); a /= np.linalg.norm(a); u = np.cross(a, (0, 0, 1) if abs(a[2]) < .9 else (0, 1, 0)); u /= np.linalg.norm(u); v = np.cross(a, u); c = np.array(c, float)
    R = [[c + a * h + (u * math.cos(i / n * TAU) + v * math.sin(i / n * TAU)) * r * (fn(i / n * TAU, j) if fn else 1) for i in range(n)] for j, (r, h) in enumerate(prof)]
    return outward(obj(name, *skin_rings(R), col, mat=mat))
def remesh(o, voxel, smooth_n=0, factor=.5):
    m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel; m.use_smooth_shade = True
    if smooth_n: s = o.modifiers.new("s", "SMOOTH"); s.iterations = smooth_n; s.factor = factor
    apply(o); return o
def quads(o, faces, seed=0):
    active(o); r = bpy.ops.object.quadriflow_remesh(use_mesh_symmetry=False, use_preserve_sharp=False, use_preserve_boundary=False, smooth_normals=False, mode="FACES", target_faces=faces, seed=seed)
    o.data.shade_smooth(); return r
def coords(o): v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def setcoords(o, P): o.data.vertices.foreach_set("co", np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(np.float32).ravel()); o.data.update()
def normals(o): v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("normal", v); v = v.reshape(-1, 3); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def attr(o, name, values, kind="FLOAT", domain="POINT"):
    a = o.data.attributes.get(name) or o.data.attributes.new(name, kind, domain); a.data.foreach_set("vector" if kind == "FLOAT_VECTOR" else "value", np.asarray(values, np.float32).ravel()); return a
def tris(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)

# ---- looking at it ---------------------------------------------------------------------------------------------------
def gpu():
    try:
        p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.get_devices()
        for d in p.devices: d.use = d.type == "OPTIX"
        return True
    except Exception as e: print("no gpu", e); return False
def cycles(samples=32, denoise=True):
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "GPU" if gpu() else "CPU"; s.cycles.samples = samples; s.cycles.use_denoising = denoise; s.view_settings.view_transform = "AgX"; s.view_settings.look = "None"; return s
def camera(pos, target, lens=50, ortho=0):
    s = bpy.context.scene; c = bpy.data.objects.get("SNAP_CAM") or bpy.data.objects.new("SNAP_CAM", bpy.data.cameras.new("SNAP_CAM"))
    if c.name not in s.collection.objects: s.collection.objects.link(c)
    c.location = B(pos); c.rotation_euler = (Vector(B(target)) - c.location).to_track_quat("-Z", "Y").to_euler(); c.data.lens = lens; c.data.type = "ORTHO" if ortho else "PERSP"; c.data.ortho_scale = ortho or 1; c.data.clip_start = .02; s.camera = c; return c
def snap(path, w, h): s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; s.render.image_settings.file_format = "JPEG"; s.render.image_settings.quality = 90; s.render.filepath = path; bpy.ops.render.render(write_still=True)
def light(name, kind, pos, target, power, color, size=1):
    d = bpy.data.lights.new(name, kind); d.energy = power; d.color = color; o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o); o.location = B(pos); o.rotation_euler = (Vector(B(target)) - o.location).to_track_quat("-Z", "Y").to_euler()
    if kind == "AREA": d.size = size
    if kind == "SUN": d.angle = size
    return o
def principled(name, color=(.5, .5, .5), rough=.6, metal=0, emit=None, strength=1):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes.get("Principled BSDF") or next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    if emit is not None: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = strength
    return m
