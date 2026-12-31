"""Rigs, animates and exports the player. Run in Blender after 01_build_scene.py with ROOT defined.
Angles are degrees in the web's axes (x right, y up, z forward): leg/arm forward = -x, knee back = +x."""
import bpy, os, math, json
from mathutils import Matrix, Vector, Euler

IMP, OUT = os.path.join(ROOT, "blender-projects", "_import"), os.path.join(ROOT, "blender-projects", "_export")
os.makedirs(OUT, exist_ok=True)
C3 = Matrix.Rotation(math.radians(90), 3, "X"); b = lambda x, y, z: Vector((x, -z, y))
colc, colr = bpy.data.collections["06_PLAYER_CHARACTER"], bpy.data.collections["07_ANIMATIONS_AND_RIG"]
sc = bpy.context.scene; sc.render.fps = 30

before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(IMP, "character.glb"), merge_vertices=False, import_shading="NORMALS", bone_heuristic="TEMPERANCE", disable_bone_shape=True)
new = [o for o in bpy.data.objects if o not in before]
rig = next(o for o in new if o.type == "ARMATURE"); body = next(o for o in new if o.type == "MESH" and o.name.startswith("body"))
def move(o, c):
    for k in list(o.users_collection): k.objects.unlink(o)
    c.objects.link(o)
rig.name = rig.data.name = "RIG_Simant"; body.name = body.data.name = "CHR_Simant"
move(rig, colr); move(body, colc)
for o in new:
    if o not in (rig, body): bpy.data.objects.remove(o, do_unlink=True)
for o in (body,):
    for s in o.material_slots: s.material = bpy.data.materials["M_WindowGlow" if s.material.name.startswith("glow") else "M_PaintedSurface"]
rig.data.display_type = "STICK"; rig.show_in_front = True

# ---- animation ---------------------------------------------------------------------------------------
REST = {x.name: x.matrix_local.to_3x3() for x in rig.data.bones}
for pb in rig.pose.bones: pb.rotation_mode = "QUATERNION"
def set_pose(p, frame, last={}):
    for pb in rig.pose.bones:
        e = p.get(pb.name, (0, 0, 0)); R = e if isinstance(e, Matrix) else Euler([math.radians(v) for v in e], "XYZ").to_matrix(); R = C3 @ R @ C3.transposed()
        r = REST[pb.name]; q = (r.transposed() @ R @ r).to_quaternion()
        if frame > 0 and pb.name in last and last[pb.name].dot(q) < 0: q.negate()
        last[pb.name] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert("rotation_quaternion", frame=frame, group=pb.name)
    h = rig.pose.bones["hips"]; h.location = REST["hips"].transposed() @ b(*p.get("move", (0, 0, 0))); h.keyframe_insert("location", frame=frame, group="hips")
def clip(name, frames, fn, step=1):
    a = bpy.data.actions.new(name); a.use_fake_user = True
    if not rig.animation_data: rig.animation_data_create()
    rig.animation_data.action = a
    for f in range(0, frames + 1, step): set_pose(fn(f / frames), f)
    a.use_frame_range = True; a.frame_start, a.frame_end = 0, frames
    return a
sin = lambda t: math.sin(t * math.tau); cos = lambda t: math.cos(t * math.tau)
ease = lambda t: t * t * (3 - 2 * t); mixp = lambda A, B, t: {k: tuple(x + (y - x) * t for x, y in zip(A.get(k, (0, 0, 0)), B.get(k, (0, 0, 0)))) for k in {*A, *B}}

def idle(t):
    br = sin(t); s = sin(t + .15)
    return {"move": (.006, -.012 + .005 * br, 0), "hips": (0, 0, 1.2), "chest": (1.5 - 1.6 * br, 2 * sin(t * 1), -1.5), "head": (-1 + 1.4 * sin(t - .12), 6 * sin(t + .3), 1.2 * s),
            "armL": (2 + 2 * s, 0, -31 - 1.6 * br), "foreL": (-16 - 3 * s, 0, 5), "handL": (-6, 0, 4), "armR": (4 - 2 * s, 0, 32 + 1.6 * br), "foreR": (-14 + 2 * s, 0, -5), "handR": (-4, 0, -3),
            "legL": (-4, 0, 5), "shinL": (7, 0, -2), "footL": (-3, 8, -3), "legR": (1, 0, -4), "shinR": (4, 0, 2), "footR": (-5, -8, 2)}
