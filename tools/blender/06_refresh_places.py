"""Swaps the buildings, plaza, planting and scooter in the open project for the current ones in blender-projects/_import.
Run `node tools/blender/prepare-import.mjs` first, then run this in Blender with ROOT defined. Everything else is left alone."""
import bpy, json, os, math
from mathutils import Matrix, Vector
IMP = os.path.join(ROOT, "blender-projects", "_import"); layout = json.load(open(os.path.join(IMP, "layout.json"), encoding="utf8"))
sc = bpy.data.scenes["Scene"]; bpy.context.window.scene = sc
C = Matrix.Rotation(math.radians(90), 4, "X"); b = lambda x, y, z: Vector((x, -z, y))
MAT = {"solid": bpy.data.materials["M_PaintedSurface"], "glow": bpy.data.materials["M_WindowGlow"], "terrain": bpy.data.materials["M_Terrain"]}
TITLE = {"plaza": "BLD_SpawnPlaza", "studio": "BLD_DeveloperStudio", "arcade": "BLD_ProjectArcade", "lab": "BLD_PrototypeLab", "hall": "BLD_AchievementHall", "tower": "BLD_ContactTower", "wheel": "BLD_SunsetWheel"}
NEW = {"plaza": "BLD_FountainPlaza", "studio": "BLD_Skills", "arcade": "BLD_Projects", "lab": "BLD_GameplaySystems", "hall": "BLD_Achievements", "tower": "BLD_Contact", "wheel": "BLD_SunsetWheel"}
def move(o, c):
    for k in list(o.users_collection): k.objects.unlink(o)
    c.objects.link(o)
def load(name):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(IMP, name + ".glb"), merge_vertices=False, import_shading="NORMALS"); objs = [o for o in bpy.data.objects if o not in before]
    for o in objs:
        if o.type != "MESH": continue
        for s in o.material_slots: s.material = MAT.get((s.material.name if s.material else "solid").split(".")[0], MAT["solid"])
        o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4); o.rotation_mode = "XYZ"
    return objs
sign = bpy.data.materials["M_SignLetters"]
buildings = bpy.data.collections["03_BUILDINGS"]
def collection(name, parent=buildings):
    c = bpy.data.collections.get(name)
    if not c: c = bpy.data.collections.new(name); parent.children.link(c)
    return c
for n in ("BLD_SunsetWheel", "BLD_SkyClimb"): collection(n)
world = lambda x, y, z, yaw=0: Matrix.Translation(b(x, y, z)) @ Matrix.Rotation(yaw, 4, "Z")   # a web position and heading in Blender's axes
# plants, flowers and rocks: their source objects (SRC_) come from 70_assemble.py; here they are only planted
for l in layout["locations"]:
    c = bpy.data.collections.get(TITLE[l["id"]]) or bpy.data.collections[NEW[l["id"]]]
    for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
    c.name = NEW[l["id"]]; M = Matrix.Translation(b(l["x"], l["y"], l["z"])) @ Matrix.Rotation(l["yaw"], 4, "Z"); objs = load(l["id"])
    door = json.load(open(os.path.join(ROOT, "src", "world", "generated", l["id"] + ".json"), encoding="utf8"))["anchors"].get("door")
    for o in objs:
        k = o.name.split(".")[0]
        if k == "leaf" and door:
            w = door["w"]; cy, sy = math.cos(door["yaw"]), math.sin(door["yaw"]); x, y, z = door["p"]
            for side in (-1, 1):
                d = o if side < 0 else o.copy(); d.name = f"DOOR_{l['id']}_{'L' if side < 0 else 'R'}"
                if side > 0: c.objects.link(d)
                d.location = b(x + side * w * cy / 2, y, z - side * w * sy / 2); d.rotation_euler = (0, 0, door["yaw"] + (0 if side < 0 else math.pi))
                if side < 0: move(d, c)
        elif k == l["id"]: o.matrix_basis = M @ o.matrix_basis; o.name = NEW[l["id"]]; move(o, c)
        elif k == l["id"] + "In": o.matrix_basis = M @ o.matrix_basis; o.name = NEW[l["id"]] + "_Interior"; move(o, c)
        elif l["id"] == "wheel":                                                         # the turning part at its axle, ten cabins hanging level
            W = layout["wheel"]
            if k == "rotor": o.matrix_basis = M @ world(0, W["hub"], 0); o.name = "WHEEL_Rotor"; move(o, c)
            elif k.startswith("cabin"):
                for n in (int(k[5:]), int(k[5:]) + 5):
                    d = o if n < 5 else o.copy(); a = n / W["n"] * math.tau
                    if n >= 5: c.objects.link(d)
                    d.name = f"WHEEL_Cabin_{n}"; d.matrix_basis = M @ world(math.cos(a) * W["R"], W["hub"] + math.sin(a) * W["R"], 0)
                    if n < 5: move(d, c)
            else: bpy.data.objects.remove(o, do_unlink=True)
        else: bpy.data.objects.remove(o, do_unlink=True)
    for i, s in enumerate(layout["signs"][l["id"]]):
        if not s.get("text"): continue
        m = s["m"]; S = Matrix([[m[r + 4 * q] for q in range(4)] for r in range(4)]); cu = bpy.data.curves.new("SIGN_" + s["text"], "FONT"); cu.body = s["text"]; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.materials.append(sign)
        o = bpy.data.objects.new(f"SIGN_{l['id']}_{i:02d}_{s['text']}", cu); c.objects.link(o); bpy.context.view_layer.update(); k = min(s["w"] * .86 / max(o.dimensions.x, .01), s["h"] * .62 / max(o.dimensions.y, .01)); o.matrix_world = M @ C @ S @ Matrix.Translation((0, 0, .012)) @ Matrix.Scale(k, 4)
