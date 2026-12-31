"""The small objects around the controller. Run in Blender with ROOT defined, after 05 and 07; writes the final entry.glb.
Rule for everything here: you can name it from its outline alone, and it has a front, a material change and one small story detail."""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, noise
src = open(os.path.join(ROOT, "tools", "blender", "05_entry_objects.py"), encoding="utf8").read()
sc = bpy.data.scenes["ENTRY_Objects"]; bpy.context.window.scene = sc
exec(src[src.index("lin = lambda"):src.index("# ---- the controller")])                                  # materials, box, cyl, ball, ring, group
PI = math.pi; UP = (-PI / 2, 0, 0); R = random.Random(4)
for k, v in dict(gold=("#ffc62e", .3, 0, .10), goldL=("#ffe98a", .3, 0, .12), goldD=("#c97a12", .4), goldX=("#8a4a10", .5), red=("#ff3b4e", .3, 0, .06), redL=("#ff9aa2", .3), redD=("#b3182f", .4), redX=("#7a1024", .5), moon=("#ffd94a", .35, 0, .10), moonL=("#fff3b0", .35, 0, .1), moonD=("#d99a1e", .45),
                 navy=("#1d2b45", .42), navyL=("#33486e", .36), tealD=("#0f5e68", .42), tealL=("#23a39a", .4), ivory=("#fff0d8", .42), plum=("#5b2f6e", .45), plank=("#8a4f38", .7), plankL=("#b3714a", .7), iron=("#4a5572", .3, .85), cork=("#c08a58", .85),
                 leaf=("#2f9d6a", .75), leafL=("#57c383", .75), pine=("#167068", .75), stone=("#8d86a8", .85), stoneD=("#665e88", .9), roof=("#d9593c", .6), roofD=("#a83c34", .65), glass=("#bff4f2", .06), brew=("#19c8c0", .12, 0, .55), brewL=("#a6fff4", .2, 0, 1.1), gem=("#2fc4d6", .12, 0, .22), gemL=("#9df3f5", .1, 0, .35), gemD=("#1b7fa8", .14, 0, .12), water=("#7fe9f0", .1, 0, .3), glow=("#ffe2a0", .4, 0, 2.6)).items(): M[k] = mat(k, *v)
col = bpy.data.collections.get("Floating objects") or bpy.data.collections.new("Floating objects")
if col.name not in sc.collection.children: sc.collection.children.link(col)
NAMES = ["star", "heart", "moon", "cartridge", "handheld", "potion", "crystal", "chest", "world", "coin"]
for n in NAMES + ["planet", "star8", "button", "gear", "cube", "hero", "shard"]:
    if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
made = []
def item(name, parts):
    parts = [p for q in parts for p in (q if isinstance(q, list) else [q])]; o = group(name, parts); o.location = (0, 0, 0)
    for c in list(o.users_collection): c.objects.unlink(o)
    col.objects.link(o); made.append(o); return o
def mesh(V, F, ms, idx=None, smooth=False):
    me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in V], [], F); o = bpy.data.objects.new("m", me); sc.collection.objects.link(o)
    for m in ms: me.materials.append(M[m])
    if idx: me.polygons.foreach_set("material_index", idx)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons)); me.update(); return o
def curve(p, k=5):
    """A smooth line through every point of a profile, for blown glass and liquid."""
    p = [Vector((*q, 0)) for q in p]; e = [p[0]] + p + [p[-1]]; out = []
    for i in range(len(p) - 1):
        a, b, c, d = e[i:i + 4]
        for j in range(k): t = j / k; v = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); out.append((max(v.x, .001), v.y))
    return out + [(p[-1].x, p[-1].y)]
def soften(o, w, seg=2):
    """Break the razor edges so they catch a line of light."""
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); b.normal_update()
    ed = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle_signed(0) > .35]
    bmesh.ops.bevel(b, geom=ed, offset=w, segments=seg, profile=.5, affect="EDGES", clamp_overlap=True, material=-1); b.normal_update()
    bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); b.to_mesh(o.data); b.free(); o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(38))
