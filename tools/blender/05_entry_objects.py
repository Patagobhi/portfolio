"""The game controller and the small floating objects of the entry screen. Run in Blender with ROOT defined.
Axes while modelling: x right, y up on screen, z toward the viewer (exported without the y-up swap)."""
import bpy, bmesh, os, math
from mathutils import Matrix, Vector

NAME = "ENTRY_Objects"; OUT = os.path.join(ROOT, "blender-projects", "_export"); os.makedirs(OUT, exist_ok=True)
main = bpy.context.window.scene
if NAME in bpy.data.scenes:
    old = bpy.data.scenes[NAME]
    for o in list(old.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
sc = bpy.data.scenes.new(NAME); bpy.context.window.scene = sc

lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def mat(name, col, rough=.35, metal=0, glow=0):
    m = bpy.data.materials.get("E_" + name) or bpy.data.materials.new("E_" + name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(col), 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Emission Color"].default_value = (*lin(col), 1); b.inputs["Emission Strength"].default_value = glow; return m
M = {k: mat(k, *v) for k, v in dict(
    indigo=("#2f2a86", .3), night=("#17143a", .42), coral=("#ff6f47", .38), pearl=("#f6f1ff", .3), brass=("#f0b04c", .24, 1), amber=("#ffb52e", .25, 0, .25), cyan=("#25c9e0", .25, 0, .25), pink=("#ff5fae", .25, 0, .25),
    lime=("#8fdc4a", .25, 0, .25), lamp=("#ffd98a", .4, 0, 2.2), aqua=("#7ff3ff", .4, 0, 1.6), teal=("#1f9c93", .5), grass=("#46c78e", .6), rock=("#a58bc4", .7), wood=("#a4573f", .6), red=("#e8434f", .35), skin=("#c27a55", .5), sky=("#7f8cff", .35)).items()}

def add(o, m, smooth=True, bevel=0, seg=3):
    o.data.materials.clear(); o.data.materials.append(M[m])
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = seg; b.limit_method = "ANGLE"; b.harden_normals = False
    if smooth: o.data.shade_auto_smooth(angle=math.radians(40)) if hasattr(o.data, "shade_auto_smooth") else [setattr(p, "use_smooth", True) for p in o.data.polygons]
    return o
def last(): return bpy.context.object
def box(p, s, m, bevel=.03, rot=(0, 0, 0), seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=rot); o = last(); o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); [setattr(f, "use_smooth", True) for f in o.data.polygons]; return add(o, m, False, bevel, seg)
def cyl(p, r, h, m, bevel=.02, n=40, rot=(0, 0, 0), r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=p, rotation=rot); o = last(); [setattr(f, "use_smooth", len(f.vertices) == 4) for f in o.data.polygons]; return add(o, m, False, bevel, 3)
def ball(p, r, m, s=(1, 1, 1), n=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=n // 2, radius=r, location=p); o = last(); o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); bpy.ops.object.shade_smooth(); return add(o, m, False)
def ring(p, R, r, m, rot=(0, 0, 0), n=56, k=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=n, minor_segments=k, location=p, rotation=rot); bpy.ops.object.shade_smooth(); return add(last(), m, False)
def group(name, parts):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True); bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1: bpy.ops.object.join()
    o = last(); o.name = o.data.name = name; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o

# ---- the controller -------------------------------------------------------------------------------------
def body():
    bits = [box((0, .12, 0), (2.1, 1.05, .52), "indigo", .24, seg=6)]
    for s in (-1, 1):
        bits += [ball((s * .98, .10, 0), .66, "indigo", (1, .98, .46)), ball((s * 1.20, -.36, -.05), .47, "indigo", (.86, 1.12, .64)), ball((s * 1.36, -.80, -.12), .36, "indigo", (.84, 1.22, .76))]
    o = group("shell", bits); r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = .028; r.use_smooth_shade = True
    s = o.modifiers.new("s", "SMOOTH"); s.factor = .55; s.iterations = 26; d = o.modifiers.new("d", "DECIMATE"); d.ratio = .22
    bpy.context.view_layer.objects.active = o
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    o.data.materials.clear(); [o.data.materials.append(M[k]) for k in ("indigo", "coral")]
    bm = bmesh.new(); bm.from_mesh(o.data)                                                    # cut a clean line where the grips change colour
    for s in (-1, 1): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, -1.16, 0), plane_no=Vector((-.55 * s, 1, 0)))
    for f in bm.faces: c = f.calc_center_median(); f.smooth = True; f.material_index = 1 if c.y - abs(c.x) * .55 < -1.16 else 0
    bm.to_mesh(o.data); bm.free()
    return o
shell = body(); bpy.context.view_layer.update()
def top(x, y):  # height of the shell's front at (x, y)
    ok, p, n, i = shell.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1))); return p.z if ok else .2