def gait(t, A, K, bend, lean, bob, arm, fore, twist, back=0):
    p = {}
    for s, o, m in (("L", 0, 1), ("R", .5, -1)):
        u = t + o; f = cos(u); th = -A * f - back; kn = bend + K * (.5 + .5 * cos(u - .74)) ** 2
        toe = 26 * max(0, cos(u - .53)) ** 6 - 14 * max(0, cos(u - .97)) ** 4          # push off, then heel strike
        p["leg" + s] = (th, 0, 1.5 * m); p["shin" + s] = (kn, 0, 0); p["foot" + s] = (-(th + kn) * .5 + toe, 0, -1.5 * m)
        p["arm" + s] = (arm * f + 4, 0, -30 * m); p["fore" + s] = (-fore - arm * .35 * max(0, -f), 0, 6 * m); p["hand" + s] = (-6, 0, 0)
    w = cos(t)
    p["move"] = (.010 * sin(t), -bob * .9 - bob * cos(2 * t), 0); p["hips"] = (lean * .35, twist * .5 * w, 2.2 * sin(t)); p["chest"] = (lean * .65 + 1.5 * cos(2 * t), -twist * w, -1.6 * sin(t)); p["head"] = (-lean * .7 - 1.2 * cos(2 * t - .1), twist * .45 * w, 0)
    return p
AIR = {"move": (0, .03, 0), "hips": (6, 0, 0), "chest": (4, 6, 0), "head": (-6, -4, 0), "armL": (-48, 0, 8), "foreL": (-34, 0, 6), "armR": (26, 0, 2), "foreR": (-30, 0, -6), "handR": (-6, 0, 0),
       "legL": (-62, 0, 4), "shinL": (78, 0, 0), "footL": (12, 0, 0), "legR": (12, 0, -3), "shinR": (42, 0, 0), "footR": (26, 0, 0)}
CROUCH = {"move": (0, -.17, -.03), "hips": (14, 0, 0), "chest": (17, 0, 0), "head": (-18, 0, 0), "armL": (34, 0, -22), "foreL": (-24, 0, 6), "armR": (30, 0, 24), "foreR": (-22, 0, -6),
          "legL": (-66, 0, 7), "shinL": (88, 0, 0), "footL": (-36, 4, -5), "legR": (-60, 0, -7), "shinR": (86, 0, 0), "footR": (-40, -4, 5)}
STRETCH = {"move": (0, .03, 0), "hips": (2, 0, 0), "chest": (-6, 0, 0), "head": (-8, 0, 0), "armL": (-84, 0, -4), "foreL": (-22, 0, 4), "armR": (-30, 0, 14), "foreR": (-24, 0, -4), "legL": (-14, 0, 2), "shinL": (18, 0, 0), "footL": (30, 0, 0), "legR": (12, 0, -2), "shinR": (12, 0, 0), "footR": (34, 0, 0)}
def track(keys):
    def fn(t):
        for (a, A), (c, B) in zip(keys, keys[1:]):
            if t <= c: return mixp(A, B, ease((t - a) / (c - a)))
        return keys[-1][1]
    return fn