def lathe(prof, m, n=40, at=(0, 0, 0), smooth=True, squash=1):
    V = [(math.cos(i / n * 2 * PI) * r + at[0], y + at[1], math.sin(i / n * 2 * PI) * r * squash + at[2]) for r, y in prof for i in range(n)]
    F = [(k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n, k * n + (i + 1) % n) for k in range(len(prof) - 1) for i in range(n)]
    o = mesh(V, F, [m], smooth=smooth); return o

# ---- pixel sculptures: layered voxels, each layer its own outline, shaded by hand like sprite art ----------
def voxels(rows, u, depth, mats, light):
    """rows: '#' solid. Front and back layers are inset by one pixel, which gives the chunky stepped edge."""
    H, W = len(rows), max(map(len, rows)); S = {(i, H - 1 - j) for j, r in enumerate(rows) for i, c in enumerate(r) if c != "."}
    inner = {c for c in S if all((c[0] + a, c[1] + b) in S for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))}; vox = {}
    for k in range(depth):
        lay = inner if depth > 2 and k in (0, depth - 1) else S
        for x, y in lay: vox[x, y, k] = (2 if (x, y) not in inner and not (0 < k < depth - 1) else 0)
    V, F, I = [], [], []; e = .5 * .955
    for (x, y, k) in vox:
        edge = (x, y) not in inner; lo = sum((x + a, y + b) not in S for a, b in ((1, 0), (0, -1), (1, -1))); hi = sum((x + a, y + b) not in S for a, b in ((-1, 0), (0, 1), (-1, 1)))
        shade = 1 if (x, y) in light else (3 if lo and not hi else 2) if edge else 2 if (x + 1, y) not in inner or (x, y - 1) not in inner else 0
        c = Vector(((x - (W - 1) / 2) * u, (y - (H - 1) / 2) * u, (k - (depth - 1) / 2) * u))
        for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            if (x + d[0], y + d[1], k + d[2]) in vox: continue
            n = Vector(d); a = Vector((0, 1, 0)) if abs(d[1]) < .5 else Vector((0, 0, 1)); b_ = n.cross(a); q = len(V)
            V += [c + (n * .5 + (a * s + b_ * t) * .5) * u for s, t in ((-1, -1), (-1, 1), (1, 1), (1, -1))]; F.append((q, q + 1, q + 2, q + 3)[::-1] if (V[q + 1] - V[q]).cross(V[q + 2] - V[q]).dot(n) < 0 else (q, q + 1, q + 2, q + 3)); I.append((3 if d[1] < 0 or d[0] > 0 else 2) if edge and d[2] == 0 else (2 if lo and not hi else 0) if edge and shade != 1 else shade)
    return mesh(V, F, mats, I)
item("star", [voxels(["......##......", "......##......", ".....####.....", ".....####.....", "####.####.####", ".############.", "..##########..", "...########...", "...########...", "..##########..", "..####..####..", ".####....####.", ".##........##."], .078, 5, ["gold", "goldL", "goldD", "goldX"], {(5, 8), (6, 9), (5, 7), (4, 7), (6, 10), (6, 8), (4, 6)})])
item("heart", [voxels(["..###...###..", ".#####.#####.", "#############", "#############", "#############", ".###########.", "..#########..", "...#######...", "....#####....", ".....###.....", "......#......"], .078, 5, ["red", "redL", "redD", "redX"], {(2, 8), (3, 8), (2, 7), (2, 9), (3, 9)})])
item("moon", [voxels([".....#####....", "...######.....", "..#####.......", ".#####........", ".####.........", "#####.........", "#####.........", "#####........#", ".#####......##", ".######...###.", "..##########..", "...########...", ".....####....."], .074, 5, ["moon", "moonL", "moonD", "goldX"], {(2, 8), (2, 7), (2, 6), (2, 5), (3, 9), (4, 10)})]
     + [voxels([".#.", "###", ".#."], .05, 2, ["ivory", "ivory", "goldL", "goldD"], set())]); bpy.context.view_layer.update()

