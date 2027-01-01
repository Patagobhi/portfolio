"""Paints the player: one UV layout, then colour, normal and occlusion/roughness pictures worked out for every texel from where it lies on the body.
Runs after 10_hero.py with ROOT defined. Writes blender-projects/_export/hero_*.png and leaves one mesh, CHR_Simant, with the finished material."""
import os, sys; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit; importlib.reload(simkit); from simkit import *
OUT = os.path.join(ROOT, "blender-projects", "_export"); os.makedirs(OUT, exist_ok=True); SIZE = globals().get("SIZE", 2048)
IDS = ["hoodie", "trousers", "pocket", "tee", "head", "neck", "ear", "hand", "hair", "brow", "lash", "white", "iris", "pupil", "glint", "cushion", "shell", "ring", "disc", "yoke", "clip", "band", "pad", "sole", "upper", "strap", "tab", "low", "tongue", "sock", "string", "tip", "eyelet", "bag", "panel", "screen", "bpocket", "bflap", "belt", "buckle", "web", "handle"]; I = {k: i for i, k in enumerate(IDS)}
C = bpy.data.collections["CHARACTER_Simant"]
for o in C.objects: o.data.materials.clear()
body = join([o for o in C.objects if o.type == "MESH"], "CHR_Simant"); me = body.data
# ---- one layout; the face gets the most room, flat colours the least
SCALE = dict(head=1.75, neck=.6, ear=.4, hair=.62, white=.5, iris=.5, pupil=.4, glint=.3, lash=.4, brow=.5, cushion=.5, yoke=.4, pad=.4, sock=.4, sole=.7, tee=.6, hand=.9, string=.5, tip=.5, eyelet=.5, web=.6, handle=.5, belt=.5)
active(body); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.001, area_weight=.3); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode="OBJECT")
n = len(me.loops); uv = np.empty(n * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); lv = np.empty(n, np.int32); me.loops.foreach_get("vertex_index", lv); part = np.empty(len(me.vertices), np.float32); me.attributes["part"].data.foreach_get("value", part)
k = np.array([SCALE.get(p, 1) for p in IDS])[np.round(part[lv]).astype(int)]; me.uv_layers.active.data.foreach_set("uv", (uv * k[:, None]).astype(np.float32).ravel())
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=.0022, shape_method="AABB"); bpy.ops.object.mode_set(mode="OBJECT"); me.uv_layers.active.name = "UVMap"

# ---- what lies under each texel
s = cycles(1, False); s.render.bake.margin = 6; s.render.bake.margin_type = "EXTEND"; s.render.bake.use_selected_to_active = False
mat = bpy.data.materials.new("M_Simant"); mat.use_nodes = True; nt = mat.node_tree; me.materials.append(mat); me.polygons.foreach_set("material_index", np.zeros(len(me.polygons), np.int32))
def bake(make, samples=1):
    nt.nodes.clear(); out = nt.nodes.new("ShaderNodeOutputMaterial"); im = bpy.data.images.new("bake", SIZE, SIZE, float_buffer=True, alpha=True); im.colorspace_settings.name = "Non-Color"; t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; nt.nodes.active = t; s.cycles.samples = samples; kind = "EMIT"
    if make == "AO": nt.links.new(nt.nodes.new("ShaderNodeBsdfDiffuse").outputs[0], out.inputs[0]); kind = "AO"
    else: e = nt.nodes.new("ShaderNodeEmission"); nt.links.new(make(nt), e.inputs[0]); nt.links.new(e.outputs[0], out.inputs[0])
    active(body); bpy.ops.object.bake(type=kind); a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(SIZE, SIZE, 4)
def geo(which): return lambda nt: nt.nodes.new("ShaderNodeNewGeometry").outputs[which]
def attrs(nt):
    c = nt.nodes.new("ShaderNodeCombineXYZ")
    for i, a in enumerate(("part", "lock_s", "lock_a")): q = nt.nodes.new("ShaderNodeAttribute"); q.attribute_name = a; nt.links.new(q.outputs["Fac"], c.inputs[i])
    return c.outputs[0]
