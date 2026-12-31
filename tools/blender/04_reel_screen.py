"""The open-air cinema for the Gameplay Reel: modelled, painted, light-baked and exported from Blender. Needs ROOT.
Local axes: x right, y back, z up; the screen faces -y. Writes _export/reel.glb and src/world/generated/reel.json."""
import bpy, bmesh, math, random, json, os
from mathutils import Matrix, Vector, Euler
from mathutils.bvhtree import BVHTree

rnd = random.Random(26); X, Y, Z, YAW = 7.0, -20.0, 1.1, -.34      # web coordinates (x, z, height, yaw)
STONE, WOOD, ROOF, SMOOTH = 0.0, .25, .5, .75
def lin(h): return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]
V, F, FC, FM, FG = [], [], [], [], []      # vertices, faces, face colour, material id, glow

def add(bm, M, col, mat, glow=False, vary=.09):
    base = len(V); c = lin(col); k = 1 + rnd.uniform(-vary, vary); bm.normal_update()
    V.extend(M @ v.co for v in bm.verts); bm.verts.index_update()
    for f in bm.faces: F.append([base + v.index for v in f.verts]); FC.append([min(1, q * k) for q in c]); FM.append(mat); FG.append(glow)
    bm.free()
def T(p, r=(0, 0, 0)): return Matrix.Translation(p) @ Euler(r).to_matrix().to_4x4()
def block(p, s, col, mat=WOOD, r=(0, 0, 0), bev=.035, jit=.008, glow=False, cuts=0, bend=0, vary=.09):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    if cuts:
        ax = max(range(3), key=lambda i: s[i]); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co)[ax]) > .5], cuts=cuts)
    for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    if bend:
        ax = max(range(3), key=lambda i: s[i])
        for v in bm.verts: t = v.co[ax] / s[ax] * 2; v.co[(ax + 2) % 3 if ax == 0 else 0] += bend * (1 - t * t)
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .6], offset=min(bev, min(s) * .3), segments=1, affect="EDGES")
    for v in bm.verts: v.co += Vector([rnd.uniform(-jit, jit) for _ in range(3)])
    add(bm, T(p, r), col, mat, glow, vary)
def disc(p, rad, depth, col, mat=SMOOTH, r=(math.pi / 2, 0, 0), n=18, glow=False, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=rad, radius2=rad if r2 is None else r2, depth=depth); add(bm, T(p, r), col, mat, glow, .03)
def ball(p, rad, col, glow=False):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rad); add(bm, T(p), col, SMOOTH, glow, 0)

# plinth: big worn stones, then a deck of uneven planks
for i in range(9):
    w = 6.9 / 9; block((-3.45 + w * (i + .5), -.98, -.28), (w - .03, .5, .92), rnd.choice(["#a08fae", "#c6a09e", "#8d7391"]), STONE, bev=.06, jit=.02)
for s in (-1, 1): 
    for j in range(3): block((s * 3.28, -.45 + j * .58, -.28), (.46, .55, .92), rnd.choice(["#a08fae", "#c6a09e"]), STONE, bev=.06, jit=.02)
block((0, .1, -.32), (6.3, 1.7, .9), "#54466f", STONE)
for i in range(12):
    w = 6.8 / 12; block((-3.4 + w * (i + .5), -.1, .19), (w - .025, 2.12 + rnd.uniform(-.1, .1), .09), rnd.choice(["#c98752", "#8a4f38", "#b8734a"]), WOOD, bev=.02)
# posts, braces, lintel
for s in (-1, 1):
    block((s * 3.02, .12, 2.3), (.36, .36, 4.4), "#a33c35", WOOD, cuts=5, bend=-.05 * s, bev=.05); block((s * 3.02, .12, .36), (.56, .56, .34), "#a08fae", STONE, bev=.07)
    block((s * 2.62, .1, 4.02), (.16, .16, 1.15), "#c98752", WOOD, (0, s * -.78, 0)); block((s * 3.02, .62, 1.6), (.2, .2, 3.1), "#4a2b3c", WOOD, (-.3, 0, 0))