# ---- cartridge: ribbed grip, recessed label with a layered landscape, exposed contacts ----------------------
def cartridge():
    P = [box((0, .06, 0), (1.04, 1.08, .20), "navy", .05), box((0, -.52, 0), (.80, .14, .13), "navyL", .02)]
    P += [box((s * .49, .06, 0), (.07, .92, .225), "navyL", .02) for s in (-1, 1)] + [box((0, .53 - i * .042, .098), (.60, .020, .022), "navyL", .006) for i in range(4)]
    P += [box((0, .02, .096), (.84, .64, .03), "brass", .02), box((0, .02, .106), (.80, .60, .03), "ivory", .012)]
    z = .124; P += [box((0, .055, z), (.72, .46, .01), "plum", 0), box((0, .17, z + .004), (.72, .23, .008), "coral", 0), box((0, .245, z + .006), (.72, .08, .008), "amber", 0), cyl((.17, .115, z + .010), .085, .014, "glow", 0, 28)]
    def hill(pts, m, zz): return mesh([Vector((x, y, zz)) for x, y in pts] + [Vector((x, -.172, zz)) for x, _ in pts], [(i, i + len(pts), i + len(pts) + 1, i + 1) for i in range(len(pts) - 1)], [m])
    P += [hill([(-.36, .02), (-.25, .13), (-.18, .07), (-.06, .17), (.06, .04), (.16, .08), (.26, .02), (.36, .07)], "plum", z + .020), hill([(-.36, -.04), (-.2, .02), (-.05, -.05), (.12, -.01), (.25, -.06), (.36, -.03)], "tealD", z + .028), hill([(-.36, -.12), (-.1, -.08), (.1, -.13), (.36, -.09)], "tealL", z + .036)]
    P += [box((-.14, .03, z + .034), (.050, .15, .012), "navy", 0), cyl((-.14, .125, z + .034), .046, .05, "roof", 0, 4, (-PI / 2, PI / 4, 0), .004), box((-.14, .06, z + .042), (.018, .026, .008), "glow", 0)]
    P += [box((-.20, -.235, z), (.32, .030, .008), "navy", 0), box((-.27, -.275, z), (.18, .016, .008), "roof", 0), cyl((.30, -.245, z), .034, .010, "roof", 0, 20)]
    P += [box((-.33 + i * .083, -.56, .052), (.050, .11, .034), "brass", .006) for i in range(9)] + [cyl((s * .43, -.40, .102), .030, .014, "iron", .004, 14) for s in (-1, 1)] + [mesh([(-.05, -.355, .112), (.05, -.355, .112), (0, -.415, .112)], [(2, 1, 0)], ["roof"])]
    return P
item("cartridge", cartridge())

