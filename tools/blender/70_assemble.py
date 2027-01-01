"""Brings blender-projects/simant-exe.blend up to date with everything on the website. Old versions are removed, nothing is left underneath.
1. `node tools/blender/prepare-import.mjs`   2. build the parts below into blender-projects/_export/parts   3. run this with the project open and ROOT defined, then save.
   character: 10_hero, 11_hero_paint, 12_hero_rig | foliage: 20_foliage (STEP=plants) | flowers: 22_flowers | workshop: 32_workshop_parts | mountains: 40 | islands: 41 | places: 50 | treasures: 60"""
import bpy, json, math, os, re
from mathutils import Matrix, Vector
PARTS = os.path.join(ROOT, "blender-projects", "_export", "parts"); sc = bpy.data.scenes["Scene"]; bpy.context.window.scene = sc; EXE = bpy.data.collections["SIMANT_EXE"]; D = bpy.data
b = lambda x, y, z: Vector((x, -z, y)); world = lambda p, yaw=0, s=1: Matrix.Translation(b(*p)) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Scale(s, 4)          # web position and heading -> Blender
def drop(objs):
    for o in list(objs): D.objects.remove(o, do_unlink=True)
def empty(c): drop(c.objects)
def into(o, c):
    for k in list(o.users_collection): k.objects.unlink(o)
    c.objects.link(o)
def group(name, parent=EXE):
    c = D.collections.get(name)
    if not c: c = D.collections.new(name); parent.children.link(c)
    return c
def bring(file, actions=False, only=lambda n: True):
    """Objects of a part file with their materials, named after the part. The caller links them."""
    with D.libraries.load(os.path.join(PARTS, file + ".blend"), link=False) as (src, dst):
        dst.objects = [n for n in src.objects if only(n)]
        if actions: dst.actions = list(src.actions)
    for m in {s.material for o in dst.objects for s in o.material_slots if s.material}:
        if not m.name.startswith(("M_", "C_")): m.name = f"M_{file.capitalize()}_{re.sub(r'[.][0-9]+$', '', m.name)}"
    return dst.objects
def anchor(name, M, c):
    e = D.objects.get(name) or D.objects.new(name, None); e.empty_display_size = 2; into(e, c); e.matrix_world = M; return e
def hang(o, e): o.parent = e; o.matrix_parent_inverse = Matrix.Identity(4)

# ---- the character and his fourteen clips
drop(o for o in D.objects if o.name.split(".")[0] in ("CHR_Simant", "RIG_Simant")); [D.actions.remove(a) for a in list(D.actions)]; [D.armatures.remove(a) for a in list(D.armatures) if not a.users]
for o in bring("character", actions=True): into(o, D.collections["07_ANIMATIONS_AND_RIG" if o.type == "ARMATURE" else "06_PLAYER_CHARACTER"])
for a in D.actions: a.use_fake_user = True
assert len(D.actions) == 14 and not any("." in a.name for a in D.actions), [a.name for a in D.actions]

# ---- plants, flowers and rocks: one source object each, far versions included; planted by 06_refresh_places.py
store = D.collections["11_EXPORT_ASSETS"]; drop(o for o in store.objects if o.name != "SRC_GrassTuft")
for f in ("foliage", "flowers"):
    for o in bring(f): o.name = "SRC_" + o.name; into(o, store); o.hide_viewport = False
for p in ("04_VEGETATION", "05_ENVIRONMENT_PROPS"):
    for c in list(D.collections[p].children): empty(c); D.collections.remove(c)
exec(compile(open(os.path.join(ROOT, "tools", "blender", "06_refresh_places.py"), encoding="utf8").read(), "06_refresh_places.py", "exec"), {"ROOT": ROOT})

# ---- cliff, floating islands and mountains, where the website has them (src/scenes/Horizon.jsx)
horizon = open(os.path.join(ROOT, "src", "scenes", "Horizon.jsx"), encoding="utf8").read(); table = lambda n: json.loads(re.search(rf"const {n} = (\[.*?\]);", horizon).group(1).replace("'", '"'))
env, land = D.collections["01_WORLD_ENVIRONMENT"], D.collections["02_TERRAIN"]; empty(env); drop(o for o in land.objects if o.name.startswith(("TER_IslandKeel", "ENV_")))
got = {o.name: o for o in bring("islands")}; ranges = bring("mountains")
for n, p, yaw, s in table("ISLES"):
    e = anchor("ENV_I" + n[1:], world(p, yaw, s), env)
    for k, o in got.items():
        if k.startswith(n): into(o, env); o.name = "ENV_" + k; (o.parent or hang(o, e))
for k, o in got.items():
    if k.startswith("keel"): into(o, land); o.name = "TER_IslandKeel_" + k.split("_")[1]
for i, (a, d, y, s) in enumerate(table("ROCKS")):
    r = math.radians(a)
    for k in ("solid", "leaf"): o = got["isletE_" + k] if i == 0 else got["isletE_" + k].copy(); into(o, env); o.name = f"ENV_FarRock_{i:02d}_{k}"; o.matrix_world = world((math.sin(r) * d, y, -math.cos(r) * d), i * 2.4) @ Matrix.Diagonal((s, s, s * (1 + i % 3 * .12), 1))
