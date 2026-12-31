"""Builds the organised SIMANT_EXE scene in the open Blender file from blender-projects/_import.
Run inside Blender: ROOT = r"...simant-exe"; exec(open(ROOT + "/tools/blender/01_build_scene.py").read())"""
import bpy, json, math, os, random
from mathutils import Matrix, Vector

IMP = os.path.join(ROOT, "blender-projects", "_import")
layout = json.load(open(os.path.join(IMP, "layout.json"), encoding="utf8"))
C = Matrix.Rotation(math.radians(90), 4, "X")          # glTF Y-up -> Blender Z-up
b = lambda x, y, z: Vector((x, -z, y))

# ---- collections -------------------------------------------------------------------------------------
NAMES = ["01_WORLD_ENVIRONMENT", "02_TERRAIN", "03_BUILDINGS", "04_VEGETATION", "05_ENVIRONMENT_PROPS", "06_PLAYER_CHARACTER",
         "07_ANIMATIONS_AND_RIG", "08_LIGHTING", "09_CAMERAS", "10_PORTFOLIO_OBJECTS", "11_EXPORT_ASSETS"]
def coll(name, parent):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if name not in parent.children: parent.children.link(c)
    return c
root = coll("SIMANT_EXE", bpy.context.scene.collection)
COL = {n: coll(n, root) for n in NAMES}
def move(o, c):
    for k in list(o.users_collection): k.objects.unlink(o)
    c.objects.link(o)

# ---- materials: the same painted, baked look as the website ---------------------------------------------
def node(t, kind, x, y, **kw):
    n = t.nodes.new(kind); n.location = (x, y)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def painted(name, glow=False, color="Color", rough=0.85):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    out = node(t, "ShaderNodeOutputMaterial", 700, 0)
    vc = node(t, "ShaderNodeVertexColor", -700, 0, layer_name=color)
    sq = node(t, "ShaderNodeVectorMath", -480, 0, operation="MULTIPLY")
    t.links.new(vc.outputs["Color"], sq.inputs[0]); t.links.new(vc.outputs["Color"], sq.inputs[1])
    if glow:
        e = node(t, "ShaderNodeEmission", 300, 0); e.inputs["Strength"].default_value = 4.0
        t.links.new(sq.outputs[0], e.inputs["Color"]); t.links.new(e.outputs[0], out.inputs[0]); return m
    # painterly variation
    tc = node(t, "ShaderNodeTexCoord", -900, -300)
    nz = node(t, "ShaderNodeTexNoise", -700, -300); nz.inputs["Scale"].default_value = 3.2; nz.inputs["Detail"].default_value = 5
    mr = node(t, "ShaderNodeMapRange", -480, -300); mr.inputs["To Min"].default_value = .62; mr.inputs["To Max"].default_value = 1.28
    mul = node(t, "ShaderNodeVectorMath", -260, 0, operation="SCALE")
    t.links.new(tc.outputs["Object"], nz.inputs["Vector"]); t.links.new(nz.outputs[0], mr.inputs["Value"]); t.links.new(sq.outputs[0], mul.inputs[0]); t.links.new(mr.outputs[0], mul.inputs["Scale"])
    li = node(t, "ShaderNodeAttribute", -700, -600, attribute_name="_LIGHT")
    l2 = node(t, "ShaderNodeVectorMath", -480, -600, operation="MULTIPLY"); t.links.new(li.outputs["Vector"], l2.inputs[0]); t.links.new(li.outputs["Vector"], l2.inputs[1])
    em = node(t, "ShaderNodeVectorMath", -60, -500, operation="MULTIPLY"); t.links.new(l2.outputs[0], em.inputs[0]); t.links.new(mul.outputs[0], em.inputs[1])
    p = node(t, "ShaderNodeBsdfPrincipled", 300, 0); p.inputs["Roughness"].default_value = rough; p.inputs["Specular IOR Level"].default_value = .15
    p.inputs["Emission Strength"].default_value = 5.0
    t.links.new(mul.outputs[0], p.inputs["Base Color"]); t.links.new(em.outputs[0], p.inputs["Emission Color"]); t.links.new(p.outputs[0], out.inputs[0])
    return m
MAT = {"solid": painted("M_PaintedSurface"), "glow": painted("M_WindowGlow", glow=True), "terrain": painted("M_Terrain", rough=.95)}

def dress(o):
    for s in o.material_slots:
        key = (s.material.name if s.material else "solid").split(".")[0]
        if key in MAT: s.material = MAT[key]
        s_m = s.material
        if s_m: s_m.use_backface_culling = False

def load(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(IMP, name + ".glb"), merge_vertices=False, import_shading="NORMALS")
    objs = [o for o in bpy.data.objects if o not in before]
    for o in objs:
        if o.type == "MESH":  # compressed models keep scale and offset on the node: bake them into the mesh so instances match
            dress(o); o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4); o.rotation_mode = "XYZ"
    return objs