def deco():
    L = []
    lx, ly = -.92, .30; z = top(lx, ly)                                                    # d-pad on the left
    L += [cyl((lx, ly, z - .0), .37, .06, "night", .02, 48), ring((lx, ly, z + .028), .37, .016, "brass")]
    L += [box((lx, ly, z + .075), (.50, .165, .11), "pearl", .035), box((lx, ly, z + .075), (.165, .50, .112), "pearl", .035)]
    for a in range(4): L.append(cyl((lx + math.sin(a * math.pi / 2) * .175, ly + math.cos(a * math.pi / 2) * .175, z + .133), .038, .012, "coral", 0, 3, (0, 0, -a * math.pi / 2 + math.pi / 2)))
    rx, ry = .92, .30; z = top(rx, ry)                                                      # four face buttons
    L += [cyl((rx, ry, z - .0), .40, .06, "night", .02, 48), ring((rx, ry, z + .028), .40, .016, "brass")]
    for a, m in enumerate(("amber", "pink", "lime", "cyan")):
        x, y = rx + math.sin(a * math.pi / 2) * .215, ry + math.cos(a * math.pi / 2) * .215; L += [cyl((x, y, z + .07), .105, .11, m, .035, 32), ring((x, y, z + .034), .112, .012, "night", n=32, k=8)]
    for s in (-1, 1):                                                                         # thumbsticks
        x, y = s * .44, -.24; z = top(x, y); L += [cyl((x, y, z), .29, .06, "night", .02, 48), ring((x, y, z + .03), .285, .024, "brass"), cyl((x, y, z + .09), .10, .2, "night", 0), cyl((x, y, z + .2), .195, .07, "pearl" if s < 0 else "coral", .03, 40), ring((x, y, z + .235), .15, .032, "night"), ball((x, y, z + .215), .12, "night", (1, 1, .2))]
    z = top(0, .34); L += [ring((0, .34, z + .012), .165, .022, "brass"), cyl((0, .34, z + .012), .15, .05, "lamp", .02, 40)]    # home button: a small star that lights the way in
    st = star((0, .34, z + .045), .02, "coral"); L.append(st)
    for s in (-1, 1): L += [box((s * .34, .36, top(s * .34, .36) + .012), (.15, .055, .04), "pearl", .02, (0, 0, s * .28))]
    L += [box((0, .02, top(0, .02) + .004), (.46, .022, .02), "aqua", .008)]
    for s in (-1, 1):                                                                         # bumpers and triggers
        L += [box((s * .90, .655, .05), (.74, .17, .27), "night", .075, (0, 0, -s * .13), 5), box((s * .92, .67, -.17), (.56, .27, .26), "coral", .10, (-.25, 0, -s * .14), 5)]
    return L
def star(p, u, m, depth=None):
    rows = ["....x....", "....x....", "...xxx...", "xxxxxxxxx", ".xxxxxxx.", "..xxxxx..", "..xxxxx..", ".xxx.xxx.", ".xx...xx."]; bits = []
    for j, r in enumerate(rows):
        for i, c in enumerate(r):
            if c == "x": bits.append(box((p[0] + (i - 4) * u, p[1] + (4 - j) * u, p[2]), (u * .96, u * .96, depth or u * .9), m, 0))
    return group("star", bits)
controller = group("controller", [shell] + deco())

# ---- the things around it ---------------------------------------------------------------------------------
PI = math.pi; items = [controller]
def item(name, parts): o = group(name, parts); items.append(o); return o
item("star8", [star((0, 0, 0), .11, "amber", .2)])
def heart():
    rows = [".xx.xx.", "xxxxxxx", "xxxxxxx", ".xxxxx.", "..xxx..", "...x..."]; return [box(((i - 3) * .13, (2.5 - j) * .13, 0), (.125, .125, .2), "pearl" if (i, j) == (1, 1) else "pink", 0) for j, r in enumerate(rows) for i, c in enumerate(r) if c == "x"]
item("heart", heart())
item("cartridge", [box((0, .08, 0), (1.0, .98, .2), "sky", .05), box((0, -.47, 0), (.78, .16, .16), "sky", .02), box((0, .12, .095), (.76, .62, .04), "pearl", .02), box((0, .02, .12), (.68, .16, .02), "teal", 0), box((0, .24, .12), (.68, .28, .02), "coral", 0), cyl((.16, .24, .135), .085, .02, "lamp", 0, 24)]
     + [box((-.2 + i * .1, .11 + (i % 2) * .05, .134), (.1, .1 + (i % 2) * .1, .02), "indigo", 0) for i in range(4)] + [box((-.27 + i * .108, -.535, .075), (.066, .07, .03), "brass", 0) for i in range(6)] + [box((0, .52 - i * .045, .1), (.5, .014, .02), "indigo", 0) for i in range(2)])