def lid(nt): q = nt.nodes.new("ShaderNodeAttribute"); q.attribute_name = "lock_id"; return q.outputs["Fac"]
s.world = s.world or bpy.data.worlds.new("w"); s.world.light_settings.distance = .16
pos = bake(geo("Position")); P = np.stack([pos[..., 0], pos[..., 2], -pos[..., 1]], -1); nn = bake(geo("Normal")); N = np.stack([nn[..., 0], nn[..., 2], -nn[..., 1]], -1); at = bake(attrs); ids = bake(lid)[..., 0]; s.cycles.use_denoising = False; ao = bake("AO", 96)[..., 0]
part = np.round(at[..., 0]).astype(int); LS, LA = at[..., 1], at[..., 2]; X, Y, Z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(X); used = np.linalg.norm(N, axis=-1) > .5
def box_blur(a, r):
    for ax_ in (0, 1): c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax_ else (0, 0) for k in range(2)], mode="edge"), axis=ax_); a = (np.take(c, range(2 * r + 1, c.shape[ax_]), ax_) - np.take(c, range(0, c.shape[ax_] - 2 * r - 1), ax_)) / (2 * r + 1)
    return a
w_ = used.astype(np.float32); ao = box_blur(ao * w_, 2) / np.maximum(box_blur(w_, 2), 1e-3)

# ---- noise in space, so nothing breaks at a seam
rngs = np.random.default_rng(3); G = rngs.random((64, 64, 64)).astype(np.float32)
def vnoise(Q):
    i = np.floor(Q).astype(int); f = Q - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b_ in (0, 1):
            for c in (0, 1): r = r + G[(i[..., 0] + a) & 63, (i[..., 1] + b_) & 63, (i[..., 2] + c) & 63] * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b_ else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return r
n1, n2, n3 = vnoise(P * 9 + 5), vnoise(P * 38), vnoise(P * 230)
col = np.zeros((SIZE, SIZE, 3), np.float32); rough = np.full((SIZE, SIZE), .7, np.float32); H = np.zeros((SIZE, SIZE), np.float32)          # H: fine relief in metres
M = lambda *k: np.isin(part, [I[a] for a in k]); hexc = lambda h: lin(h).astype(np.float32)
def put(m, c, r=None):
    global col; c = np.asarray(c, np.float32); col[m] = c[m] if c.ndim == 3 else c
    if r is not None: rough[m] = r
blend = lambda a, b_, t: a * (1 - t[..., None]) + b_ * t[..., None]
line = lambda d, w: np.exp(-(d / w) ** 2)                                     # a soft line where d = 0
stitch = lambda d, along, w=.0011, pitch=.0055: line(d, w) * smooth(.25, .5, np.abs((along / pitch) % 1 - .5) * 2)
TWO = .00042; weave = (np.sin(X / TWO) * np.sin(Y / TWO) * .5 + np.sin(Z / TWO) * np.sin(Y / TWO) * .5)