# ---- handheld: a pocket console with a level running on it --------------------------------------------------
def handheld():
    P = [box((0, 0, 0), (.80, 1.24, .19), "tealL", .07, seg=5), box((0, 0, -.045), (.815, 1.255, .07), "tealD", .035), box((0, .25, .088), (.68, .58, .04), "navy", .03, seg=4)]
    z = .112; P += [box((0, .27, z), (.50, .40, .010), "sky", 0), box((0, .20, z + .003), (.50, .26, .010), "coral", 0)]
    u = .033; art = [".....gg........", "....gggg.......", "..........y....", "...............", ".......www.....", "..r............", "..n.......gggg.", "ggggggg...dddd.", "ddddddd...dddd."]
    mp = dict(g="leafL", d="plank", y="gold", w="ivory", r="roof", n="navy"); P += [box(((i - 7) * u, .27 + (4 - j) * u, z + .010), (u, u, .012), mp[c], 0) for j, r in enumerate(art) for i, c in enumerate(r) if c in mp]
    P += [box((-.20, -.22, .10), (.235, .080, .07), "navy", .018), box((-.20, -.22, .10), (.080, .235, .07), "navy", .018), cyl((-.20, -.22, .136), .024, .01, "navyL", 0, 16)]
    P += [cyl((.13, -.27, .10), .067, .07, "roof", .02, 28), cyl((.28, -.19, .10), .067, .07, "roof", .02, 28), ring((.13, -.27, .094), .074, .008, "tealD"), ring((.28, -.19, .094), .074, .008, "tealD")]
    P += [box((x, -.435, .096), (.12, .034, .03), "navy", .012, (0, 0, .42)) for x in (-.13, .05)] + [box((.18 + i * .046, -.49 + i * .010, .094), (.016, .13, .02), "tealD", .006, (0, 0, -.42)) for i in range(4)]
    return P + [cyl((-.29, .27, .110), .013, .012, "glow", 0, 14), box((.20, .60, -.10), (.24, .09, .05), "navyL", .015), cyl((.36, .52, -.02), .02, .5, "iron", .005, 12, UP), box((-.42, .22, 0), (.03, .16, .07), "navy", .01)]
item("handheld", handheld())

# ---- potion: thick glass, a glowing brew, wax, cord and a tag -------------------------------------------------
def potion():
    P = [lathe(curve([(.001, -.44), (.20, -.45), (.33, -.40), (.415, -.26), (.42, -.10), (.34, .08), (.20, .20), (.135, .27), (.13, .44), (.17, .47), (.175, .53), (.13, .55), (.10, .54)]), "glass", 48)]
    P += [lathe(curve([(.001, -.405), (.19, -.41), (.30, -.365), (.375, -.25), (.38, -.10), (.345, -.01)]) + [(.001, .0)], "brew", 48), lathe([(.345, -.012), (.20, .010), (.001, .004)], "brewL", 48)]
    P += [ball(p, r, "brewL", n=12) for p, r in (((.12, -.12, .22), .035), ((-.16, -.22, .20), .045), ((.02, .06, .1), .025), ((-.06, .12, .04), .018), ((.2, -.28, .16), .025), ((-.04, -.05, .30), .02))]
    P += [cyl((0, .58, 0), .115, .22, "cork", .02, 20, UP, .13), lathe([(.18, .50), (.185, .54), (.15, .60), (.148, .585)], "roofD", 24), cyl((.10, .47, .13), .022, .14, "roofD", .008, 10, UP, .03)]
    P += [ring((0, .27 + i * .030, 0), .143, .017, "cork", UP, 32, 8) for i in range(3)] + [box((.17, .10, .30), (.17, .24, .014), "ivory", .02, (-.34, .30, .16)), cyl((.155, .175, .295), .016, .02, "brass", 0, 12, (-.34, .3, 0)), box((.17, .085, .312), (.09, .014, .008), "navy", 0, (-.34, .30, .16)), box((.175, .05, .325), (.06, .014, .008), "navy", 0, (-.34, .30, .16))]
    return P
item("potion", potion())

# ---- crystal cluster: hexagonal, off-centre tips, growing out of rock -----------------------------------------
def prism(p, h, r, tilt, m=("gem", "gemL", "gemD")):
    q = Matrix.Rotation(tilt[0], 3, "X") @ Matrix.Rotation(tilt[1], 3, "Z") @ Matrix.Rotation(R.random() * 2, 3, "Y"); rr = [r * R.uniform(.82, 1.12) for _ in range(6)]; tip = Vector((r * R.uniform(-.3, .3), h, r * R.uniform(-.3, .3)))
    ringv = lambda k, y: [Vector((math.cos(i * PI / 3) * rr[i] * k, y + (R.uniform(-.05, .05) * h if y > .3 * h else 0), math.sin(i * PI / 3) * rr[i] * k)) for i in range(6)]
    V = ringv(.78, 0) + ringv(1, h * .72) + ringv(.55, h * .90) + [tip]; F = [(k * 6 + i, (k + 1) * 6 + i, (k + 1) * 6 + (i + 1) % 6, k * 6 + (i + 1) % 6) for k in (0, 1) for i in range(6)] + [(12 + i, 18, 12 + (i + 1) % 6) for i in range(6)]
    return mesh([q @ v + Vector(p) for v in V], F, m, [i % 3 for i in range(6)] + [(i + 1) % 3 for i in range(6)] + [1 if i % 2 else 0 for i in range(6)])
