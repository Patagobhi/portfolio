"""Entry-page plates, cabinet cut-outs and the reel poster, rendered from the open scene. Needs ROOT."""
import bpy, os, math, json
from mathutils import Matrix, Vector
b = lambda x, y, z: Vector((x, -z, y))
IMG = os.path.join(ROOT, "public", "images"); sc = bpy.context.scene; rig = bpy.data.objects["RIG_Simant"]
root = bpy.data.collections["SIMANT_EXE"]; vl = bpy.context.view_layer.layer_collection.children["SIMANT_EXE"]
CHR = [bpy.data.objects["CHR_Simant"]]
im = sc.render.image_settings; sc.render.resolution_percentage = 100

def cam(name, p, t, fov):
    c = bpy.data.objects.get(name)
    if not c:
        d = bpy.data.cameras.new(name); d.sensor_fit = "VERTICAL"; d.clip_end = 1200; c = bpy.data.objects.new(name, d); bpy.data.collections["09_CAMERAS"].objects.link(c)
    c.data.angle_y = math.radians(fov); c.location = b(*p); c.rotation_euler = (b(*t) - b(*p)).to_track_quat("-Z", "Y").to_euler(); return c
def stand(p, yaw, act="Idle", f=0):
    rig.rotation_mode = "XYZ"; rig.location = b(*p); rig.rotation_euler = (0, 0, yaw); rig.animation_data.action = bpy.data.actions[act]; sc.frame_set(f)
def shot(camera, path, w, h, alpha=False, q=86):
    os.makedirs(os.path.dirname(path), exist_ok=True); sc.camera = camera; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = alpha
    im.file_format = "WEBP"; im.color_mode = "RGBA" if alpha else "RGB"; im.quality = q; sc.render.filepath = path; bpy.ops.render.render(write_still=True); sc.render.film_transparent = False

def sky_mask(src, dst):
    """Half-size plate whose alpha is 1 where the sky is: the page uses it to tuck the title behind the skyline."""
    import numpy as np
    i = bpy.data.images.load(src, check_existing=False); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., 3]
    a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4; px = np.ones((h // 2, w // 2, 4), np.float32); px[..., 3] = 1 - a
    o = bpy.data.images.new("sky_mask", w // 2, h // 2, alpha=True); o.pixels.foreach_set(px.ravel()); o.file_format = "WEBP"; o.filepath_raw = dst; o.save(); bpy.data.images.remove(o); bpy.data.images.remove(i)

def entry_plates():
    hero = cam("CAM_EntryHero", (.4, 1.9, 21.5), (.4, 5.2, 0), 42); stand((1.42, .34, 17.9), math.pi + .30)
    for o in CHR: o.hide_render = True
    shot(hero, IMG + "/entry/world.webp", 1920, 1080)
    sky = os.path.join(ROOT, "blender-projects", "_export", "skyline.webp"); shot(hero, sky, 1920, 1080, alpha=True, q=90); sky_mask(sky, IMG + "/entry/sky-mask.webp")
    for o in CHR: o.hide_render = False
    keep = {c.name: c.hide_render for c in root.children}
    for c in root.children: c.hide_render = c.name not in ("06_PLAYER_CHARACTER", "07_ANIMATIONS_AND_RIG", "08_LIGHTING")
    shot(hero, IMG + "/entry/figure.webp", 1920, 1080, alpha=True, q=90)
    for c in root.children: c.hide_render = keep[c.name]

def cabinets():
    data = json.load(open(ROOT + "/src/world/generated/machines.json", encoding="utf8")); C = Matrix.Rotation(math.pi / 2, 4, "X"); prj = bpy.data.collections["10_PORTFOLIO_OBJECTS"]
    names = {"broadcast-404": "BROADCAST 404", "orb-of-valor": "ORB OF VALOR", "aura-maxxers": "AURA MAXXERS", "clueless": "CLUELESS", "lehenga-me-ak47": "LEHENGA ME AK47", "playable-piano": "PLAYABLE PIANO"}
    for k, v in data.items():
        cab = bpy.data.objects["PRJ_Cabinet_" + k]
        for i, s in enumerate(v["signs"]):
            n = f"SIGN_{k}_{i}"
            if n in bpy.data.objects: continue
            m = s["m"]; S = Matrix([[m[r + 4 * q] for q in range(4)] for r in range(4)])
            cu = bpy.data.curves.new(n, "FONT"); cu.body = names[k].replace(" ", "\n") if s["type"] == "screen" else s["text"]; cu.align_x = cu.align_y = "CENTER"; cu.materials.append(bpy.data.materials["M_SignLetters"])
            o = bpy.data.objects.new(n, cu); prj.objects.link(o); bpy.context.view_layer.update(); z = min(s["w"] * .8 / max(o.dimensions.x, .01), s["h"] * .66 / max(o.dimensions.y, .01)); o.parent = cab
            o.matrix_parent_inverse = Matrix.Identity(4); o.matrix_basis = C @ S @ Matrix.Translation((0, 0, .012)) @ Matrix.Scale(z, 4)
    keep = {c.name: c.hide_render for c in root.children}
    for c in root.children: c.hide_render = c.name not in ("10_PORTFOLIO_OBJECTS", "08_LIGHTING")
    objs = list(prj.all_objects); bpy.context.view_layer.update()
    for k in data:
        cab = bpy.data.objects["PRJ_Cabinet_" + k]
        for o in objs: o.hide_render = not (o is cab or o.parent is cab)
        M = cab.matrix_world; lo = min((M @ Vector(c)).z for c in cab.bound_box); hi = max((M @ Vector(c)).z for c in cab.bound_box); mid = M.translation.copy(); mid.z = (lo + hi) / 2
        c = cam("CAM_Cabinet", (0, 0, 0), (0, 0, 1), 24); fwd = M.to_3x3() @ Vector((-.42, -1, .16)); c.location = mid + fwd.normalized() * (hi - lo) * 2.95; c.rotation_euler = (mid - c.location).to_track_quat("-Z", "Y").to_euler()
        shot(c, IMG + f"/exhibits/{k}.webp", 720, 720, alpha=True, q=88)
    for o in objs: o.hide_render = False
    for c in root.children: c.hide_render = keep[c.name]

def poster():
    stand((18.7, .92, -11.9), math.pi - .7 + .35, "Idle", 0); shot(cam("CAM_ReelPoster", (15.4, 2.7, -8.2), (23.4, 3.3, -19), 50), IMG + "/reel/poster.webp", 1600, 900)
def docs():
    stand((0, .05, 5.6), 0); shot(cam("CAM_StudioBeauty", (-15.6, 3.6, -7.2), (-22.6, 4.4, -19), 52), ROOT + "/docs/renders/studio.webp", 1344, 756)