block((0, .12, 4.36), (7.2, .36, .34), "#c98752", WOOD, cuts=8, bend=.10, bev=.05)
# screen: dark backing, chunky frame; the picture plane is added by the website
block((0, .16, 2.36), (5.3, .14, 3.06), "#241b3f", SMOOTH, bev=.02, jit=0)
for s in (-1, 1): block((s * 2.66, .04, 2.36), (.2, .26, 3.3), "#4a2b3c", WOOD, cuts=3)
for z in (.76, 3.95): block((0, .04, z), (5.5, .28, .2), "#4a2b3c", WOOD, cuts=6)
# marquee bulbs
bulbs = [(-2.66 + 5.32 * i / 14, z) for i in range(15) for z in (.76, 3.95)] + [(s * 2.66, .76 + 3.19 * i / 9) for i in range(1, 9) for s in (-1, 1)]
for i, (x, z) in enumerate(bulbs): ball((x, -.14, z), .058, "#ffc46b" if i % 3 else "#ff7a30", True)
# velvet curtains gathered at each side
for s in (-1, 1):
    for i in range(5): block((s * (2.42 - i * .1), -.02 - .035 * (i % 2), 2.36), (.115, .1, 3.0), "#d8443f" if i % 2 else "#9a2648", SMOOTH, bev=.03, cuts=4, jit=.012)
    ball((s * 2.26, -.12, 1.62), .075, "#d99a4a")
# swept roof: courses of slate over a curved profile, with upturned ends
for side in (-1, 1):
    for row in range(5):
        t = row / 4
        for i in range(17):
            u = i / 16 * 2 - 1; x = u * (3.95 - t * .35); lift = .34 * abs(u) ** 3; y = side * (1.16 - t * .98); z = 4.62 + .92 * t ** .8 + lift * (1 - t * .5)
            block((x, .12 + y, z), (.46, .40, .055), rnd.choice(["#5a5c93", "#3b3c70", "#8b5f93", "#5a5c93"]), ROOF, (-side * (.80 - .22 * t), -.30 * u * abs(u), rnd.uniform(-.03, .03)), bev=.015, jit=.01, vary=.16)
for side in (-1, 1): block((0, .12 + side * .66, 4.96), (7.0, 1.36, .07), "#4a2b3c", WOOD, (-side * .72, 0, 0), cuts=6, bend=-.12)   # boards under the slates
for s in (-1, 1): block((s * 2.9, .12, 4.92), (.2, .2, 1.0), "#8a4f38", WOOD)
for i in range(9):
    u = i / 8 * 2 - 1; block((u * 3.45, .12, 5.60 + .34 * abs(u) ** 3), (.9, .24, .2), "#c98752", WOOD, (0, -.30 * u * abs(u), 0), bev=.05)
# two film reels as the crest, joined by a strip of film
for s, R in ((-1, .74), (1, .6)):
    cx, cz = s * .78, 6.05 + R * .55
    disc((cx, .12, cz), R, .13, "#d99a4a", n=26); disc((cx, .04, cz), R * .9, .05, "#8a4f38", n=26); disc((cx, .0, cz), R * .2, .09, "#ffe6c4", n=14)
    for q in range(5): a = q * math.tau / 5 + .3; disc((cx + math.cos(a) * R * .55, .0, cz + math.sin(a) * R * .55), R * .19, .05, "#241b3f", n=14); disc((cx + math.cos(a) * R * .55, -.028, cz + math.sin(a) * R * .55), R * .12, .03, "#45e6ee", n=12, glow=True)
# hanging lanterns
lamps = []
for s in (-1, 1):
    p = Vector((s * 3.45, -.35, 3.55)); block(p + Vector((0, .2, .62)), (.07, .62, .07), "#4a2b3c", WOOD); block(p + Vector((0, 0, .42)), (.03, .03, .36), "#47496f", SMOOTH, bev=0)
    disc(p + Vector((0, 0, .24)), .21, .14, "#47496f", r=(0, 0, 0), n=6, r2=.05); disc(p, .13, .34, "#ffc46b", r=(0, 0, 0), n=6, glow=True); disc(p - Vector((0, 0, .2)), .17, .06, "#47496f", r=(0, 0, 0), n=6)
    for q in range(6): a = q * math.tau / 6 + .52; block(p + Vector((math.cos(a) * .145, math.sin(a) * .145, 0)), (.025, .025, .38), "#47496f", SMOOTH, bev=0)
    lamps.append((p, Vector((1, .434, .074)), 1.1, 6.0))
lamps += [(Vector((0, -.7, 3.7)), Vector((1, .55, .25)), .7, 5.0), (Vector((0, -.8, .9)), Vector((1, .5, .3)), .5, 4.0)]
# front-row benches
for s in (-1, 1):
    c, r = Vector((s * 1.75, -4.4, 0)), s * .16
    for d in (-.09, .13): block(c + Vector((0, d, .47)), (1.9, .19, .08), "#c98752", WOOD, (0, 0, r), cuts=3)
    for e in (-.7, .7): block(c + Vector((e, e * r, .1)), (.18, .36, .72), "#a08fae", STONE, (0, 0, r))