def rock(p, r, m="stone", sy=.6, seed=0, det=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=det, radius=r, location=(0, 0, 0)); o = last(); o.data.materials.append(M[m])
    for v in o.data.vertices: n = v.co.normalized(); k = 1 + .34 * noise.cell(n * 1.7 + Vector((seed, 2, 5))) * .5 + .16 * noise.noise(n * 3 + Vector((seed, 0, 0))); v.co = Vector((n.x, n.y * sy, n.z)) * r * k
    o.location = p; return o
item("crystal", [rock((0, -.36, 0), .36, "stoneD", .5, 3), rock((.26, -.36, .12), .16, "stone", .6, 5, 2), rock((-.28, -.35, .10), .14, "stone", .6, 8, 2), prism((0, -.36, 0), 1.05, .155, (.04, -.05)), prism((.12, -.36, .08), .72, .115, (.16, -.42)), prism((-.13, -.36, .07), .80, .12, (.10, .36)), prism((.02, -.38, .16), .46, .09, (.55, .10)), prism((.24, -.38, -.04), .44, .08, (-.1, -.78)), prism((-.25, -.38, -.02), .42, .075, (.05, .82)), prism((.0, -.36, -.13), .62, .10, (-.38, .08))])

# ---- treasure chest: planks, iron straps, lid ajar over something bright --------------------------------------
def chest():
    W, H, D = 1.0, .42, .66; P = [box((0, -.30 + (i - 1) * .135 + .05, 0), (W, .128, D), ["plank", "plankL", "plank"][i], .018) for i in range(3)] + [box((0, -.03, 0), (W * .9, .03, D * .86), "gold", 0)]
    for x in (-.36, .36): P += [box((x, -.25, 0), (.11, H + .03, D + .035), "iron", .014)] + [cyl((x, y, D / 2 + .02), .018, .02, "brass", .004, 10) for y in (-.40, -.25, -.10)]
    P += [box((s * .5, -.25, s2 * .32), (.05, H + .03, .07), "iron", .012) for s in (-1, 1) for s2 in (-1, 1)]
    lid = []; n = 7
    for i in range(n): a = PI * (i + .5) / n; lid.append(box((0, math.sin(a) * .29, -math.cos(a) * .31), (W, .06, .165), ["plankL", "plank"][i % 2], .014, (PI / 2 - a + PI / 2 * 0, 0, 0)))
    for o in lid: o.rotation_euler = (-(PI / 2 - math.atan2(o.location.y, -o.location.z)) if False else math.atan2(o.location.z, o.location.y), 0, 0)
    for x in (-.36, .36):
        V = []; F = []; m = 18
        for i in range(m + 1): a = PI * i / m; V += [Vector((x + s * .055, math.sin(a) * r, -math.cos(a) * r * 1.06)) for s, r in ((-1, .30), (-1, .345), (1, .345), (1, .30))]
        for i in range(m): F += [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for j in range(3)]
        lid.append(mesh(V, F, ["iron"], smooth=False))
    for s in (-1, 1): lid.append(mesh([Vector((s * W * .485, 0, 0))] + [Vector((s * W * .485, math.sin(PI * i / 16) * .29, -math.cos(PI * i / 16) * .31)) for i in range(17)], [(0, i + 1, i + 2) for i in range(16)], ["plank"]))
    lid.append(box((0, .01, .335), (.20, .15, .045), "brass", .02)); lid.append(box((0, -.07, .345), (.07, .08, .03), "brass", .012))
    hinge = Vector((0, -.02, -D / 2)); T = Matrix.Translation(hinge) @ Matrix.Rotation(-.52, 4, "X") @ Matrix.Translation(-hinge) @ Matrix.Translation(Vector((0, .0, 0)))
    bpy.context.view_layer.update()
    for o in lid: o.matrix_world = T @ o.matrix_world
    P += [box((0, -.16, D / 2 + .018), (.17, .17, .04), "brass", .02), cyl((0, -.145, D / 2 + .042), .022, .012, "navy", 0, 14), box((0, -.185, D / 2 + .042), (.018, .05, .012), "navy", 0)]
    return P + lid + [cyl((x, -.005 + abs(x) * .1, z), .075, .024, "gold", .006, 20, (-PI / 2 + t, 0, t)) for x, z, t in ((-.2, .12, .5), (-.05, .2, -.4), (.13, .1, .3), (.24, .18, -.6), (.02, .02, .8), (-.28, -.02, .2))]