# the Sky Climb round the lab's mast; the machines it replaced stay in the project, put away
c = bpy.data.collections["BLD_SkyClimb"]; lab = next(l for l in layout["locations"] if l["id"] == "lab"); at = {m["node"]: m for m in layout["climb"]}
for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
for o in load("climb"):
    k = o.name.split(".")[0]
    if k == "climb": o.matrix_basis = world(lab["x"], lab["y"], lab["z"], lab["yaw"]); o.name = "CLIMB_Route"; move(o, c)
    elif k in at: m = at[k]; o.matrix_basis = world(*m["p"], m["yaw"]); o.name = "CLIMB_" + k; move(o, c)
    else: bpy.data.objects.remove(o, do_unlink=True)
old = collection("ARCHIVE_LabMachines"); old.hide_viewport = old.hide_render = True
for o in [o for o in bpy.data.objects if o.name.startswith("PRP_Lab_")]: move(o, old)
for o in load("terrain"):
    t = bpy.data.objects["TER_Island"]; o.data.materials.clear(); o.data.materials.append(MAT["terrain"])
    for p in o.data.polygons: p.use_smooth = True
    t.data = o.data; bpy.data.objects["VEG_IslandGrass"].data = o.data; bpy.data.objects.remove(o, do_unlink=True)
for k, v in layout["instances"].items():
    src = bpy.data.objects.get("SRC_" + k)
    if not src: print("no source for", k); continue
    c = bpy.data.collections.get("VEG_" + k) or bpy.data.collections.get("ROCK_" + k) or (collection("ROCK_" + k, bpy.data.collections["05_ENVIRONMENT_PROPS"]) if k.startswith(("rock", "slab")) else collection("VEG_" + k, bpy.data.collections["04_VEGETATION"]))
    for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
    for i in range(0, len(v), 5): x, y, z, yaw, s = v[i:i + 5]; o = bpy.data.objects.new(f"{k}_{i // 5:03d}", src.data); o.location = b(x, y, z); o.rotation_euler = (0, 0, yaw); o.scale = (s, s, s); c.objects.link(o)
# the scooter, assembled and parked in the plaza next to him
pc = bpy.data.collections["PROP_Scooter"]; pivot = bpy.data.objects.get("PRP_Scooter") or bpy.data.objects.new("PRP_Scooter", None)
if pivot.name not in pc.objects: pc.objects.link(pivot)
P = {"deck": ((0, 0, 0), 0), "wheelR": ((0, .105, -.44), 0), "front": ((0, .2, .36), -.14), "wheelF": ((0, .2 - .095 * math.cos(.14) + .075 * math.sin(.14), .36 + .075 * math.cos(.14) + .095 * math.sin(.14)), 0)}
for n, (p, rx) in P.items(): o = bpy.data.objects[n]; o.parent = pivot; o.matrix_parent_inverse = Matrix.Identity(4); o.rotation_mode = "XYZ"; o.location = b(*p); o.rotation_euler = (rx, 0, 0)
pivot.location = b(2.5, .05, 7.4); pivot.rotation_euler = (0, .16, .7)
rig = bpy.data.objects["RIG_Simant"]; rig.rotation_mode = "XYZ"; rig.location = b(.35, .05, 6.4); rig.rotation_euler = (0, 0, math.pi)
cam = bpy.data.objects["CAM_EntryHero"]; cam.data.angle_y = math.radians(46); cam.location = b(.6, 4.4, 18.6); cam.rotation_euler = (b(.3, 3.3, 0) - b(.6, 4.4, 18.6)).to_track_quat("-Z", "Y").to_euler()
# extra views of the same objects, so the rooms, the moving machinery and everything he can use can be shown or hidden on their own
for title, pick in {"12_INTERIORS": lambda o: o.name.endswith("_Interior") or o.name.startswith(("PRJ_Cabinet_", "ROOM_")), "13_MECHANICAL": lambda o: o.name.startswith(("WHEEL_", "CLIMB_")),
                    "18_INTERACTIVE": lambda o: o.name.startswith(("DOOR_", "PRJ_", "WHEEL_Cabin", "PRP_Scooter")) or o.name in ("deck", "front", "wheelF", "wheelR")}.items():
    c = collection(title, bpy.data.collections["SIMANT_EXE"])
    for o in list(c.objects): c.objects.unlink(o)
    for o in bpy.data.objects:
        if pick(o): c.objects.link(o)
