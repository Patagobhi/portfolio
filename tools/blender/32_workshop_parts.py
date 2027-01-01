"""The workshop as separate, movable pieces for the Blender project. The website uses the same model joined per material (30_workshop.py); this runs that script
and remembers for every face which piece it belongs to. Run with ROOT defined in an empty file; leaves the collections ROOM_ARCHITECTURE, ROOM_CENTRAL_TREE, ROOM_FURNITURE and ROOM_PROPS."""
import bpy, ast, os, re
from mathutils import Matrix, Vector
src = open(os.path.join(ROOT, "tools", "blender", "30_workshop.py"), encoding="utf8").read()
head, *steps = re.split(r"(?m)^(?=# ---- )", src); space = {"ROOT": ROOT, "__name__": "workshop"}; now = ["Floor"]; tags = {}
exec(compile(head, "30_workshop.py", "exec"), space)

def remember(cls, where, size):
    was = cls.add
    def add(s, *a, **k): r = was(s, *a, **k); tags.setdefault(where(s, a, k), []).extend([now[-1]] * size(a, k)); return r
    cls.add = add
remember(space["Build"], lambda s, a, k: (id(s), "baked" if k.get("lm") else k.get("group", a[6] if len(a) > 6 else "solid")), lambda a, k: len(a[5] if len(a) > 5 else k["F"]))
remember(space["Plant"], lambda s, a, k: (id(s), "wlg"[[s.w is a[0], s.l is a[0], s.g is a[0]].index(True)]), lambda a, k: len(a[6]))
count = {}
def named(title, fn):
    """Every call makes one piece with its own number, unless it is part of a bigger one."""
    def run(*a, **k):
        if now[-1] in INNER: return fn(*a, **k)
        count[title] = count.get(title, 0) + 1; now.append(f"{title} {count[title]:02d}")
        try: return fn(*a, **k)
        finally: now.pop()
    return run
TITLE = {"floor": "Floor", "walls": "Walls", "roof": "Roof and trusses", "lanterns on chains": "Lanterns", "the tree in its planter": "Tree and planter", "plants in pots, trailing plants": "Plants", "books": "Books", "shelves": "Things on the shelves", "banner": "Banner", "benches": "Window seat and bench things",
         "the tabletop level": "Tabletop level", "the robot": "Robot", "easel": "Easel", "desk, along the east wall, facing west": "Desk", "office chair": "Office chair", "armchair": "Armchair", "rug": "Rug", "small life on the floor": "Low bookcase"}
INNER = {"Tree and planter", "Tabletop level", "Robot"}; PIECE = {"lantern": "Lantern", "pot": "Potted plant", "trail": "Trailing plant", "bench": "Workbench", "shelf": "Shelf"}
for step in steps:
    title = re.match(r"# ---- (.*?)(?::| -{4,})", step).group(1).strip()
    if title == "hand over to Blender": break
    assert title in TITLE, title; now[:] = [TITLE[title]]
    for line in ast.parse(step).body:                                                            # one statement at a time: a maker is numbered from its very first use
        exec(compile(ast.Module([line], []), "30_workshop.py: " + title, "exec"), space)
        for n, t in PIECE.items():
            if n in space and not getattr(space[n], "numbered", 0): space[n] = named(t, space[n]); space[n].numbered = 1
now[:] = ["Robot"]; body, plants = space["b"], space["pl"]; exec(compile(step, "30_workshop.py: hand over", "exec"), space)

T = lambda o, k: tags.get((id(o), k), [])
faces = {"room_solid": T(body, "solid") + T(plants, "w"), "room_leaves": T(plants, "l")}
for k in ("baked", "glow", "lamp", "pane"): faces["room_" + k] = T(body, k)
if T(plants, "g"): raise Exception("glowing leaves are new: give them a place")
room = bpy.data.collections["ROOM_Workshop"]; pieces = {}
for name, who in faces.items():
    o = bpy.data.objects[name]; me = o.data; assert len(me.polygons) == len(who), (name, len(me.polygons), len(who)); mat = me.materials[0]; order = sorted(set(who)); at = {t: i for i, t in enumerate(order)}
    me.materials.clear()
    marks = {}
    for t in order: m = bpy.data.materials.new("PIECE|"); marks[m.name] = t; me.materials.append(m)
    me.polygons.foreach_set("material_index", [at[t] for t in who]); me.update()
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    if len(order) > 1: bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.separate(type="MATERIAL"); bpy.ops.object.mode_set(mode="OBJECT")
    for p in list(bpy.context.selected_objects):
        t = marks[p.data.materials[p.data.polygons[0].material_index].name]; p.data.materials.clear(); p.data.materials.append(mat); p.data.polygons.foreach_set("material_index", [0] * len(p.data.polygons)); pieces.setdefault(t, []).append(p)
for m in [m for m in bpy.data.materials if m.name.startswith("PIECE|")]: bpy.data.materials.remove(m)

GROUP = {"ROOM_ARCHITECTURE": ("Floor", "Walls", "Roof"), "ROOM_CENTRAL_TREE": ("Tree",), "ROOM_FURNITURE": ("Workbench", "Window seat", "Shelf", "Things on", "Banner", "Easel", "Desk", "Office", "Armchair", "Rug", "Low bookcase"), "ROOM_PROPS": ("",)}
C = {g: bpy.data.collections.new(g) for g in GROUP}
for c in C.values(): bpy.context.scene.collection.children.link(c)
def settle(o, name):
    """Into its collection, with the origin in the middle of its foot, so it can be picked up and moved."""
    for k in list(o.users_collection): k.objects.unlink(o)
    C[next(g for g, starts in GROUP.items() if name.startswith(starts))].objects.link(o); o.name = o.data.name = "ROOM_" + name.replace(" ", "_")
    if len(o.data.vertices) and not any(o.location) and not any(o.rotation_euler):
        v = [q.co for q in o.data.vertices]; lo, hi = (Vector([f(p[i] for p in v) for i in range(3)]) for f in (min, max)); mid = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)); o.data.transform(Matrix.Translation(-mid)); o.location = mid
for t, os_ in sorted(pieces.items()):
    bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
    if len(os_) > 1: bpy.ops.object.join()
    settle(os_[0], t)
settle(bpy.data.objects["robotHead"], "Robot head")
for o in list(room.objects): settle(o, {"picture_banner": "Banner picture", "picture_ui": "Easel drawing", "picture_engine": "Desk screen engine", "picture_code": "Desk screen code"}[o.name])
bpy.data.collections.remove(room)
light = open(os.path.join(ROOT, "tools", "blender", "31_workshop_light.py"), encoding="utf8").read().split("def bake_room")[0]; exec(compile(light, "31_workshop_light.py", "exec"), space)   # the same lamps the room was lit with
lamps = bpy.data.collections.new("ROOM_LIGHTS"); bpy.context.scene.collection.children.link(lamps)
for o in [o for o in bpy.data.objects if o.type == "LIGHT"]:
    for k in list(o.users_collection): k.objects.unlink(o)
    if o.name == "SUN" or o.name.startswith(("SKY", "FRONT")): bpy.data.objects.remove(o)              # outside, the world has its own sun and sky
    else: lamps.objects.link(o); o.name = o.data.name = "ROOM_Light_" + o.name
print("PIECES", {c.name: {o.name[5:]: len(o.data.polygons) for o in c.objects} for c in C.values()}, flush=True)