item("chest", chest())

# ---- a pocket of the world: cottage, pines, stream and lantern on a torn-off piece of ground --------------------
def world():
    n = 40; V, F, I = [], [], []; prof = [(.74, .02), (.76, -.03), (.70, -.10), (.60, -.20), (.47, -.36), (.33, -.54), (.17, -.74), (.03, -.92)]
    for k, (r, y) in enumerate(prof):
        for i in range(n): a = i / n * 2 * PI; j = 1 + .10 * noise.noise(Vector((math.cos(a) * 1.4, y * 3, math.sin(a) * 1.4))) + (.12 * noise.cell(Vector((math.cos(a) * 3, y * 4, math.sin(a) * 3))) if k > 2 else 0); V.append(Vector((math.cos(a) * r * j, y + (.04 * math.sin(a * 5) if k == 2 else 0), math.sin(a) * r * j)))
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(prof) - 1) for i in range(n)]; I = [0] * n + [1] * n + [2 + (noise.noise(Vector((i * .55, k * .5, 3))) < .05) for k in range(2, len(prof) - 1) for i in range(n)]
    V.append(Vector((0, .07, 0))); F += [(i, len(V) - 1, (i + 1) % n) for i in range(n)]; I += [0] * n; P = [mesh(V, F, ["leafL", "leaf", "stone", "stoneD"], I)]
    x, z = -.20, -.08; P += [box((x, .24, z), (.46, .36, .38), "ivory", .015), box((x, .075, z), (.50, .07, .42), "stone", .015)]
    P += [box((x + sx * .225, .24, z + sz * .185), (.045, .37, .045), "plank", .008) for sx in (-1, 1) for sz in (-1, 1)] + [box((x, .41, z + .19), (.48, .04, .04), "plank", .006), box((x + .13, .24, z + .192), (.03, .34, .02), "plank", 0), box((x - .12, .18, z + .195), (.12, .22, .025), "tealD", .01), cyl((x - .085, .18, z + .212), .010, .012, "brass", 0, 10), box((x + .02, .27, z + .195), (.11, .11, .02), "glow", 0), box((x + .02, .27, z + .205), (.012, .11, .014), "plank", 0), box((x + .02, .27, z + .205), (.11, .012, .014), "plank", 0)]
    for s in (-1, 1):
        for r in range(5):
            for c in range(6): t = (r + .5) / 5; P.append(box((x + (c - 2.5) * .098 + (r % 2) * .02, .41 + (1 - t) * .27 + .02, z + s * (.02 + t * .245)), (.092, .022, .085), ["roof", "roofD", "roof"][(c * 7 + r * 3) % 3], .006, (s * .82, 0, R.uniform(-.03, .03)), 2))
    P += [box((x, .71, z), (.60, .035, .05), "plank", .01)] + [mesh([Vector((x + s * .235, .42, z - .19)), Vector((x + s * .235, .42, z + .19)), Vector((x + s * .235, .68, z))], [(0, 1, 2) if s > 0 else (2, 1, 0)], ["ivory"]) for s in (-1, 1)] + [box((x + .15, .67, z - .10), (.09, .24, .09), "stone", .012), box((x + .15, .80, z - .10), (.12, .03, .12), "stoneD", .008)]
    for tx, tz, h in ((.38, -.22, .62), (.55, .06, .42), (-.55, -.28, .46)): P += [cyl((tx, .10, tz), .026, .14, "plank", 0, 8, UP)] + [lathe([(.001, y1), (w, y0), (w * .5, y0 + .02), (.001, y0 + .03)], ["pine", "leaf", "pine", "leafL"][i], 9, (tx, .12, tz), False) for i in range(4) for w, y0, y1 in (((.19 - i * .042) * (h / .55), i * h * .21, i * h * .21 + h * .40),)]
    P += [box((x - .12 + i * .035 + (i % 2) * .02, .052 - i * .004, z + .28 + i * .085), (.10, .018, .06), "stone", .012, (0, R.uniform(-.3, .3), 0)) for i in range(4)]
    P += [mesh([Vector((a + s * w, y, b)) for a, b, y, w in ((.12, -.45, .066, .05), (.20, -.10, .072, .06), (.24, .30, .066, .07), (.26, .66, .044, .075), (.265, .745, -.02, .075), (.27, .76, -.30, .060), (.27, .74, -.52, .035)) for s in (-1, 1)], [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(6)], ["water"], smooth=True)]
    P += [cyl((.02, .17, .36), .012, .26, "plank", 0, 8, UP), box((.05, .29, .36), (.08, .014, .014), "plank", 0), box((.085, .245, .36), (.045, .06, .045), "glow", .008), box((.085, .282, .36), (.06, .014, .06), "iron", .004)] + [rock((a, .06, b), r, "stone", .7, i, 2) for i, (a, b, r) in enumerate(((.45, .36, .06), (.38, .44, .04), (-.50, .30, .055), (.08, -.52, .05)))]
    return P + [ball((a, .075, b), .018, m, n=8) for a, b, m in ((-.48, .10, "roof"), (-.42, .42, "gold"), (-.30, .52, "roof"), (.52, .24, "gold"), (-.6, .06, "gold"), (-.05, .56, "ivory"))]