# ---- one mesh, with occlusion and lamplight baked per vertex ----------------------------------------------
old = bpy.data.objects.get("PRJ_ReelCinema")
if old: bpy.data.meshes.remove(old.data)
for i in range(len(F)): pass
nv, nf = [], []                                     # split per face so shading stays crisp
for f in F: nf.append(list(range(len(nv), len(nv) + len(f)))); nv.extend(V[i] for i in f)
me = bpy.data.meshes.new("PRJ_ReelCinema"); me.from_pydata(nv, [], nf); me.update()
me.materials.append(bpy.data.materials["M_PaintedSurface"]); me.materials.append(bpy.data.materials["M_WindowGlow"])
tree = BVHTree.FromPolygons(V, F); dirs = []
for i in range(26): z = 1 - (i + .5) / 13; r = math.sqrt(1 - z * z); dirs.append(Vector((math.cos(i * 2.399963) * r, math.sin(i * 2.399963) * r, z)))
col = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER"); li = me.attributes.new("_LIGHT", "BYTE_COLOR", "POINT"); uv = me.uv_layers.new(name="UVMap")
for p in me.polygons:
    p.material_index = 1 if FG[p.index] else 0; n = p.normal; c = FC[p.index]
    a = max(range(3), key=lambda i: abs(n[i])); ua, va = ((1, 2), (0, 2), (0, 1))[a]
    for lp in p.loop_indices:
        vi = me.loops[lp].vertex_index; q = me.vertices[vi].co; o = q + n * .05 + (p.center - q) * .08; occ = tot = 0; L = Vector((0, 0, 0))
        if not FG[p.index]:
            for d in dirs:
                w = d.dot(n)
                if w < .08: continue
                tot += w; h = tree.ray_cast(o, d, 2.0)
                if h[0]: occ += w * (1 - (h[3] / 2.0) ** 1.5)
                elif d.z < 0 and o.z + d.z * 2 < 0: occ += w * .35
            for lp_, lc, pw, reach in lamps:
                d = lp_ - o; D = d.length
                if D > reach: continue
                nd = max(0, d.normalized().dot(n) * .75 + .25); hit = tree.ray_cast(o, d.normalized(), D - .3) if D > .5 else (None,)
                L += lc * ((1 - D / reach) ** 2 * nd * pw * (1 + .9 / (.5 + D * D)) * (.25 if hit[0] else 1))
        ao = max(0, 1 - occ / tot * 1.15) ** 1.1 if tot else 1
        col.data[lp].color = [math.sqrt(v) for v in c] + [ao]; li.data[vi].color = [min(1, math.sqrt(v / 4)) for v in L] + [FM[p.index]]
        uv.data[lp].uv = ((q[ua] + 16) / 64, 1 - (q[va] + 16) / 64)
ob = bpy.data.objects.new("PRJ_ReelCinema", me); bpy.data.collections["10_PORTFOLIO_OBJECTS"].objects.link(ob); me.color_attributes.active_color = col
bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, "blender-projects", "_export", "reel.glb"), export_format="GLB", use_selection=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False)
ob.location = (X, -Y, Z); ob.rotation_euler = (0, 0, YAW)

# ---- what the website needs to know: lamps, colliders, screen and prompt position ---------------------------
cs, sn = math.cos(YAW), math.sin(YAW); r3 = lambda v: round(v, 3)
def web(x, y, z): lx, lz = x, -y; return [r3(X + lx * cs + lz * sn), r3(Z + z), r3(Y - lx * sn + lz * cs)]
def boxc(x, y, w, d, z0, z1, a=0): p = web(x, y, 0); return {"t": "b", "x": p[0], "z": p[2], "hw": w / 2, "hd": d / 2, "a": r3(YAW + a), "y0": r3(Z + z0), "y1": r3(Z + z1)}
json.dump({"lights": [{"p": web(*p), "c": [r3(v) for v in c], "power": pw, "reach": rc} for p, c, pw, rc in lamps],
           "colliders": [boxc(0, -.1, 6.9, 2.2, -.8, .24), boxc(0, .14, 6.3, .5, -.8, 5.4), boxc(-1.75, -4.4, 1.9, .45, -.6, .51, -.16), boxc(1.75, -4.4, 1.9, .45, -.6, .51, .16)],
           "anchors": {"reel": {"p": web(0, -2.6, 1.2), "yaw": YAW, "r": 3.1}}, "signs": [], "place": {"x": X, "y": Z, "z": Y, "yaw": YAW}, "screen": {"p": [0, 2.36, -.075], "w": 5.12, "h": 2.88}},
          open(os.path.join(ROOT, "src", "world", "generated", "reel.json"), "w"))
print("reel faces", len(F))