# ---- riding the scooter: hands and feet are pinned to it, elbows and knees are solved -------------------
J = {"hips": (0, .74, 0), "chest": (0, .94, 0), "head": (0, 1.21, 0), "armL": (.165, 1.11, 0), "foreL": (.32, .93, 0), "handL": (.455, .775, .01), "legL": (.095, .7, 0), "shinL": (.115, .4, .005), "footL": (.12, .11, -.01)}
J = {k: Vector(v) for k, v in J.items()}; J.update({k[:-1] + "R": Vector((-v.x, v.y, v.z)) for k, v in list(J.items()) if k[-1] == "L"})
DECK = .139; GRIP = Vector((.215, .965, .253))                                              # measured from tools/models/scooter.mjs
rot = lambda x=0, y=0, z=0: Euler([math.radians(v) for v in (x, y, z)], "XYZ").to_matrix()
def basis(d, side):
    d = d.normalized(); n = d.cross(side).normalized(); return Matrix((d, n, d.cross(n))).transposed()
aim = lambda d0, s0, d1, s1: basis(d1, s1) @ basis(d0, s0).transposed()
def limb(A, B, C, start, goal, pole0, pole):                                                 # two bones from start to goal, bending toward pole
    l1, l2 = (J[B] - J[A]).length, (J[C] - J[B]).length; d = goal - start; L = min(d.length, (l1 + l2) * .999); u = d.normalized(); a = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    side = (pole - u * pole.dot(u)).normalized(); mid = start + u * a + side * math.sqrt(max(0, l1 * l1 - a * a)); end = start + u * L
    return aim(J[B] - J[A], pole0, mid - start, pole), aim(J[C] - J[B], pole0, end - mid, pole)
def rider(hip, lean, footR, pitchR=0, twist=0, look=0, sway=0):
    """hip: (x, y, z) of the pelvis; footR: ankle of the kicking foot; everything in the scooter's own space."""
    H = Vector(hip); G = {"hips": rot(lean * .35, twist, sway)}; G["chest"] = rot(lean, twist * .3, sway * .4); G["head"] = rot(lean * .12 + look, 0, 0)
    at = lambda b, par, o: o + G[par] @ (J[b] - J[par]); chest = at("chest", "hips", H); ank = {"L": Vector((.028, DECK + .104, .105)), "R": Vector(footR)}; yaw = {"L": 14, "R": -26 if footR[1] > .2 else -6}
    for s, m in (("L", 1), ("R", -1)):
        hand = Vector((-.10 * m, -.42, .9)).normalized(); wrist = Vector((GRIP.x * m, GRIP.y + .022, GRIP.z)) - hand * .105
        G["arm" + s], G["fore" + s] = limb("arm" + s, "fore" + s, "hand" + s, at("arm" + s, "chest", chest), wrist, Vector((0, 0, -1)), Vector((.75 * m, -.45, -.5)))
        G["hand" + s] = aim(Vector((.66 * m, -.75, .09)), Vector((0, 0, 1)), hand, Vector((-m, 0, 0)))
        G["leg" + s], G["shin" + s] = limb("leg" + s, "shin" + s, "foot" + s, at("leg" + s, "hips", H), ank[s], Vector((0, 0, 1)), Vector((.18 * m, 0, 1)))
        G["foot" + s] = rot(pitchR if s == "R" else 0, yaw[s], 0)
    par = {"chest": "hips", "head": "chest"}; [par.update({"arm" + s: "chest", "fore" + s: "arm" + s, "hand" + s: "fore" + s, "leg" + s: "hips", "shin" + s: "leg" + s, "foot" + s: "shin" + s}) for s in "LR"]
    p = {k: (G[par[k]].transposed() @ g if k in par else g) for k, g in G.items()}; p["move"] = tuple(H - J["hips"]); return p
STAND = (-.028, DECK + .104, -.17)
def ride(t):
    br = sin(t); return rider((.004 * sin(t + .2), .806 + .007 * br, -.075), 15 + 1.2 * br, STAND, 0, 6, -10 + 1.5 * sin(t - .1))