item("world", world())
item("coin", [cyl((0, 0, 0), .34, .085, "gold", .018, 48)] + [box((math.cos(i / 40 * 2 * PI) * .338, math.sin(i / 40 * 2 * PI) * .338, 0), (.016, .020, .06), "goldD", 0, (0, 0, i / 40 * 2 * PI)) for i in range(40)] + [ring((0, 0, s * .040), .285, .020, "goldL", n=48, k=8) for s in (-1, 1)] + [voxels(["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", "..#####..", ".###.###.", ".#.....#."], .044, 4, ["goldD", "goldL", "goldD", "goldX"], set())])

for o, w in ((made[0], .010), (made[1], .010), (made[2], .009), (made[6], .009)): soften(o, w)
for o in made:
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5) if o.name in ("cartridge",) else None; b.to_mesh(o.data); b.free()
keep = [o for o in sc.objects if o.type == "MESH" and (not o.users_collection or o.users_collection[0].name != "Studio")]; stash = {o.name: o.location.copy() for o in keep}
bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in keep]
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, "blender-projects", "_export", "entry.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_yup=False, export_animations=False, export_texcoords=False, export_materials="EXPORT")
TRIS = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in keep}
for i, n in enumerate(NAMES): bpy.data.objects[n].location = ((i % 4) * 1.5 - 2.25, -2.5 - (i // 4) * 1.6, 0)     # laid out for anyone opening the file
