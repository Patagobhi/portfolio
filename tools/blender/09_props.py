"""Finishes the scooter and the four game cabinets: every knife-sharp edge becomes a small rounded one that catches the light.
Always start from the plain shapes, or the edges are rounded twice:
  npm run assets -- scooter machines  ->  node tools/blender/prepare-import.mjs  ->  this file in Blender with ROOT defined  ->  node tools/blender/finish-export.mjs scooter machines"""
import bpy, bmesh, math, os
IMP, OUT = (os.path.join(ROOT, "blender-projects", d) for d in ("_import", "_export"))
sc = bpy.data.scenes["Scene"]; bpy.context.window.scene = sc
SHOW = {"scooter": lambda n: n, "machines": lambda n: "PRJ_Cabinet_" + n}   # the same objects as shown in the project
result = {}
for name, width in (("scooter", .0035), ("machines", .011)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(IMP, name + ".glb"), merge_vertices=False, import_shading="NORMALS")
    objs = [o for o in bpy.data.objects if o not in before]; meshes = [o for o in objs if o.type == "MESH"]
    for o in meshes:
        me = o.data; me.calc_loop_triangles(); was = len(me.loop_triangles)
        if me.has_custom_normals: me.normals_split_custom_set_from_vertices([(0, 0, 0)] * len(me.vertices)); me.attributes.remove(me.attributes["custom_normal"])
        old = me.attributes["_LIGHT"]; kind = old.data_type; width4 = len(getattr(old.data[0], "color", getattr(old.data[0], "vector", [0])))   # the painted light differs from face to face: keep it per corner, or welding smears it
        read = "color" if hasattr(old.data[0], "color") else "vector" if hasattr(old.data[0], "vector") else "value"
        vals = [tuple(getattr(d, read)) if width4 > 1 else getattr(d, read) for d in old.data]; me.attributes.remove(old)
        new = me.attributes.new("_LIGHT", kind, "CORNER")
        for l in me.loops: setattr(new.data[l.index], read, vals[l.vertex_index])
        bm = bmesh.new(); bm.from_mesh(me)
        for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
        for f in bm.faces: f.smooth = True
        for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38)) or len(e.link_faces) != 2
        bm.to_mesh(me); bm.free()
        m = o.modifiers.new("Rounded edges", "BEVEL"); m.width = width; m.segments = 1; m.limit_method = "ANGLE"; m.angle_limit = math.radians(38); m.use_clamp_overlap = True; m.harden_normals = True; m.miter_outer = "MITER_ARC"
        n = o.modifiers.new("Flat faces stay flat", "WEIGHTED_NORMAL"); n.keep_sharp = True
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
        for k in (m.name, n.name): bpy.ops.object.modifier_apply(modifier=k)
        t = o.modifiers.new("t", "TRIANGULATE"); t.keep_custom_normals = True; bpy.ops.object.modifier_apply(modifier="t")
        o.data.calc_loop_triangles(); result[o.name] = [was, len(o.data.loop_triangles), [a.name for a in o.data.attributes if not a.name.startswith(".")]]
        o["key"] = o.name.split(".")[0]
    clash = {}                                                                   # exported names must match the ones the site asks for
    for o in meshes:
        old = bpy.data.objects.get(o["key"])
        if old and old is not o: clash[old] = old.name; old.name = old.name + "_shown"
        o.name = o.data.name = o["key"]; o.name = o["key"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False)
    for o in meshes:                                                             # show the finished mesh in the project too
        t = clash and next((q for q, n in clash.items() if n == o["key"]), None) or bpy.data.objects.get(SHOW[name](o["key"]))
        if t and t is not o:
            mats = [s.material for s in t.material_slots]; t.data = o.data
            for i, mt in enumerate(mats[:len(t.material_slots)]): t.material_slots[i].material = mt
    for o in objs: bpy.data.objects.remove(o, do_unlink=True)
    for o, n in clash.items(): o.name = n