# ---- terrain + sky islands ---------------------------------------------------------------------------
for o in load("terrain"):
    o.name = "TER_Island"; o.data.name = "TER_Island"; o.data.materials.clear(); o.data.materials.append(MAT["terrain"]); move(o, COL["02_TERRAIN"]); terrain = o
    for p in o.data.polygons: p.use_smooth = True
place = {"isletA": ((-88, 9, -66), .7, 1.35), "isletB": ((62, 14, -92), 2.1, 1.35), "isletC": ((98, 5, -44), -.6, 1.4)}
for o in load("scenery"):
    k = o.name.split(".")[0]
    if k in place: p, ry, s = place[k]; o.rotation_mode = "XYZ"; o.location = b(*p); o.rotation_euler = (0, 0, ry); o.scale = (s, s, s)
    o.name = {"keel": "TER_IslandKeel", "mountains": "ENV_PeachMountains"}.get(k, "ENV_" + k[0].upper() + k[1:])
    move(o, COL["02_TERRAIN" if k == "keel" else "01_WORLD_ENVIRONMENT"])

# ---- the six places ----------------------------------------------------------------------------------
TITLE = {"plaza": "BLD_SpawnPlaza", "studio": "BLD_DeveloperStudio", "arcade": "BLD_ProjectArcade", "lab": "BLD_PrototypeLab", "hall": "BLD_AchievementHall", "tower": "BLD_ContactTower"}
sign_mat = bpy.data.materials.new("M_SignLetters"); sign_mat.use_nodes = True
sb = sign_mat.node_tree.nodes["Principled BSDF"]; sb.inputs["Base Color"].default_value = (1, .8, .55, 1); sb.inputs["Emission Color"].default_value = (1, .72, .42, 1); sb.inputs["Emission Strength"].default_value = .6
for l in layout["locations"]:
    c = coll(TITLE[l["id"]], COL["03_BUILDINGS"])
    M = Matrix.Translation(b(l["x"], l["y"], l["z"])) @ Matrix.Rotation(l["yaw"], 4, "Z")
    for o in load(l["id"]):
        k = o.name.split(".")[0]
        if o.parent is None: o.matrix_basis = M @ o.matrix_basis
        o.name = TITLE[l["id"]] if k == l["id"] else "PRP_Lab_" + k[0].upper() + k[1:]
        move(o, c if k == l["id"] else COL["10_PORTFOLIO_OBJECTS"])
    for i, s in enumerate(layout["signs"][l["id"]]):
        m = s["m"]; S = Matrix([[m[r + 4 * q] for q in range(4)] for r in range(4)])
        cu = bpy.data.curves.new("SIGN_" + s["text"], "FONT"); cu.body = s["text"]; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.size = 1; cu.materials.append(sign_mat)
        o = bpy.data.objects.new(f"SIGN_{l['id']}_{i:02d}_{s['text']}", cu); c.objects.link(o); bpy.context.view_layer.update()
        k = min(s["w"] * .86 / max(o.dimensions.x, .01), s["h"] * .62 / max(o.dimensions.y, .01))
        o.matrix_world = M @ C @ S @ Matrix.Translation((0, 0, .012)) @ Matrix.Scale(k, 4)
for o in load("machines"):
    k = o.name.split(".")[0]; a = layout["machines"].get(k)
    if a: o.rotation_mode = "XYZ"; o.location = b(*a["p"]); o.rotation_euler = (0, 0, a["yaw"])
    o.name = "PRJ_Cabinet_" + k; move(o, COL["10_PORTFOLIO_OBJECTS"])

# ---- planting: one master mesh each, linked duplicates in the world ------------------------------------
masters = {}
for o in load("flora"):
    if o.type != "MESH": continue
    k = o.name.split(".")[0]; o.name = "SRC_" + k; move(o, COL["11_EXPORT_ASSETS"]); masters[k] = o.data
PROPS = {"rockA", "rockB", "rockC", "slabA", "slabB"}
for k, v in layout["instances"].items():
    c = coll(("ROCK_" if k in PROPS else "VEG_") + k, COL["05_ENVIRONMENT_PROPS" if k in PROPS else "04_VEGETATION"])
    for i in range(0, len(v), 5):
        x, y, z, yaw, s = v[i:i + 5]; o = bpy.data.objects.new(f"{k}_{i // 5:03d}", masters[k])
        o.location = b(x, y, z); o.rotation_euler = (0, 0, yaw); o.scale = (s, s, s); c.objects.link(o)
COL["11_EXPORT_ASSETS"].hide_render = True