KICK = [(0, STAND, 0), (.10, (-.15, .27, .02), -8), (.20, (-.165, .125, .20), -14), (.32, (-.165, .108, .0), 0), (.46, (-.165, .118, -.26), 16), (.54, (-.16, .17, -.42), 48), (.68, (-.14, .33, -.47), 58), (.86, (-.09, .33, -.26), 22), (1, STAND, 0)]
def push(t):
    for (a, A, pa), (c, B, pb) in zip(KICK, KICK[1:]):
        if t <= c: k = (t - a) / (c - a); foot = tuple(x + (y - x) * k for x, y in zip(A, B)); pitch = pa + (pb - pa) * k; break
    w = math.sin(math.pi * min(1, t / .62)) ** 2 if t < .62 else 0
    return rider((.030 * w, .806 - .105 * w, -.075 + .05 * w), 15 + 17 * w, foot, pitch, 6 - 10 * w, -10 - 8 * w, -3 * w)
START = idle(0); add = lambda A, B: {k: tuple(x + y for x, y in zip(A.get(k, (0, 0, 0)), B.get(k, (0, 0, 0)))) for k in {*A, *B}}
def fall(t):                                                                                     # arms out for balance, legs searching for the ground
    f, g = sin(t), sin(t + .3); return {"move": (0, .02 + .006 * f, 0), "hips": (9, 0, 2 * f), "chest": (7, 3 * f, -2 * f), "head": (13, 0, 0), "armL": (-20 + 9 * f, 0, 34 + 7 * g), "foreL": (-30 - 8 * g, 0, 10), "handL": (8 * f, 0, 6), "armR": (-14 - 9 * g, 0, -36 - 7 * f), "foreR": (-32 + 8 * f, 0, -10), "handR": (-8 * g, 0, -6),
        "legL": (-46 + 7 * f, 0, 6), "shinL": (62 - 6 * f, 0, 0), "footL": (16, 0, 0), "legR": (-8 - 8 * g, 0, -6), "shinR": (44 + 8 * g, 0, 0), "footR": (24, 0, 0)}
def look(t):                                                                                     # a slow look over both shoulders, one hand up against the sun
    w = lambda a, b, c, d: ease(min(1, max(0, (t - a) / (b - a)))) * (1 - ease(min(1, max(0, (t - c) / (d - c))))); l, r = w(.04, .20, .36, .50), w(.48, .62, .82, .97); B = idle(t)
    return add(B, {"hips": (0, 5 * l - 6 * r, -1.5 * l + 1.5 * r), "chest": (-2 * r, 12 * l - 13 * r, 0), "head": (-3 * l - 8 * r, 32 * l - 34 * r, -3 * l + 3 * r), "armR": (-92 * r, 0, -6 * r), "foreR": (-98 * r, 0, 26 * r), "handR": (-8 * r, 0, 10 * r), "legL": (2 * l, 0, 0), "shinL": (4 * r, 0, 0)})
