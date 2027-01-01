"""Light for the workshop: low sun through the west windows, warm sky, lanterns, the strip over the desk. Bakes it into one picture (second uv set) and exports the room.
Runs in the same file as 30_workshop.py. LIGHTS_ONLY = True stops after placing the lamps."""
L_ = collection("ROOM_Lights"); SUNDIR = np.array((-.86, .34, .32)); SUNDIR /= np.linalg.norm(SUNDIR); sc = bpy.context.scene
w = bpy.data.worlds.new("room"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.02, .018, .03, 1)
light("SUN", "SUN", tuple(SUNDIR * 20), (0, 0, 0), 15, (1, .70, .42), .018)
for i in range(3): z = WIN["z0"] + (i + .5) * (WIN["z1"] - WIN["z0"]) / 3; light(f"SKY{i}", "AREA", (-X - .12, 2.07, z), (0, 1.5, z), 170, (1, .78, .60), 1.45)
for e in (-1, 1): light(f"FRONT{e}", "AREA", (e * 3.15, 1.68, Z + .1), (e * 3.15, 1.4, 0), 26, (1, .62, .40), 1.2)
light("CROWN", "AREA", (-3.2, 3.3, .9), (.3, 3.0, -2.4), 70, (1, .80, .52), 1.3)
light("BLIND", "AREA", (X - .09, 1.74, -1.65), (0, 1.5, -1.65), 30, (1, .42, .15), 1.0); light("STRIP", "AREA", (X - .10, 2.95, -1.65), (X - .5, 2.2, -1.65), 20, (1, .62, .28), .8)
for i, (x, y, z) in enumerate(LAMPS): light(f"LAMP{i}", "POINT", (x, y - .05, z), (x, 0, z), 55, (1, .62, .30), .10)
for i, (p, c) in enumerate(HANG): light(f"GEM{i}", "POINT", tuple(p), (0, 0, 0), 3.0, c, .05)
light("GEMT", "POINT", (GX + .32, 1.12, GZ - .15), (0, 0, 0), 3.5, (.1, .6, 1), .05); light("GEMB", "POINT", (2.05, .92, -3.60), (0, 0, 0), 3, (.35, .35, 1), .06); light("MON", "AREA", (X - .75, 1.25, -1.66), (0, 1.1, -1.66), 7, (.55, .45, 1), .9); light("EASEL", "AREA", (EX - .03, 1.45, EZ + .15), (EX - .6, 1.3, 0), 4, (.4, .7, 1), .7)
for o in ("room_lamp", "room_pane"):
    if o in bpy.data.objects: bpy.data.objects[o].visible_shadow = False; bpy.data.objects[o].visible_diffuse = False
if "room_pane" in bpy.data.objects: bpy.data.objects["room_pane"].hide_render = True

def bake_room(size=2048, samples=384, vsamples=768):
    """Three passes: lamps and sky direct, everything that bounces, and the sun alone. Pictures for the big surfaces, corners for the small ones."""
    import time; t0 = time.time(); D = bpy.data.objects; lamps = [o for o in bpy.context.scene.objects if o.type == "LIGHT"]; sun = D["SUN"]; cyc = cycles(samples, False); cyc.cycles.max_bounces = 6; cyc.cycles.diffuse_bounces = 5; cyc.cycles.sample_clamp_indirect = 6; cyc.cycles.use_adaptive_sampling = False; bk = cyc.render.bake; bk.margin = 3; bk.use_clear = True; bk.use_selected_to_active = False
    big, small, leaf, head = D["room_baked"], D["room_solid"], D["room_leaves"], D["robotHead"]
    probe = leaf.copy(); probe.data = leaf.data.copy(); leaf.users_collection[0].objects.link(probe); probe.name = "leaf_probe"; probe.data.materials.clear(); probe.data.materials.append(principled("probe", (.8, .8, .8), 1)); [setattr(probe, f"visible_{k}", False) for k in ("camera", "diffuse", "glossy", "transmission", "volume_scatter", "shadow")]
    img = bpy.data.images.new("bake", size, size, float_buffer=True, is_data=True); nt = big.data.materials[0].node_tree; tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = img; nt.nodes.active = tx; big.data.uv_layers.active = big.data.uv_layers["light"]; out = {}
    for tag, on, flt in (("lamp", [l for l in lamps if l is not sun], {"DIRECT"}), ("bounce", lamps, {"INDIRECT"}), ("sun", [sun], {"DIRECT"})):
        for l in lamps: l.hide_render = l not in on
        cyc.cycles.samples = samples if tag != "sun" else 128; bk.target = "IMAGE_TEXTURES"; active(big); bpy.ops.object.bake(type="DIFFUSE", pass_filter=flt); a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); out[tag] = a.reshape(size, size, 4)[..., :3].copy()
        cyc.cycles.samples = vsamples if tag != "sun" else 256; bk.target = "VERTEX_COLORS"
        for o in (small, probe, head):
            me = o.data; q = me.color_attributes.new("bk_" + tag, "FLOAT_COLOR", "CORNER"); me.color_attributes.active_color = q; active(o); bpy.ops.object.bake(type="DIFFUSE", pass_filter=flt); q = me.color_attributes["bk_" + tag]; a = np.empty(len(me.loops) * 4, np.float32); q.data.foreach_get("color", a); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", lv); a = a.reshape(-1, 4)[:, :3]; c = np.zeros((len(me.vertices), 3)); k = np.zeros(len(me.vertices)); np.add.at(c, lv, a); np.add.at(k, lv, 1); out[(tag, o.name)] = c / np.maximum(k, 1)[:, None]
        print("BAKED", tag, round(time.time() - t0, 1), flush=True)
    for l in lamps: l.hide_render = False
    nt.nodes.remove(tx); np.savez(os.path.join(OUT, "workshop_light.npz"), **{"_".join(k) if isinstance(k, tuple) else k: v for k, v in out.items()}); D.remove(probe); return out