for o in ranges: into(o, env); o.name = "ENV_Mountains_" + o.name[5:]

# ---- the workshop inside the Skills building, piece by piece
place = next(l for l in json.load(open(os.path.join(ROOT, "blender-projects", "_import", "layout.json"), encoding="utf8"))["locations"] if l["id"] == "studio"); ROOMS = {"ROOM_ARCHITECTURE": "14_ROOM_ARCHITECTURE", "ROOM_CENTRAL_TREE": "15_ROOM_CENTRAL_TREE", "ROOM_FURNITURE": "16_ROOM_FURNITURE", "ROOM_PROPS": "17_ROOM_PROPS", "ROOM_LIGHTS": "08_LIGHTING"}
with D.libraries.load(os.path.join(PARTS, "workshop.blend"), link=False) as (src, dst): dst.collections = [c for c in src.collections if c in ROOMS]
home = anchor("ROOM_Workshop", world((place["x"], place["y"] + .25, place["z"]), place["yaw"]), group("14_ROOM_ARCHITECTURE"))
for c in dst.collections:
    t = group(ROOMS[c.name.split(".")[0]]); drop(o for o in t.objects if o.name.startswith("ROOM_") and o.name != "ROOM_Workshop")
    for o in list(c.objects):
        into(o, t); o.name = re.sub(r"[.][0-9]+$", "", o.name); M = o.matrix_basis.copy(); hang(o, home); o.matrix_basis = M
        for s in o.material_slots:
            if s.material and not s.material.name.startswith("M_"): s.material.name = "M_Workshop_" + re.sub(r"[.][0-9]+$", "", s.material.name)
    D.collections.remove(c)

# ---- pieces that the building generators take in, kept as sources only
details = group("SRC_BUILDING_DETAILS", store); empty(details); details.hide_render = details.hide_viewport = True
for o in bring("places"): into(o, details); o.name = "SRC_Detail_" + o.name

# ---- the title screen: the controller from its own file, the treasures in place of the first versions
entry = D.scenes["ENTRY_Objects"]; cc, fc = D.collections["Controller"], D.collections["Floating objects"]; empty(cc)
with D.libraries.load(os.path.join(ROOT, "blender-projects", "controller.blend"), link=False) as (src, dst): dst.collections = ["Controller parts"]
for o in list(dst.collections[0].objects): into(o, cc); o.name = re.sub(r"[.][0-9]+$", "", o.name)
D.collections.remove(dst.collections[0]); new = bring("treasures"); spots = {}
for o in new:
    n = o.name.split("_")[0]
    if n not in spots: old = fc.objects[n]; spots[n] = old.location.copy(); D.objects.remove(old, do_unlink=True)
    into(o, fc); o.matrix_basis = Matrix.Translation(spots[n]) @ Matrix.Rotation(math.radians(-90), 4, "X")       # this scene is laid out flat, as seen from above
shots = [o for o in list(cc.objects) + list(fc.objects) if o.type == "MESH"]; box = [o.matrix_basis @ Vector(c) for o in shots for c in o.bound_box]; lo, hi = (Vector([f(p[i] for p in box) for i in range(3)]) for f in (min, max))
eye = D.objects["cam"]; eye.location = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + 10); eye.rotation_euler = (0, 0, 0); eye.data.type = "ORTHO"; eye.data.ortho_scale = 1.08 * max(hi.x - lo.x, (hi.y - lo.y) * 16 / 9); eye.data.clip_end = 100; eye.data.shift_x = eye.data.shift_y = 0; entry.camera = eye

# ---- street lamps and lit windows: one light for each on the website
bulbs = D.collections["08_LIGHTING"]; drop(o for o in bulbs.objects if o.name.startswith("LGT_Lamp_"))
for i, l in enumerate(json.load(open(os.path.join(ROOT, "blender-projects", "_import", "layout.json"), encoding="utf8"))["lights"]):
    q = D.lights.new(f"LGT_Lamp_{i:03d}", "POINT"); q.color = l["c"]; q.energy = 26 * l["power"]; q.shadow_soft_size = .15; q.use_shadow = False; o = D.objects.new(q.name, q); o.location = b(*l["p"]); bulbs.objects.link(o)

