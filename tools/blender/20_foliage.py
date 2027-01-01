"""The island's vegetation. Step "atlas" renders the leaf picture from modelled leaves; step "plants" grows every tree, bush and rock with its distance versions and exports them.
Run with ROOT defined (and STEP = "atlas" or "plants")."""
import os, sys; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit, plants; importlib.reload(simkit); importlib.reload(plants); from simkit import *; from plants import *
OUT = os.path.join(ROOT, "blender-projects", "_export"); STEP = globals().get("STEP", "plants")

if STEP == "atlas":
    r = random.Random(4); A = collection("FOLIAGE_Atlas"); me_ = {}
    def leafmesh(name, w, e=1.0, fold=.16, n=7):
        """A pointed leaf, folded along its midrib."""
        V, F = [], []
        for j in range(n + 1): t = j / n; k = w * math.sin(math.pi * t ** .82) ** .9 * (1 - .12 * t) + .004; y = t; z = .10 * math.sin(t * 2.6); V += [(-k, y, z - fold * k), (0, y, z + .012), (k, y, z - fold * k)]
        for j in range(n): a = j * 3; F += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        o = obj(name, V, F, A); return o
    def mat(name, c0, c1):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]; g = nt.nodes.new("ShaderNodeObjectInfo"); mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[6].default_value = (c0, c0, c0, 1); mx.inputs[7].default_value = (c1, c1, c1, 1); nt.links.new(g.outputs["Random"], mx.inputs[0]); nt.links.new(mx.outputs[2], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 1; p.inputs["Specular IOR Level"].default_value = 0; return m
    LM, SM = mat("leaf", .42, .95), mat("stem", .22, .3); src = leafmesh("leaf", .30); src.data.materials.append(LM); needle = leafmesh("needle", .055, n=3); needle.data.materials.append(LM); pin = leafmesh("pinna", .16, n=5); pin.data.materials.append(LM); hide = [src, needle, pin]
    def place(o, x, y, z, rot, s, tilt=0, roll=0): d = bpy.data.objects.new("l", o.data); A.objects.link(d); d.matrix_world = Matrix.Translation(B((x, y, z))) @ Matrix.Rotation(rot, 4, "Y") @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Rotation(roll, 4, "Z") @ Matrix.Scale(s, 4)
    stem = lambda P, w: [o.data.materials.append(SM) for o in [tube("s", P, w, w, A, n=6)]]
    def cluster(cx, cy, seed, n):
        q = random.Random(seed)
        for k in range(6): a = q.random() * TAU; stem([(cx, cy, -.2), (cx + math.sin(a) * .20, cy + math.cos(a) * .2, -.15), (cx + math.sin(a) * .36, cy + math.cos(a) * .36, -.1)], .006)
        for i in range(n): f = i / n; a = i * 2.39996 + q.uniform(-.25, .25); d = .27 * (1 - f) ** .6; L = q.uniform(.18, .24) * (1.0 - .15 * f); place(src, cx + math.sin(a) * d, cy + math.cos(a) * d, f * .30, a + q.uniform(-.55, .55), L, q.uniform(-.5, .25), q.uniform(-.6, .6))
    cluster(.5, 1.5, 3, 54); cluster(1.5, 1.5, 9, 46)
    q = random.Random(5)                                                                              # pine: a stem with side twigs, needles on all of them, foot at the bottom of the cell
    def needles(P, L, dense, z):
        P = np.array(P); n = len(P)
        for j in range(n):
            d = P[min(j + 1, n - 1)] - P[max(j - 1, 0)]; a = math.atan2(d[0], d[1])
            for s_ in (-1, 1):
                for _ in range(dense): place(needle, P[j][0], P[j][1], z + q.uniform(0, .05), a + s_ * q.uniform(.45, .95), L * q.uniform(.8, 1.15) * (1 if j < n - 2 else .85), q.uniform(-.3, .3))
    main = [(.5, t, 0) for t in np.linspace(.01, .90, 34)]; stem(main, .010); needles(main, .11, 1, .1)
    for i in range(13):
        t = .05 + i * .064; L = .40 * (1 - t) ** .75 + .05
        for s_ in (-1, 1): a = s_ * q.uniform(.85, 1.05); tw = [(.5 + math.sin(a) * L * k, t + math.cos(a) * L * k * .9 + .05 * k * k, .02) for k in np.linspace(0, 1, 9)]; stem(tw, .005); needles(tw, .085, 1, .05 + .01 * i)
    main = [(1.5, t, 0) for t in np.linspace(.0, .97, 12)]; stem(main, .008)                              # fern: pinnae in pairs, longest in the lower third
    for i in range(24):
        t = .05 + i / 24 * .92; L = .43 * math.sin(math.pi * min(1, t * .80 + .17)) ** 1.1 * (1 - t * .35) + .02
        for s_ in (-1, 1): place(pin, 1.5, t, .01 * i * .2, s_ * q.uniform(1.12, 1.24), L, q.uniform(-.12, .12), s_ * .2)
    for o in hide: o.hide_render = True
    s = cycles(64); s.render.film_transparent = True; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"; w = bpy.data.worlds.new("aw"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .75; s.view_settings.view_transform = "Standard"; light("t", "SUN", (1.3, 3, 2), (1, 1, 0), 1.2, (1, 1, 1), .4); camera((1, 1, 5), (1, 1, 0), ortho=2); s.render.resolution_x = s.render.resolution_y = 1024; s.render.filepath = os.path.join(OUT, "leaf_raw.png"); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(s.render.filepath); a = np.empty(1024 * 1024 * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(1024, 1024, 4); rgb, al = a[..., :3].copy(), a[..., 3]
    solid = al > .5; fill = np.where(solid[..., None], rgb, 0); wgt = solid.astype(np.float32)                                # spread leaf colour under the gaps, so edges never turn dark
    for k in (1, 2, 4, 8, 16, 32, 64):
        f2 = sum(np.roll(fill, d, ax) for d in (-k, k) for ax in (0, 1)) + fill * 0; w2 = sum(np.roll(wgt, d, ax) for d in (-k, k) for ax in (0, 1)); new = (wgt == 0) & (w2 > 0); fill[new] = (f2[new] / w2[new][:, None]); wgt[new] = 1
    a[..., :3] = np.where(wgt[..., None] > 0, fill, .5); o = bpy.data.images.new("leaf_atlas", 1024, 1024, alpha=True); o.pixels.foreach_set(a.ravel()); o.filepath_raw = os.path.join(OUT, "leaf_atlas.png"); o.file_format = "PNG"; o.save(); print("ATLAS", round(float(solid[512:, :512].mean()), 2), round(float(solid[:512, :512].mean()), 2), round(float(solid[:512, 512:].mean()), 2), flush=True)
else:
    F = collection("VEGETATION"); atlas = bpy.data.images.load(os.path.join(OUT, "leaf_atlas.png")); mw = bpy.data.materials.new("solid"); ml = bpy.data.materials.new("leaf"); mg = principled("glow", (1, .6, .3), .5, emit=(1, .55, .25), strength=2)
    for m, img in ((mw, None), (ml, atlas)):                                                          # the same look in Blender: painted colour times picture
        m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]; vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Col"; sq = nt.nodes.new("ShaderNodeVectorMath"); sq.operation = "MULTIPLY"; nt.links.new(vc.outputs[0], sq.inputs[0]); nt.links.new(vc.outputs[0], sq.inputs[1]); last = sq.outputs[0]; p.inputs["Roughness"].default_value = .8
        if img: t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; k = nt.nodes.new("ShaderNodeVectorMath"); k.operation = "MULTIPLY"; nt.links.new(last, k.inputs[0]); nt.links.new(t.outputs[0], k.inputs[1]); last = k.outputs[0]; tl, ms, tb, ma = (nt.nodes.new(k_) for k_ in ("ShaderNodeBsdfTranslucent", "ShaderNodeMixShader", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader")); nt.links.new(last, tl.inputs[0]); nt.links.new(p.outputs[0], ms.inputs[1]); nt.links.new(tl.outputs[0], ms.inputs[2]); ms.inputs[0].default_value = .55; nt.links.new(t.outputs[1], ma.inputs[0]); nt.links.new(tb.outputs[0], ma.inputs[1]); nt.links.new(ms.outputs[0], ma.inputs[2]); nt.links.new(ma.outputs[0], nt.nodes["Material Output"].inputs[0])
        nt.links.new(last, p.inputs["Base Color"])
    PL = {}
    for l in (0, 1, 2):
        sfx = ("", "Mid", "Far")[l]
        PL["pineA" + sfx] = pine(11, l); PL["pineB" + sfx] = pine(12, l, h=8.0, r0=1.75, tiers=15, base="#0d4f60", tip="#4fc6bd"); PL["pineC" + sfx] = pine(13, l, h=4.4, r0=1.45, tiers=9, per=9)
        PL["crimson" + sfx] = broadleaf(21, l); PL["magenta" + sfx] = broadleaf(22, l, h=4.9, spread=2.15, puffs=10, base="#6d2c7c", tip="#d97fc0", trunk=.30); PL["ember" + sfx] = broadleaf(23, l, h=3.7, spread=1.62, puffs=8, base="#9a3a20", tip="#f0a04c", trunk=.23, size=.66)
    for n, b_, t_ in (("bushTeal", "#0f5d62", "#4fd0b4"), ("bushRed", "#8c2350", "#ff7a86")):
        for l in (0, 1): PL[n + ("" if l == 0 else "Mid")] = bush(31 if n == "bushTeal" else 32, l, b_, t_)
    for l in (0, 1): PL["fern" + ("" if l == 0 else "Mid")] = fern(41, 15 if l == 0 else 7, L=.78, w=.24 if l == 0 else .40, base="#0d5a55", tip="#5fd0a0")
    for l in (0, 1, 2):
        sfx = ("", "Mid", "Far")[l]; PL["rockA" + sfx] = rock(51, l, (1.15, .78, .95)); PL["rockB" + sfx] = rock(52, l, (.86, 1.28, .84), .5); PL["rockC" + sfx] = rock(53, l, (1.1, .58, .82), .3)
    PL["slabA"], PL["slabB"] = slab(61), slab(62); PL["mushrooms"] = mushrooms(77)
    PL["flowersA"] = flowers(41, [("#ffe6c4", "#ffffff"), ("#ffd9ec", "#fff4fb")], "#ffb52e", "daisy"); PL["flowersB"] = flowers(42, [("#c93aa6", "#ff8fd0"), ("#7f4fe0", "#c9a2ff")], "#ffe08a", "spike"); PL["flowersC"] = flowers(43, [("#f0561f", "#ffb04d"), ("#e63a2c", "#ff8a4a")], "#4a1c3c", "poppy")
    def extent(p): V = np.array(p.w["v"] + p.l["v"]); return V[:, 1].max(), np.percentile(np.hypot(V[:, 0], V[:, 2]), 99.5)
    for n in [k for k in PL if k.endswith(("Mid", "Far"))]:                                                # every version is fitted to the near one: same height, same width, same foot
        (h0, r0), (h1, r1) = extent(PL[n[:-3]]), extent(PL[n])
        for g in (PL[n].w, PL[n].l): g["v"] = [(x * r0 / r1, y * h0 / h1 if y > 0 else y, z * r0 / r1) for x, y, z in g["v"]]
    for n in ("flowersA", "flowersB", "flowersC"):
        for g in (PL[n].w, PL[n].l): g["v"] = [(x * 1.45, y * 1.6, z * 1.45) for x, y, z in g["v"]]
    stats = {}
    for name, p in PL.items():
        os_ = p.build(name, F, (mw, ml, mg)); z = [v.co.z for o in os_ for v in o.data.vertices]; stats[name] = (sum(tris(o) for o in os_), round(min(z), 2), round(max(z), 2)); e = bpy.data.objects.new(name + "_root", None) if len(os_) > 1 else None
        if len(os_) > 1: join(os_, name)
        else: os_[0].name = name
    print("PLANTS", stats, flush=True)
    bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in F.objects]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "flora.glb"), export_format="GLB", use_selection=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_image_format="NONE")