# ---- grass: a hand-built tuft scattered with geometry nodes where the terrain's alpha says grass -------
random.seed(4); V, F, H = [], [], []
for i in range(26):
    a, r, w, h = random.random() * 6.283, .3 * math.sqrt(random.random()), random.uniform(.016, .03), random.uniform(.28, .62); yaw = random.random() * 6.283
    x, y = math.cos(a) * r, math.sin(a) * r; dx, dy = math.cos(yaw) * w, math.sin(yaw) * w; lx, ly = random.uniform(-.16, .16), random.uniform(-.16, .16); n = len(V)
    V += [(x - dx, y - dy, -.04), (x + dx, y + dy, -.04), (x + dx * .8 + lx * .35, y + dy * .8 + ly * .35, h * .55), (x - dx * .8 + lx * .35, y - dy * .8 + ly * .35, h * .55), (x + lx, y + ly, h)]
    F += [(n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 4)]; H += [0, 0, .55, .55, 1]
me = bpy.data.meshes.new("SRC_GrassTuft"); me.from_pydata(V, [], F); at = me.attributes.new("blade", "FLOAT", "POINT")
for i, h in enumerate(H): at.data[i].value = h
gm = bpy.data.materials.new("M_LagoonGrass"); gm.use_nodes = True; t = gm.node_tree; t.nodes.clear()
at = node(t, "ShaderNodeAttribute", -600, 0, attribute_name="blade"); oi = node(t, "ShaderNodeTexNoise", -600, -300); oi.inputs["Scale"].default_value = .12
geo = node(t, "ShaderNodeNewGeometry", -800, -300); t.links.new(geo.outputs["Position"], oi.inputs["Vector"])
ramp = node(t, "ShaderNodeValToRGB", -400, 0); e = ramp.color_ramp.elements; e[0].color = (.004, .05, .085, 1); e[1].color = (.10, .62, .50, 1); mid = e.new(.55); mid.color = (.008, .20, .20, 1)
t.links.new(at.outputs["Fac"], ramp.inputs[0]); hue = node(t, "ShaderNodeHueSaturation", -100, 0); mr = node(t, "ShaderNodeMapRange", -400, -300); mr.inputs["To Min"].default_value = .455; mr.inputs["To Max"].default_value = .575
t.links.new(oi.outputs[0], mr.inputs[0]); t.links.new(mr.outputs[0], hue.inputs["Hue"]); t.links.new(ramp.outputs[0], hue.inputs["Color"])
p = node(t, "ShaderNodeBsdfPrincipled", 150, 0); p.inputs["Roughness"].default_value = .8; p.inputs["Specular IOR Level"].default_value = .1; out = node(t, "ShaderNodeOutputMaterial", 450, 0)
t.links.new(hue.outputs[0], p.inputs["Base Color"]); t.links.new(p.outputs[0], out.inputs[0]); me.materials.append(gm)
tuft = bpy.data.objects.new("SRC_GrassTuft", me); COL["11_EXPORT_ASSETS"].objects.link(tuft)

ng = bpy.data.node_groups.new("GN_IslandGrass", "GeometryNodeTree"); ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
gi, go = node(ng, "NodeGroupInput", -900, 0), node(ng, "NodeGroupOutput", 700, 0)
na = node(ng, "GeometryNodeInputNamedAttribute", -900, -200, data_type="FLOAT_COLOR"); na.inputs["Name"].default_value = "Color"
sep = node(ng, "FunctionNodeSeparateColor", -700, -200); den = node(ng, "ShaderNodeMath", -500, -200, operation="MULTIPLY"); den.inputs[1].default_value = 5.0
dist = node(ng, "GeometryNodeDistributePointsOnFaces", -300, 0); inst = node(ng, "GeometryNodeInstanceOnPoints", 100, 0); oi2 = node(ng, "GeometryNodeObjectInfo", -200, -300); oi2.inputs["Object"].default_value = tuft
def rnd(kind, y, lo, hi):   # Random Value has one Min/Max pair per type; only the active pair is enabled
    r = node(ng, "FunctionNodeRandomValue", -200, y, data_type=kind); on = [i for i in r.inputs if i.enabled and i.name in ("Min", "Max")]
    on[0].default_value, on[1].default_value = lo, hi; return next(o for o in r.outputs if o.enabled)
rv, rs = rnd("FLOAT_VECTOR", -550, (0, 0, 0), (0, 0, 6.283)), rnd("FLOAT", -750, .75, 1.5)
L = ng.links.new
L(na.outputs[0], sep.inputs[0]); L(sep.outputs["Alpha"], den.inputs[0]); L(gi.outputs[0], dist.inputs["Mesh"]); L(den.outputs[0], dist.inputs["Density"]); L(dist.outputs["Points"], inst.inputs["Points"]); L(oi2.outputs["Geometry"], inst.inputs["Instance"])
L(rv, inst.inputs["Rotation"]); L(rs, inst.inputs["Scale"]); L(inst.outputs[0], go.inputs[0])
g = bpy.data.objects.new("VEG_IslandGrass", terrain.data); COL["04_VEGETATION"].objects.link(g); g.matrix_world = terrain.matrix_world
g.modifiers.new("Grass", "NODES").node_group = ng
g.show_instancer_for_viewport = True