# ---- materials as Blender shows them: the painted colour (stored as its square root), or the picture the website uses
def painted(m, glow=0, rough=.75, metal=0, clear=1, picture=None):
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; out, p = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled"); t.links.new(p.outputs[0], out.inputs[0])
    if picture:                                                                                  # packed like every other model (metres + 16, over 64), counted from the top edge of the picture
        u, k, c = N("ShaderNodeUVMap"), N("ShaderNodeMapping"), N("ShaderNodeTexImage"); k.inputs["Scale"].default_value = (64, -64, 1); k.inputs["Location"].default_value = (-16, 17, 0); c.image = D.images.load(os.path.join(ROOT, picture), check_existing=True)
        t.links.new(u.outputs[0], k.inputs[0]); t.links.new(k.outputs[0], c.inputs[0]); c = c.outputs[0]
    else: v, q = N("ShaderNodeVertexColor"), N("ShaderNodeVectorMath"); v.layer_name = "Col"; q.operation = "MULTIPLY"; [t.links.new(v.outputs[0], q.inputs[i]) for i in (0, 1)]; c = q.outputs[0]
    t.links.new(c, p.inputs["Base Color"]); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal; p.inputs["Alpha"].default_value = clear
    if glow: t.links.new(c, p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = glow
def rocks(m):
    """Mountains: the third tile of their picture tells rock from snow."""
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; out, p, u, k, c, r = (N("ShaderNode" + n) for n in ("OutputMaterial", "BsdfPrincipled", "UVMap", "Mapping", "TexImage", "ValToRGB")); u.uv_map = "UVMap"; k.inputs["Scale"].default_value[1] = 1 / 3
    c.image = D.images.load(os.path.join(ROOT, "public", "textures", "ridge-s.webp"), check_existing=True); c.image.colorspace_settings.name = "Non-Color"; e = r.color_ramp.elements; e[0].position, e[1].position = 0, .74; e[0].color, e[1].color = (.066, .058, .135, 1), (.80, .74, .86, 1); x = e.new(.5); x.color = (.205, .15, .215, 1)
    for a_, b_ in ((u.outputs[0], k.inputs[0]), (k.outputs[0], c.inputs[0]), (c.outputs[0], r.inputs[0]), (r.outputs[0], p.inputs["Base Color"]), (p.outputs[0], out.inputs[0])): t.links.new(a_, b_)
    p.inputs["Roughness"].default_value = .9
for m in D.materials:
    part, _, kind = m.name.removeprefix("M_").partition("_")
    if part == "Mountains": rocks(m)
    elif part in ("Islands", "Treasures", "Places") and kind != "leaf":
        painted(m, **{"glow": dict(glow=1.6), "lamp": dict(glow=2), "fall": dict(rough=.2, clear=.7), "water": dict(rough=.1, clear=.85), "gem": dict(rough=.12, glow=.25), "glass": dict(rough=.05, clear=.25), "brew": dict(rough=.1, glow=.5), "print": dict(rough=.4, picture="public/textures/prints.webp")}.get(kind, {}))
leaf = D.materials["M_Foliage_leaf"]                                                             # one leaf material, one leaf picture, for everything that grows
for o in D.objects:
    for s in o.material_slots:
        if s.material and s.material.name.endswith("_leaf") and s.material is not leaf: s.material = leaf

# ---- a second view of everything he can use, so it can be shown or hidden on its own
use = group("18_INTERACTIVE"); [use.objects.unlink(o) for o in list(use.objects)]
for o in D.objects:
    if o.name.startswith(("DOOR_", "PRJ_", "WHEEL_Cabin", "PRP_Scooter")) or o.name in ("deck", "front", "wheelF", "wheelR"): use.objects.link(o)
rooms = D.collections["12_INTERIORS"]; [rooms.objects.link(o) for o in D.objects if o.name.startswith("ROOM_") and o.name not in rooms.objects]
for _ in range(3): D.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
for i in D.images:
    if i.source != "FILE" or i.packed_file: continue
    if not os.path.exists(bpy.path.abspath(i.filepath)): i.filepath = os.path.join(ROOT, "blender-projects", "_export", bpy.path.basename(i.filepath)); i.reload()
    i.pack()                                                                                     # the file carries its own pictures
for i in D.images:
    if i.packed_file: i.filepath = i.filepath_raw = "//textures/" + bpy.path.basename(i.filepath or i.name)   # no folders of this computer in a file that gets published
    for q in i.packed_files: q.filepath = i.filepath
def rewrite(x, name, text): setattr(x, name, type(text)() + (b"." if isinstance(text, bytes) else ".") * 1000); setattr(x, name, text)   # a shorter text would leave the end of the old one in the file
for n in dir(D):                                                                                 # Blender notes where each piece was appended from
    for i in getattr(D, n) if isinstance(getattr(D, n), bpy.types.bpy_prop_collection) else ():
        if getattr(i, "library_weak_reference", None): rewrite(i.library_weak_reference, "filepath", "")
for i in D.images:
    rewrite(i, "filepath_raw", i.filepath_raw)
    for q in i.packed_files: rewrite(q, "filepath", q.filepath)
for s_ in D.scenes: rewrite(s_.render, "filepath", "//renders/")
for q in (q for w in D.screens for a in w.areas for q in a.spaces if getattr(q, "params", None)): rewrite(q.params, "directory", b"//")
for o in D.objects:
    if o.data and o.data.users == 1: o.data.name = o.name
bpy.context.window.scene = sc; twins = sorted(o.name for o in D.objects if re.search(r"[.][0-9]{3}$", o.name))
print("ASSEMBLED", len(D.objects), "objects,", len(D.meshes), "meshes,", len(D.materials), "materials,", len(D.actions), "clips; repeated names:", twins[:20], "; pictures:", [(i.name, bool(i.packed_file)) for i in D.images], flush=True)