# hoodie
SH, EL, WR = np.array((.150, 1.185, 0.)), np.array((.300, 1.005, 0.)), np.array((.430, .855, .008)); AP = np.stack([ax, Y, Z], -1); d1, d2 = EL - SH, WR - EL; L1, L2 = np.linalg.norm(d1), np.linalg.norm(d2); d1, d2 = d1 / L1, d2 / L2; u2 = (AP - EL) @ d2; m = M("hoodie")
seam = np.where(Y > 1.085, ax - (.142 + (Y - 1.085) * .24), ax - (.142 + (1.085 - Y) * .55)); torso_ = m & (seam < 0); arm_ = m & (seam >= 0); hoodpart = m & (((Z < -.098) & (Y > 1.10) & (ax < .17) & (seam < .03)) | (Y > 1.245) | ((Y > 1.212 - .020 * smooth(.02, .11, Z) + .9 * np.maximum(0, .0) ) & (ax < .135) & (Z > .02) & (Y > 1.208 + .10 * np.maximum(0, .0))))
edge = .147 - .064 * np.sqrt(np.clip(1 - ((Y - 1.052) / .128) ** 2, 0, 1)); pan = np.where(Z > 0, ax - edge, ax - (.147 - .058 * np.sqrt(np.clip(1 - ((Y - 1.040) / .135) ** 2, 0, 1)))); panel = torso_ & ~hoodpart & (pan > 0) & (np.abs(Y - 1.05) < .1285)
OR, PU = hexc("#f26d16"), hexc("#35206f"); tone = blend(OR, hexc("#ff8a2c"), np.clip((n1 - .35) * .9, 0, 1)); tone = blend(tone, hexc("#d9500c"), np.clip((.5 - n2) * .5, 0, 1)); put(m, tone, .82); put(panel, blend(PU, hexc("#4a2f95"), np.clip(n1 * .8, 0, 1)), .8)
fine = m & ~hoodpart; H[m] += (weave * .00012)[m]; near = torso_ & ~hoodpart & (np.abs(Y - 1.05) < .135)
H[near] -= (line(pan, .0016) * .0016)[near]; H[near] += (stitch(pan + .0042, Y) * .0007)[near]; col[near] *= (1 - .45 * line(pan, .0013) * (np.abs(Y - 1.05) < .128))[near][:, None]
H[fine] -= (line(seam, .0016) * .0018)[fine]; col[fine] *= (1 - .35 * line(seam, .0014))[fine][:, None]; H[fine] += (stitch(seam - .0045, Y) * .0006)[fine]
cuff = arm_ & (u2 > L2 * .865); an = np.arctan2(Z, (AP - WR) @ np.cross(d2, (0, 0, 1))); H[cuff] += (np.sin(an * 34) * .0009)[cuff]; col[cuff] *= (.86 + .14 * np.sin(an * 34))[cuff][:, None]; H[arm_] -= (line(u2 - L2 * .865, .002) * .002)[arm_]
hem = torso_ & (Y < .906); an = np.arctan2(Z * 1.5, X); H[hem] += (np.sin(an * 84) * .0009)[hem]; col[hem] *= (.86 + .14 * np.sin(an * 84))[hem][:, None]; H[torso_] -= (line(Y - .906, .002) * .002)[torso_]
pw = .078 + np.clip((.985 - Y) / .085, 0, 1) * .038; pk = torso_ & (Z > .03) & (Y > .90) & (Y < .992); dp = np.minimum(pw - ax, .985 - Y); H[pk] -= (line(dp, .0013) * .0010)[pk]; H[pk] += (stitch(dp - .0055, np.where(pw - ax < .985 - Y, Y, X)) * .0007)[pk]; col[pk] *= (1 - .30 * line(dp, .0012))[pk][:, None]; col[pk] *= (1 - .18 * stitch(dp - .0055, np.where(pw - ax < .985 - Y, Y, X)))[pk][:, None]
inside = m & (Y > 1.19) & (np.hypot(X / .092, (Z + .004) / .076) < 1) & (N[..., 0] * X + N[..., 2] * Z < 0); col[inside] *= .62
# trousers and the tee
m = M("trousers", "pocket"); put(m, blend(hexc("#272058"), hexc("#372f7c"), np.clip((n1 - .3) * 1.1, 0, 1)), .86); H[m] += (weave * .00014 + (n3 - .5) * .0002)[m]; t = M("trousers"); knee = np.clip((.76 - Y) / .325, 0, 1); cx = .090 + .022 * knee; outs = t & (ax > cx) & (Y > .19) & (Y < .88); H[outs] -= (line(Z + .002, .0012) * .0010)[outs]; H[outs] += (stitch(Z - .003, Y) * .0006 + stitch(Z + .007, Y) * .0006)[outs]; col[outs] *= (1 - .3 * line(Z + .002, .0012))[outs][:, None]
ins = t & (ax < cx) & (Y > .19) & (Y < .70) & (Z > -.05); H[ins] -= (line(Z, .0012) * .0008)[ins]; fly = t & (Z > 0) & (Y > .74) & (ax < .05); H[fly] -= (line(X, .0012) * .0010)[fly]; q = X - .026 + np.maximum(0, .775 - Y) * .7; H[fly] += (stitch(q, Y) * .0007)[fly]; col[fly] *= (1 - .25 * line(X, .0012))[fly][:, None]
slash = t & (Z > .01) & (Y > .775) & (Y < .875) & (ax > .08); q = ax - .140 + (.87 - Y) * .28 * -1 - .0; H[slash] -= (line(q, .0014) * .0014)[slash]; col[slash] *= (1 - .35 * line(q, .0014))[slash][:, None]
c2 = t & (Y < .212); an = np.arctan2(Z + .006, ax - .1235); H[c2] += (np.sin(an * 30) * .0008)[c2]; col[c2] *= (.86 + .14 * np.sin(an * 30))[c2][:, None]; H[t] -= (line(Y - .213, .002) * .002)[t]
m = M("tee"); put(m, hexc("#ece6ec"), .8); H[m] += (weave * .0001)[m]; H[m] -= (line(Y - .826, .0011) * .0007)[m]; col[m] *= (1 - .14 * line(Y - .826, .0010))[m][:, None]
# skin
SK = hexc("#cf7446"); m = M("head", "neck", "ear", "hand"); put(m, blend(SK, hexc("#d98453"), np.clip((n1 - .4) * .8, 0, 1)), .52); h = M("head"); red = .55 * np.exp(-((ax - .083) / .030) ** 2 - ((Y - 1.408) / .022) ** 2) + .42 * np.exp(-(X / .018) ** 2 - ((Y - 1.412) / .014) ** 2) + .18 * np.exp(-(X / .030) ** 2 - ((Y - 1.338) / .012) ** 2); red *= smooth(0, .06, Z); col[h] = blend(col, hexc("#d4512f"), np.clip(red, 0, 1))[h]
curve = 1.3745 + 8.5 * X * X; fr = h & (Z > .08); lip = np.exp(-((Y - curve + .0065) / .0052) ** 2) * (1 - smooth(.018, .030, ax)) * .34; col[fr] = blend(col, hexc("#a8472f"), lip)[fr]; mouth = np.exp(-((Y - curve) / .0019) ** 4) * (1 - smooth(.031, .0375, ax)); col[fr] = blend(col, hexc("#571d17"), mouth * .96)[fr]; H[fr] -= (mouth * .0016)[fr]
sock = np.exp(-((ax - .0665) / .044) ** 2 - ((Y - 1.476) / .028) ** 2) * smooth(.05, .1, Z) * .28; col[h] = blend(col, hexc("#9c4a2c"), sock)[h]; under = h & (Y > 1.52); col[under] *= .9
H[m] += ((n3 - .5) * .00010)[m]; hd = M("hand"); col[hd] = blend(col, hexc("#c15c36"), np.clip((1 - ao) * .8, 0, .6))[hd]
m = M("neck"); col[m] *= .84
# hair: dark at the root, warmer toward the tip, fine strands along every lock
m = M("hair"); st = np.sin(LA * 9 + ids * 40) * .5 + np.sin(LA * 23 + ids * 90) * .5; c = blend(hexc("#1d1120"), hexc("#3d2733"), np.clip(LS * .85 + .07 * st + (ids - .5) * .25, 0, 1)); put(m, c, .46); rough[m] += (.06 * st)[m]; H[m] += (st * .00035)[m]; put(M("brow", "lash"), hexc("#1c0f18"), .6)
# eyes
put(M("white"), hexc("#f6f1f1"), .22); m = M("white"); top = smooth(1.462, 1.490, Y); col[m] *= (1 - .42 * top)[m][:, None]
m = M("iris"); rr = np.hypot(ax - .063, Y - 1.4535) / .0285; c = blend(hexc("#4a2413"), hexc("#241008"), np.clip(rr * 1.1 - .1, 0, 1)); c = blend(c, hexc("#8a4a22"), np.clip((1.4535 - Y) / .026, 0, 1) * np.clip(1 - np.abs(rr - .72) * 3.2, 0, 1)); put(m, c, .16); put(M("pupil"), hexc("#090506"), .12); put(M("glint"), (1, 1, 1), .3)
# headphones
WH = hexc("#e9e4ee"); put(M("shell", "clip", "band"), WH, .38); put(M("cushion", "pad"), hexc("#37344f"), .8); m = M("cushion", "pad"); H[m] += ((n3 - .5) * .0004)[m]; put(M("yoke"), hexc("#6f7488"), .4); put(M("disc"), hexc("#6b7385"), .45); put(M("ring"), hexc("#27e3f2"), .3); m = M("band"); H[m] -= (line(Z + .030 - .016, .001) * .0005 + line(Z + .030 + .016, .001) * .0005)[m]
# shoes, in their own space
a = math.radians(11); sx, sz = ax - .1235, Z + .004; sx, sz = sx * math.cos(a) - sz * math.sin(a), sx * math.sin(a) + sz * math.cos(a); TE, TD = hexc("#229db8"), hexc("#157a98")
m = M("upper"); put(m, blend(TE, hexc("#3bb4cc"), np.clip((n1 - .35), 0, 1)), .55); cap_ = sz - (.118 - .30 * np.maximum(0, .085 - Y) + .9 * sx ** 2 * 6); heelw = np.minimum(.112 - Y, -.052 - sz - (Y - .05) * .1); vamp = m & (sz > .070) & (sz < .123) & (np.abs(sx) < .030) & (cap_ < -.004); 
for d, c in ((cap_, WH), (heelw, WH)): k_ = m & (d > 0); col[k_] = c; rough[k_] = .5; H[m] -= (line(d, .0014) * .0014)[m]; H[k_] += .0006; H[m] += (stitch(d - .004, sx + Y) * .0006)[m]; col[m] *= (1 - .30 * line(d, .0011))[m][:, None]
col[vamp] = hexc("#7d8aa0"); q = .040 - np.abs(sz - .02) ; side_ = m & (cap_ < -.008) & (heelw < -.006) & (Y > .05); q = Y - (.088 + .35 * (sz + .02)); H[side_] -= (line(q, .0012) * .0010)[side_]; lowp = side_ & (q < 0) & (np.abs(sx) > .02); col[lowp] = blend(col, TD, np.full_like(X, .75))[lowp]
ank = m & (Y > .150) & (np.hypot(sx / .036, (sz + .018) / .046) < 1.0); col[ank] = hexc("#3a3f63")
put(M("strap", "low"), blend(TE, TD, np.full_like(X, .35)), .6); m = M("strap", "low"); H[m] += (weave * .0001)[m]; put(M("tab"), WH, .6); put(M("tongue"), hexc("#8d97ab"), .7); put(M("sock"), SK * .9, .6)
m = M("sole"); put(m, hexc("#ece7ee"), .55); g = m & (np.abs(Y - .0345) < .006); col[g] *= (1 - .35 * line(Y - .0345, .0022))[g][:, None]; H[m] -= (line(Y - .0345, .0016) * .0012)[m]; tr = m & (Y < .012); H[tr] += (np.sign(np.sin(sz * 420)) * .0008)[tr]; fs = m & (sz > .03) & (sz < .13) & (Y > .012) & (Y < .030); H[fs] += (np.sin(sz * 520) * .0004)[fs]
# strings, backpack
m = M("string"); put(m, hexc("#efe9ee"), .8); H[m] += (np.sin(Y * 1900 + np.arctan2(Z - .11, ax - .044) * 2) * .0005)[m]; put(M("tip", "eyelet"), hexc("#b9b2b6"), .34)
m = M("bag", "bpocket", "bflap", "web", "handle"); put(m, blend(hexc("#43249a"), hexc("#5836b8"), np.clip((n1 - .3) * 1.1, 0, 1)), .78); H[m] += (weave * .00018)[m]; put(M("web"), hexc("#2c1a70"), .8); put(M("panel"), hexc("#171338"), .34); put(M("screen"), hexc("#48e4ff"), .3); put(M("belt"), hexc("#221a4c"), .7); put(M("buckle"), hexc("#e3a02c"), .36)
m = M("bag"); q = ax - .096; H[m] -= (line(Z + .158, .0016) * .0016)[m]; col[m] *= (1 - .3 * line(Z + .158, .0014))[m][:, None]; H[m] += (stitch(np.abs(Z + .158) - .006, X + Y) * .0007)[m]; b_ = m & (Z < -.20); q = np.minimum(.088 - ax, np.minimum(Y - .872, 1.136 - Y)); H[b_] += (stitch(q, X + Y) * .0007)[b_]
m = M("bpocket"); q = np.minimum(.072 - ax, np.minimum(Y - .896, .990 - Y)); H[m] += (stitch(q, X + Y) * .0007)[m]; m = M("bflap"); q = Y - .974; H[m] += (stitch(q, X) * .0007)[m]; m = M("web"); H[m] += (np.sin((X + Y + Z) * 900) * .0003)[m]