item("button", [cyl((0, 0, -.06), .42, .16, "night", .05, 48), ring((0, 0, .03), .36, .03, "brass"), cyl((0, 0, .1), .31, .2, "coral", .07, 48)] + [box((-.07, 0, .21), (.05, .26, .03), "pearl", .01, (0, 0, -.32)), box((.07, 0, .21), (.05, .26, .03), "pearl", .01, (0, 0, .32)), box((0, -.03, .21), (.14, .045, .03), "pearl", .01)])
def gear(m, n=10):
    return [cyl((0, 0, 0), .36, .16, m, .02, 48)] + [box((math.sin(a) * .39, math.cos(a) * .39, 0), (.13, .17, .15), m, .025, (0, 0, -a)) for a in (i / n * 2 * PI for i in range(n))] + [ring((0, 0, .08), .25, .022, "pearl"), cyl((0, 0, .0), .14, .2, "night", .02, 32), cyl((0, 0, .03), .07, .2, "pearl", .02, 24)]
item("gear", gear("brass"))
item("cube", [box((0, 0, 0), (.30, .30, .30), "aqua", .03)] + [box((x * .29 * a + 0, y * .29 * b, z * .29 * c), s, "indigo", .012) for (x, y, z, s, combos) in ((0, 1, 1, (.63, .05, .05), 0), (1, 0, 1, (.05, .63, .05), 0), (1, 1, 0, (.05, .05, .63), 0)) for a, b, c in ({(i if x else 1, j if y else 1, k if z else 1) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)})])
def world():
    P = [cyl((0, -.0, 0), .72, .16, "grass", .05, 14, (-PI / 2, 0, 0)), cyl((0, -.34, 0), .64, .56, "rock", .03, 9, (-PI / 2, 0, 0), .16)]; P[1].rotation_euler = (PI / 2, 0, 0)
    P += [box((-.16, .26, .02), (.36, .34, .34), "pearl", .02), cyl((-.16, .56, .02), .34, .3, "coral", .01, 4, (-PI / 2, PI / 4, 0), .02), box((-.16, .2, .195), (.1, .2, .03), "wood", .01), box((-.04, .33, .195), (.07, .07, .03), "lamp", 0)]
    P += [cyl((.32, .2, .05), .04, .26, "wood", 0, 8, (-PI / 2, 0, 0))] + [cyl((.32, .36 + i * .15, .05), .22 - i * .055, .24, "teal", .01, 8, (-PI / 2, 0, 0), .015) for i in range(3)] + [ball((.1, .1, .42), .07, "rock", n=10), cyl((.42, .09, .36), .16, .04, "cyan", .01, 20, (-PI / 2, 0, 0))]
    return P
item("world", world())
item("hero", [ball((0, .33, 0), .27, "skin"), ball((0, .43, -.05), .285, "night", (1, .84, 1))] + [cyl((math.sin(a) * .16, .64 + (i % 2) * .05, math.cos(a) * .1 - .03), .11, .26, "night", 0, 8, (-PI / 2 + math.cos(a) * .5, 0, -math.sin(a) * .7), .005) for i, a in enumerate((0, 1.3, 2.5, 3.8, 5.1))]
     + [ball((s * .085, .31, .235), .03, "night", n=12) for s in (-1, 1)] + [ring((0, .4, -.02), .29, .022, "pearl", (0, 0, 0), 32, 8)] + [cyl((s * .285, .33, 0), .085, .07, "aqua", .02, 20, (0, PI / 2, 0)) for s in (-1, 1)]
     + [ball((0, -.03, 0), .19, "coral", (1, 1.05, .82)), ring((0, .12, .01), .13, .045, "coral", (PI / 2, 0, 0), 28, 10), box((0, .0, -.19), (.2, .24, .12), "indigo", .04)] + [ball((s * .23, .10, .04), .07, "coral", (1, 1.5, 1), 16) for s in (-1, 1)] + [ball((s * .27, .22, .07), .055, "skin", n=14) for s in (-1, 1)] + [ball((s * .085, -.24, .01), .075, "indigo", (1, 1.35, 1), 14) for s in (-1, 1)] + [ball((s * .09, -.36, .05), .075, "pearl", (.95, .7, 1.4), 14) for s in (-1, 1)])
item("coin", [cyl((0, 0, 0), .3, .08, "brass", .025, 40), ring((0, 0, .035), .235, .02, "amber", n=40, k=8), ring((0, 0, -.035), .235, .02, "amber", n=40, k=8), star((0, 0, .04), .035, "amber", .05)])
item("dpad", [box((0, 0, 0), (.86, .29, .22), "night", .06), box((0, 0, 0), (.29, .86, .222), "night", .06), cyl((0, 0, .1), .1, .04, "aqua", .01, 28)] + [cyl((math.sin(a) * .29, math.cos(a) * .29, .115), .065, .02, "pearl", 0, 3, (0, 0, -a + PI / 2)) for a in (0, PI / 2, PI, -PI / 2)])

bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "entry.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_yup=False, export_animations=False, export_texcoords=False, export_materials="EXPORT")
TRIS = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in items}
for i, o in enumerate(items[1:]): o.location = ((i % 5) * 1.4 - 2.8, -2.2 - (i // 5) * 1.6, 0)          # laid out for anyone opening the file