REACH = add(START, {"move": (0, -.02, .03), "hips": (4, 10, 0), "chest": (8, 16, 0), "head": (2, -16, 0), "armR": (-74, 0, -18), "foreR": (-12, 0, 4), "handR": (-12, 0, 0), "armL": (16, 0, 0), "foreL": (-14, 0, 0), "legR": (-10, 0, 0), "shinR": (12, 0, 0), "footR": (-2, 0, 0), "legL": (6, 0, 0)})
WIND = add(START, {"hips": (0, -4, 0), "chest": (-1, -7, 0), "armR": (10, 0, 0), "foreR": (-22, 0, 0)})
SKID = {"move": (0, -.075, -.04), "hips": (-9, 14, 0), "chest": (15, -8, 0), "head": (-3, -4, 0), "armL": (-30, 0, 2), "foreL": (-32, 0, 6), "armR": (22, 0, 4), "foreR": (-36, 0, -6), "legL": (-40, 0, 4), "shinL": (24, 0, 0), "footL": (4, 10, 0), "legR": (-14, 0, -5), "shinR": (52, 0, 0), "footR": (-24, -6, 0)}
HANG = {"move": (0, .02, -.02), "hips": (-4, 0, 0), "chest": (-6, 0, 0), "head": (-26, 0, 0), "armL": (-158, 0, 34), "foreL": (-14, 0, 0), "handL": (24, 0, 0), "armR": (-158, 0, -34), "foreR": (-14, 0, 0), "handR": (24, 0, 0), "legL": (-26, 0, 4), "shinL": (52, 0, 0), "footL": (22, 0, 0), "legR": (4, 0, -4), "shinR": (34, 0, 0), "footR": (28, 0, 0)}
PULL = {"move": (0, -.02, .02), "hips": (24, 0, 0), "chest": (20, 0, 0), "head": (-28, 0, 0), "armL": (-40, 0, 16), "foreL": (-92, 0, 0), "handL": (58, 0, 0), "armR": (-40, 0, -16), "foreR": (-92, 0, 0), "handR": (58, 0, 0), "legL": (-98, 0, 14), "shinL": (104, 0, 0), "footL": (0, 0, 0), "legR": (6, 0, -4), "shinR": (40, 0, 0), "footR": (30, 0, 0)}
MOUNT = add(CROUCH, {"armL": (-46, 0, 0), "armR": (-42, 0, 0), "chest": (8, 0, 0)})
def sit(t):                                                                                      # hands on the bar across the cabin, eyes on the view
    br = sin(t); return {"move": (0, -.33 + .004 * br, -.03), "hips": (-6, 0, 0), "chest": (6 - 1.4 * br, 4 * sin(t + .1), 0), "head": (-3 + 1.2 * sin(t - .1), 20 * sin(t + .2), 2 * br), "armL": (-34, 0, -24), "foreL": (-44, 0, 10), "handL": (6, 0, 0), "armR": (-34, 0, 24), "foreR": (-44, 0, -10), "handR": (6, 0, 0),
        "legL": (-84, 0, 5), "shinL": (82 + 3 * br, 0, 0), "footL": (4, 6, -4), "legR": (-84, 0, -5), "shinR": (78 - 3 * br, 0, 0), "footR": (6, -6, 4)}
for a_ in list(bpy.data.actions):                                                                # a second run replaces the clips instead of stacking them
    if a_.name.split(".")[0] in {"Idle", "Walk", "Run", "Jump", "Land", "Ride", "Push", "Fall", "Look", "Interact", "Stop", "Climb", "Sit"}: bpy.data.actions.remove(a_)
clips = [clip("Idle", 90, idle, 3),
         clip("Walk", 24, lambda t: gait(t, 29, 46, 6, 5, .017, 24, 16, 6)),
         clip("Run", 18, lambda t: gait(t, 47, 92, 14, 15, .035, 46, 62, 11, back=6)),
         clip("Jump", 14, track([(0, mixp(START, CROUCH, .55)), (.3, STRETCH), (1, AIR)])),
         clip("Fall", 24, fall, 2),
         clip("Land", 12, track([(0, mixp(AIR, CROUCH, .45)), (.28, CROUCH), (1, START)])),
         clip("Stop", 15, track([(0, mixp(START, SKID, .35)), (.32, SKID), (1, START)])),
         clip("Look", 165, look, 3), clip("Interact", 24, track([(0, START), (.18, WIND), (.46, REACH), (.62, REACH), (1, START)])),
         clip("Climb", 24, track([(0, HANG), (.18, HANG), (.52, PULL), (.78, MOUNT), (1, START)])), clip("Sit", 120, sit, 4),
         clip("Ride", 60, ride, 3), clip("Push", 24, push)]
rig.animation_data.action = clips[0]; sc.frame_start, sc.frame_end = 0, 90; sc.frame_set(0)

# ---- export (at the origin), then stand him on the plaza for renders -------------------------------------
def export():
    keep = rig.location.copy(), rig.rotation_euler.copy(), rig.rotation_mode
    rig.rotation_mode = "XYZ"; rig.location = (0, 0, 0); rig.rotation_euler = (0, 0, 0)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (rig, body): o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "character.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False,
                              export_animations=True, export_animation_mode="ACTIONS", export_optimize_animation_size=True, export_materials="EXPORT", export_yup=True, export_extras=False)
export()
rig.rotation_mode = "XYZ"