# ---- creases darken, raised folds catch a little light
cav = np.clip(1 - ao, 0, 1); cloth = M("hoodie", "trousers", "pocket", "tee", "bag", "web"); tint = blend(np.ones_like(col), np.array((.62, .42, .55), np.float32), np.clip(cav * .75, 0, 1)); keep = ~M("ring", "screen", "glint", "iris", "pupil"); col[keep] *= tint[keep]; col = np.clip(col, 0, 1); col[cloth] *= (.93 + .14 * n2)[cloth][:, None]; col[m] = col[m]
# ---- relief -> tangent-space normals. Texel size on the body comes from the position picture.
def step(a, ax_): return (np.roll(a, -1, ax_) - np.roll(a, 1, ax_)) * .5
same = lambda ax_: (np.roll(part, -1, ax_) == part) & (np.roll(part, 1, ax_) == part) & used; du = np.linalg.norm(step(P, 1), axis=-1); dv = np.linalg.norm(step(P, 0), axis=-1); ok = lambda d: (d > 1e-6) & (d < .006)
gx = np.where(same(1) & ok(du), step(H, 1) / np.maximum(du, 1e-6), 0); gy = np.where(same(0) & ok(dv), step(H, 0) / np.maximum(dv, 1e-6), 0); gx, gy = np.clip(gx, -1.6, 1.6), np.clip(gy, -1.6, 1.6); nz = 1 / np.sqrt(gx * gx + gy * gy + 1); nor = np.stack([-gx * nz, -gy * nz, nz], -1) * .5 + .5
def save(name, rgb, srgb):
    a = np.ones((SIZE, SIZE, 4), np.float32); a[..., :3] = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-8) ** (1 / 2.4) - .055) if srgb else rgb; im = bpy.data.images.get(name) or bpy.data.images.new(name, SIZE, SIZE, alpha=False); im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"; im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(OUT, name + ".png"); im.file_format = "PNG"; im.save(); im.pack(); return im