def finish_room(GAIN=1.0):
    """Light into the files the game reads: two pictures, and _LIGHT (rgb = sqrt(light / 4), a = material number and sunlight) for everything small."""
    z = np.load(os.path.join(OUT, "workshop_light.npz")); D = bpy.data.objects; SUNL = np.array((1, .70, .42)) * 15 / math.pi; enc = lambda v: np.sqrt(np.clip(v * GAIN / 4, 0, 1)); sunl = lambda v: np.clip((v / SUNL).mean(-1), 0, 1)
    def save(name, a):
        h, w = a.shape[:2]; px = np.ones((h, w, 4), np.float32); px[..., :3] = a if a.ndim == 3 else a[..., None]; i = bpy.data.images.new(name, w, h, is_data=True); i.pixels.foreach_set(px.ravel()); i.filepath_raw = os.path.join(OUT, name + ".png"); i.file_format = "PNG"; i.save()
    save("workshop-light", enc(z["lamp"] + z["bounce"])); save("workshop-sun", sunl(z["sun"]))
    for o in [D["room_baked"], D["room_solid"], D["room_leaves"], D["robotHead"]]:
        me = o.data; n = len(me.vertices); q = me.attributes["_LIGHT"]; a = np.empty(n * 4, np.float32); q.data.foreach_get("color", a); a = a.reshape(-1, 4); m = np.round(a[:, 3] * 16) if a[:, 3].max() > .95 or "done" not in o else None; key = "leaf_probe" if o.name == "room_leaves" else o.name
        if "lamp_" + key in z: a[:, :3] = enc(z["lamp_" + key] + z["bounce_" + key]); s_ = sunl(z["sun_" + key])
        else: s_ = np.zeros(n)
        a[:, 3] = (m * 15 + s_ * 14) / 255; q.data.foreach_set("color", a.ravel()); o["done"] = 1
        for k in [c.name for c in me.color_attributes if c.name.startswith("bk_")]: me.color_attributes.remove(me.color_attributes[k])
        me.color_attributes.active_color = me.color_attributes["Col"]; print(o.name, "light", a[:, :3].mean(0).round(3), "sun", round(float(s_.mean()), 3))
    print("PICTURE mean", enc(z["lamp"] + z["bounce"])[z["bounce"].sum(-1) > 0].mean(0).round(3), flush=True)

def export_room():
    os_ = [o for o in bpy.data.objects if o.type == "MESH" and o.users_collection[0].name == "ROOM_Workshop"]; active(*os_)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "workshop.glb"), export_format="GLB", use_selection=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_materials="EXPORT", export_image_format="NONE", export_animations=False, export_yup=True)

if not globals().get("LIGHTS_ONLY"):
    if not globals().get("SAME_LIGHT"): bake_room(**globals().get("BAKE", {}))      # SAME_LIGHT: only colours changed, take the light of the last bake
    finish_room(); export_room()