# ---- light -------------------------------------------------------------------------------------------
def light(name, d, col, power, angle=.02):
    li = bpy.data.lights.new(name, "SUN"); li.color = col; li.energy = power; li.angle = angle; o = bpy.data.objects.new(name, li); COL["08_LIGHTING"].objects.link(o)
    o.location = b(*[v * 60 for v in d]); o.rotation_euler = b(*d).to_track_quat("Z", "Y").to_euler(); return o
light("LGT_GoldenHourSun", (-.8, .5, .42), (1, .43, .15), 5.2)
light("LGT_PinkRim", (.45, .33, -.9), (1, .28, .43), 1.0, .3)
for i, l in enumerate(layout["lights"]):
    li = bpy.data.lights.new(f"LGT_Lamp_{i:02d}", "POINT"); li.color = l["c"]; li.energy = 26 * l["power"]; li.shadow_soft_size = .15; li.use_shadow = False
    o = bpy.data.objects.new(li.name, li); o.location = b(*l["p"]); COL["08_LIGHTING"].objects.link(o)
w = bpy.data.worlds.new("SKY_DuskGradient"); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear()
tc = node(t, "ShaderNodeTexCoord", -900, 0); sx = node(t, "ShaderNodeSeparateXYZ", -700, 0); t.links.new(tc.outputs["Generated"], sx.inputs[0])
def ramp_of(stops, y):
    r = node(t, "ShaderNodeValToRGB", -450, y); e = r.color_ramp.elements
    for i, (pos, hx) in enumerate(stops):
        c = tuple(((int(hx[q:q + 2], 16) / 255 + .055) / 1.055) ** 2.4 for q in (0, 2, 4)) + (1,)
        el = e[i] if i < 2 else e.new(pos); el.position = pos; el.color = c
    t.links.new(sx.outputs["Z"], r.inputs[0]); return r
warm = ramp_of([(0, "ffb27a"), (1, "141450"), (.15, "f0708f"), (.34, "7d3f9f"), (.6, "2a2580")], 200); cool = ramp_of([(0, "b887c9"), (1, "141450"), (.15, "8a5cc2"), (.34, "4a3ba6"), (.6, "2a2580")], -150)
dp = node(t, "ShaderNodeVectorMath", -700, -400, operation="DOT_PRODUCT"); dp.inputs[1].default_value = b(-.42, .06, -.9).normalized(); t.links.new(tc.outputs["Generated"], dp.inputs[0])
cl = node(t, "ShaderNodeMapRange", -450, -400); cl.inputs["From Min"].default_value = .0; cl.inputs["From Max"].default_value = 1.; t.links.new(dp.outputs["Value"], cl.inputs[0])
mx = node(t, "ShaderNodeMix", -100, 0, data_type="RGBA"); t.links.new(cl.outputs[0], mx.inputs[0]); t.links.new(cool.outputs[0], mx.inputs[6]); t.links.new(warm.outputs[0], mx.inputs[7])
bg = node(t, "ShaderNodeBackground", 150, 0); bg.inputs[1].default_value = .85; ow = node(t, "ShaderNodeOutputWorld", 400, 0); t.links.new(mx.outputs[2], bg.inputs[0]); t.links.new(bg.outputs[0], ow.inputs[0])

# ---- cameras -----------------------------------------------------------------------------------------
def cam(name, p, tgt, fov):
    c = bpy.data.cameras.new(name); c.sensor_fit = "VERTICAL"; c.angle_y = math.radians(fov); c.clip_end = 1200; o = bpy.data.objects.new(name, c); COL["09_CAMERAS"].objects.link(o)
    o.location = b(*p); o.rotation_euler = (b(*tgt) - b(*p)).to_track_quat("-Z", "Y").to_euler(); return o
hero = cam("CAM_EntryHero", (.4, 1.9, 21.5), (.4, 5.2, 0), 42)
cam("CAM_IslandOverview", (62, 58, 92), (0, 0, -6), 42)
cam("CAM_PlazaPlayer", (1.6, 1.9, 12.6), (.2, 2.6, -4), 48)
cam("CAM_StudioBeauty", (-10.5, 4.2, -4), (-23, 5, -19.5), 45)
cam("CAM_CharacterPortrait", (1.5, 1.25, 8.9), (0, .85, 5.6), 30)
sc = bpy.context.scene; sc.camera = hero; sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"