base = save("hero_color", col, True); norm = save("hero_normal", nor.astype(np.float32), False); orm = save("hero_orm", np.stack([ao, np.clip(rough, .05, 1), np.zeros_like(ao)], -1).astype(np.float32), False)
# ---- finished material; the lit parts are a material of their own
nt.nodes.clear(); o_, p = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeBsdfPrincipled"); nt.links.new(p.outputs[0], o_.inputs[0]); tx = {}
for k_, im in (("c", base), ("n", norm), ("o", orm)): tx[k_] = nt.nodes.new("ShaderNodeTexImage"); tx[k_].image = im
nm, sp = nt.nodes.new("ShaderNodeNormalMap"), nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(tx["c"].outputs[0], p.inputs["Base Color"]); nt.links.new(tx["n"].outputs[0], nm.inputs["Color"]); nt.links.new(nm.outputs[0], p.inputs["Normal"]); nt.links.new(tx["o"].outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], p.inputs["Roughness"])
glow = principled("M_SimantGlow", (.02, .5, .6), .3, 0, lin("#35e6ff"), 6); me.materials.append(glow); pv = np.empty(len(me.vertices), np.float32); me.attributes["part"].data.foreach_get("value", pv); first = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get("loop_start", first); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", lv); me.polygons.foreach_set("material_index", np.isin(np.round(pv[lv[first]]), [I["ring"], I["screen"]]).astype(np.int32)); me.update()
print("PAINTED", tris(body), "tris", flush=True)
