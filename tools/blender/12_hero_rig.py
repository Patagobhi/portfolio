"""Rigs, animates and exports the player. Runs after 11_hero_paint.py with ROOT defined.
Angles are degrees in the web's axes (x right, y up, z forward): leg/arm forward = -x, knee back = +x."""
import bpy, os, math, json, sys
import numpy as np
from mathutils import Matrix, Vector, Euler
sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
from simkit import collection, coords, smooth, active

OUT = os.path.join(ROOT, "blender-projects", "_export"); os.makedirs(OUT, exist_ok=True)
C3 = Matrix.Rotation(math.radians(90), 3, "X"); b = lambda x, y, z: Vector((x, -z, y))
colc, colr = bpy.data.collections["CHARACTER_Simant"], collection("CHARACTER_Rig")
sc = bpy.context.scene; sc.render.fps = 30; body = bpy.data.objects["CHR_Simant"]
# joints, measured from the three-view sheet
J = {"hips": (0, .80, 0), "chest": (0, 1.0, 0), "head": (0, 1.29, -.004), "armL": (.150, 1.185, 0), "foreL": (.300, 1.005, 0), "handL": (.430, .855, .008), "legL": (.090, .76, 0), "shinL": (.112, .435, .006), "footL": (.1235, .115, -.004), "eyeL": (.0665, 1.443, .135)}
TAIL = {"hips": (0, .98, 0), "chest": (0, 1.27, 0), "head": (0, 1.70, -.004), "handL": (.505, .768, .012), "footL": (.1235, .05, .12), "eyeL": (.0665, 1.48, .135), "armL": J["foreL"], "foreL": J["handL"], "legL": J["shinL"], "shinL": J["footL"]}
for D in (J, TAIL): D.update({k[:-1] + "R": (-v[0], v[1], v[2]) for k, v in list(D.items()) if k[-1] == "L"})
PAR = {"chest": "hips", "head": "chest", "eyeL": "head", "eyeR": "head"}; [PAR.update({"arm" + s: "chest", "fore" + s: "arm" + s, "hand" + s: "fore" + s, "leg" + s: "hips", "shin" + s: "leg" + s, "foot" + s: "shin" + s}) for s in "LR"]
ORDER = ["hips", "chest", "head", "eyeL", "eyeR"] + [x + s for s in "LR" for x in ("arm", "fore", "hand", "leg", "shin", "foot")]
if "RIG_Simant" in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects["RIG_Simant"], do_unlink=True)
arm = bpy.data.armatures.new("RIG_Simant"); rig = bpy.data.objects.new("RIG_Simant", arm); colr.objects.link(rig); active(rig); bpy.ops.object.mode_set(mode="EDIT")
for n in ORDER: e = arm.edit_bones.new(n); e.head, e.tail = b(*J[n]), b(*TAIL[n]); e.parent = arm.edit_bones.get(PAR.get(n, "")); e.roll = 0
bpy.ops.object.mode_set(mode="OBJECT")

# ---- weights: every joint bends over a hand's breadth, hard things follow one bone --------------------------
IDS = ["hoodie", "trousers", "pocket", "tee", "head", "neck", "ear", "hand", "hair", "brow", "lash", "white", "iris", "pupil", "glint", "cushion", "shell", "ring", "disc", "yoke", "clip", "band", "pad", "sole", "upper", "strap", "tab", "low", "tongue", "sock", "string", "tip", "eyelet", "bag", "panel", "screen", "bpocket", "bflap", "belt", "buckle", "web", "handle"]
P = coords(body); n = len(P); pv = np.empty(n, np.float32); body.data.attributes["part"].data.foreach_get("value", pv); part = np.round(pv).astype(int); is_ = lambda *k: np.isin(part, [IDS.index(x) for x in k])
Wt = {k: np.zeros(n) for k in ORDER}; L = P[:, 0] > 0; X, Y, Z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; Q = np.stack([X, Y, Z], 1); v3 = lambda k: np.array(J[k])
def chain(m, k0, root, a, b_, c, wa, wb, w0):
    """root -> k0 -> a second bone, for both sides. w0: how much of the first bone each point already has."""
    A, B_, C_ = v3(a + "L"), v3(b_ + "L"), v3(c + "L"); d = (B_ - A) / np.linalg.norm(B_ - A); e = (C_ - B_) / np.linalg.norm(C_ - B_); mid = (d + e) / np.linalg.norm(d + e); t2 = smooth(-wb, wb, (Q - B_) @ mid) * w0
    for s, side in (("L", L), ("R", ~L)): q = m & side; Wt[a + s][q] += (w0 - t2)[q]; Wt[b_ + s][q] += t2[q]
    Wt[root][m] += (1 - w0)[m]; return t2
def trunk(m, share=1.0):                                                                          # hips to chest, up the torso
    c = smooth(.86, 1.07, Y) * share; Wt["chest"][m] += c[m]; Wt["hips"][m] += (share - c)[m] if np.ndim(share) else (1 - c)[m]
m = is_("hoodie"); d1 = (v3("foreL") - v3("armL")); d1 /= np.linalg.norm(d1); along = (Q - v3("armL")) @ d1; out = X - np.where(Y > 1.085, .142 + (Y - 1.085) * .24, .142 + (1.085 - Y) * .55)
w0 = smooth(-.040, .050, out) * smooth(-.055, .035, along); w0 = np.where(Y < 1.0, np.maximum(w0, smooth(.0, .02, out)), w0); chain(m, None, "hips", "arm", "fore", "hand", 0, .050, w0); Wt["hips"][m] = 0; c = smooth(.86, 1.07, Y); Wt["chest"][m] += ((1 - w0) * c)[m]; Wt["hips"][m] += ((1 - w0) * (1 - c))[m]
m = is_("web", "bag", "panel", "screen", "bpocket", "bflap", "belt", "buckle", "handle", "string", "tip", "eyelet"); Wt["chest"][m] = 1; m = is_("web"); c = smooth(.80, .98, Y); Wt["chest"][m] = c[m]; Wt["hips"][m] = (1 - c)[m]
m = is_("trousers"); w0 = smooth(.835, .700, Y); chain(m, None, "hips", "leg", "shin", "foot", 0, .062, w0); near = m & (Y > .66) & (X < .045); mixn = (.5 - .5 * smooth(0, .045, X))                                      # the two legs share the seam between them
for a in ("leg",): l, r = Wt[a + "L"].copy(), Wt[a + "R"].copy(); Wt[a + "L"][near] = np.where(L, l * (1 - mixn), r * mixn)[near]; Wt[a + "R"][near] = np.where(L, l * mixn, r * (1 - mixn))[near]
m = is_("pocket"); [Wt["leg" + s].__setitem__(m & q, 1) for s, q in (("L", L), ("R", ~L))]; m = is_("tee"); Wt["hips"][m] = 1
m = is_("sole", "upper", "strap", "tab", "low", "tongue"); [Wt["foot" + s].__setitem__(m & q, 1) for s, q in (("L", L), ("R", ~L))]; m = is_("sock"); t = smooth(.20, .15, Y)
for s, q in (("L", L), ("R", ~L)): Wt["foot" + s][m & q] = t[m & q]; Wt["shin" + s][m & q] = (1 - t)[m & q]
m = is_("hand"); d2 = v3("handL") - v3("foreL"); d2 /= np.linalg.norm(d2); t = smooth(-.022, .022, (Q - v3("handL")) @ d2)
for s, q in (("L", L), ("R", ~L)): Wt["hand" + s][m & q] = t[m & q]; Wt["fore" + s][m & q] = (1 - t)[m & q]
m = is_("neck"); t = smooth(1.24, 1.32, Y); Wt["head"][m] = t[m]; Wt["chest"][m] = (1 - t)[m]; Wt["head"][is_("head", "ear", "hair", "brow", "cushion", "shell", "ring", "disc", "yoke", "clip", "band", "pad")] = 1
m = is_("lash", "white", "iris", "pupil", "glint"); [Wt["eye" + s].__setitem__(m & q, 1) for s, q in (("L", L), ("R", ~L))]
total = sum(Wt.values()); assert total.min() > .5, "a point without a bone"; body.vertex_groups.clear()
for k in ORDER:
    g = body.vertex_groups.new(name=k); w = Wt[k] / total
    for i in np.nonzero(w > .004)[0]: g.add([int(i)], float(w[i]), "REPLACE")
for md in list(body.modifiers): body.modifiers.remove(md)
md = body.modifiers.new("Rig", "ARMATURE"); md.object = rig; body.parent = rig; bpy.ops.object.select_all(action="DESELECT")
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
FAR = {}
def clip(name, frames, fn, step=1):
    REACHED.clear()
    a = bpy.data.actions.new(name); a.use_fake_user = True
    if not rig.animation_data: rig.animation_data_create()
    rig.animation_data.action = a
    for f in range(0, frames + 1, step): set_pose(fn(f / frames), f)
    FAR[name] = round(max(REACHED, default=0), 3); a.use_frame_range = True; a.frame_start, a.frame_end = 0, frames
    return a
sin = lambda t: math.sin(t * math.tau); cos = lambda t: math.cos(t * math.tau)
ease = lambda t: t * t * (3 - 2 * t); mixp = lambda A, B, t: {k: tuple(x + (y - x) * t for x, y in zip(A.get(k, (0, 0, 0)), B.get(k, (0, 0, 0)))) for k in {*A, *B}}

def track(keys):
    def fn(t):
        for (a, A), (c, B) in zip(keys, keys[1:]):
            if t <= c: return mixp(A, B, ease((t - a) / (c - a)))
        return keys[-1][1]
    return fn

# ---- riding the scooter: hands and feet are pinned to it, elbows and knees are solved -------------------
J = {k: Vector(v) for k, v in J.items()}
ANKLE, HEEL, BALL = .115, -.085, .158                                                             # ankle height over the sole, and where the foot rolls, from the mesh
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
    at = lambda b, par, o: o + G[par] @ (J[b] - J[par]); chest = at("chest", "hips", H); ank = {"L": Vector((.028, DECK + ANKLE, .100)), "R": Vector(footR)}; yaw = {"L": 14, "R": -26 if footR[1] > .2 else -6}
    for s, m in (("L", 1), ("R", -1)):
        hand = Vector((-.10 * m, -.42, .9)).normalized(); wrist = Vector((GRIP.x * m, GRIP.y + .022, GRIP.z)) - hand * .105
        G["arm" + s], G["fore" + s] = limb("arm" + s, "fore" + s, "hand" + s, at("arm" + s, "chest", chest), wrist, Vector((0, 0, -1)), Vector((.75 * m, -.45, -.5)))
        G["hand" + s] = aim(Vector((.66 * m, -.75, .09)), Vector((0, 0, 1)), hand, Vector((-m, 0, 0)))
        G["leg" + s], G["shin" + s] = limb("leg" + s, "shin" + s, "foot" + s, at("leg" + s, "hips", H), ank[s], Vector((0, 0, 1)), Vector((.18 * m, 0, 1)))
        G["foot" + s] = rot(pitchR if s == "R" else 0, yaw[s], 0)
    par = {"chest": "hips", "head": "chest"}; [par.update({"arm" + s: "chest", "fore" + s: "arm" + s, "hand" + s: "fore" + s, "leg" + s: "hips", "shin" + s: "leg" + s, "foot" + s: "shin" + s}) for s in "LR"]
    p = {k: (G[par[k]].transposed() @ g if k in par else g) for k, g in G.items()}; p["move"] = tuple(H - J["hips"]); return p
STAND = (-.028, DECK + ANKLE, -.175)
def ride(t):
    br = sin(t); return rider((.004 * sin(t + .2), .872 + .007 * br, -.075), 15 + 1.2 * br, STAND, 0, 6, -10 + 1.5 * sin(t - .1))
KICK = [(0, STAND, 0), (.10, (-.15, .281, .02), -8), (.20, (-.168, .137, .20), -14), (.32, (-.168, .119, .0), 0), (.46, (-.168, .129, -.26), 16), (.54, (-.162, .181, -.42), 48), (.68, (-.142, .342, -.47), 58), (.86, (-.09, .342, -.26), 22), (1, STAND, 0)]
def push(t):
    for (a, A, pa), (c, B, pb) in zip(KICK, KICK[1:]):
        if t <= c: k = (t - a) / (c - a); foot = tuple(x + (y - x) * k for x, y in zip(A, B)); pitch = pa + (pb - pa) * k; break
    w = math.sin(math.pi * min(1, t / .62)) ** 2 if t < .62 else 0
    return rider((.030 * w, .872 - .112 * w, -.075 + .05 * w), 15 + 17 * w, foot, pitch, 6 - 10 * w, -10 - 8 * w, -3 * w)
# ---- on foot: the feet are placed first, hips and knees are solved from them -------------------------------
# A planted foot travels back at exactly the ground's speed, rolling heel, flat, toe; so whoever plays the clip at speed / stride sees no sliding.
deg = lambda M: tuple(math.degrees(v) for v in M.to_euler("XYZ"))
REACHED = []
def legs(p, H, hips, feet):
    """feet: side -> (ankle, pitch, yaw). Writes leg, shin and foot into p."""
    for s, m in (("L", 1), ("R", -1)):
        ank, pitch, yaw = feet[s]; hip = H + hips @ (J["leg" + s] - J["hips"]); REACHED.append((ank - hip).length / ((J["shin" + s] - J["leg" + s]).length + (J["foot" + s] - J["shin" + s]).length))
        a, b_ = limb("leg" + s, "shin" + s, "foot" + s, hip, ank, Vector((0, 0, 1)), Vector((.10 * m, 0, 1))); f = rot(pitch, yaw * m, 0)
        p["leg" + s], p["shin" + s], p["foot" + s] = deg(hips.transposed() @ a), deg(a.transposed() @ b_), deg(b_.transposed() @ f)
    return p
STANCE = {"L": (Vector((.108, ANKLE, .035)), 0, 9), "R": (Vector((-.118, ANKLE, -.045)), 0, 14)}
def plant(p, feet=STANCE):                                                                       # keep the body of a pose, stand it on its feet
    p = dict(p)
    while True:                                                                                  # a wide stance brings the hips down until both legs reach the ground
        n = len(REACHED); q = legs(dict(p), J["hips"] + Vector(p.get("move", (0, 0, 0))), rot(*p.get("hips", (0, 0, 0))), feet)
        if max(REACHED[n:]) < .985: return q
        del REACHED[n:]; x, y, z = p.get("move", (0, 0, 0)); p["move"] = (x, y - .002, z)
def idle(t):                                                                                     # two breaths and one slow shift of weight; the feet never move
    br, s = sin(2 * t), sin(t)
    return plant({"move": (-.010 + .011 * s, -.022 + .0035 * br, -.004), "hips": (1, 3 + 1.5 * s, -1.0 - 1.1 * s), "chest": (1.8 - 1.5 * br, -2 - 1.2 * sin(t - .06), 1.0 + 1.3 * s), "head": (-2.4 + 1.1 * sin(2 * t - .10), 2.5 * sin(t + .2), .4 - .8 * s),
                  "armL": (3 + 1.2 * br, 0, -32 - 1.1 * br), "foreL": (-15 - 1.5 * br, 0, 5), "handL": (-6, 0, 4), "armR": (5 - 1.0 * br, 0, 33 + 1.1 * br), "foreR": (-18 - 1.5 * sin(2 * t - .1), 0, -5), "handR": (-5, 0, -3)})
def foot(u, c, m):
    """The ankle and pitch of one foot at phase u of its own cycle; u = 0 is the moment it touches down."""
    L, D = c["stride"], c["duty"]
    def down(k):
        pitch = -c["strike"] * (1 - ease(min(1, k / .24))) if k < .24 else c["push"] * max(0, (k - c["rise"]) / (1 - c["rise"])) ** 1.6
        a = math.radians(pitch); piv = HEEL if pitch < 0 else BALL; return Vector((c["width"] * m, ANKLE * math.cos(a) + piv * math.sin(a), L * D * (.5 - k) + c["bias"] + piv + ANKLE * math.sin(a) - piv * math.cos(a))), pitch
    if u < D: return down(u / D)
    k = (u - D) / (1 - D); A, pa = down(1); B, pb = down(0); h = lambda a, b_, ta, tb: (2 * k**3 - 3 * k**2 + 1) * a + (k**3 - 2 * k**2 + k) * ta + (3 * k**2 - 2 * k**3) * b_ + (k**3 - k**2) * tb
    y = h(A.y, B.y, c["flick"], -.05) + c["lift"] * math.sin(math.pi * k ** .8) ** 1.5; z = h(A.z, B.z, -c["trail"], -c["pull"]); keys = [(0, pa), (.22, c["kick"]), (.62, 4), (.86, -c["strike"] - 3), (1, pb)]
    for (a, x), (b_, w) in zip(keys, keys[1:]):
        if k <= b_: pitch = x + (w - x) * ease((k - a) / (b_ - a)); break
    return Vector((c["width"] * m * (1 + .12 * math.sin(math.pi * k)), y, z)), pitch
def arm(p, s, m, swing, bend, out, across):
    """Upper arm back by swing degrees, elbow closed by bend, held out from the ribs, the forearm crossing a little toward the middle. Thumbs lead."""
    def way(a, x): a = math.radians(a); return Vector((m * x, -math.cos(a), -math.sin(a))).normalized(), Vector((0, math.sin(a), -math.cos(a)))
    U, up = way(swing, math.sin(math.radians(out))); F, fp = way(swing - bend, math.sin(math.radians(out)) * .4 - math.sin(math.radians(across))); back = Vector((0, 0, -1))
    u = aim(J["fore" + s] - J["arm" + s], back, U, up); f = aim(J["hand" + s] - J["fore" + s], back, F, fp); h = aim(Vector((.66 * m, -.75, .09)), back, F, fp)
    p["arm" + s], p["fore" + s], p["hand" + s] = deg(u), deg(u.transposed() @ f), deg(f.transposed() @ h)
def gait(t, c):
    w, tc = cos(t), c["duty"] / 2; feet = {s: (*foot((t + o) % 1, c, m), 5) for s, o, m in (("L", 0, 1), ("R", .5, -1))}
    H = J["hips"] + Vector((c["sway"] * sin(t - tc + .25), c["base"] + c["bob"] * cos(2 * (t - tc)), 0)); hips, chest = rot(c["lean"] * .4, -c["twist"] * w, c["list"] * sin(t - tc + .25)), rot(c["lean"] + 1.2 * cos(2 * t), c["twist"] * 1.25 * cos(t - .02), -c["list"] * .45 * sin(t - tc + .25)); head = rot(c["look"] - .8 * cos(2 * t - .12), c["twist"] * .12 * w, 0)
    p = {"move": tuple(H - J["hips"]), "hips": deg(hips), "chest": deg(hips.transposed() @ chest), "head": deg(chest.transposed() @ head)}
    for s, o, m in (("L", 0, 1), ("R", .5, -1)):                                                   # each arm goes against its own leg; the elbow closes on the way forward and trails a little
        swing = c["arm"] * cos(t + o - .02) + c["arm0"]; bend = c["elbow"] - c["pump"] * cos(t + o - .09); arm(p, s, m, swing, bend, c["tuck"], c["cross"] * bend / 90 * (1 - .5 * cos(t + o)))
    return legs(p, H, hips, feet)
WALK = dict(stride=1.00, duty=.60, width=.088, bias=.012, strike=17, rise=.50, push=31, lift=.070, flick=.16, trail=.10, pull=.10, kick=30, sway=.014, base=-.052, bob=.015, lean=3, look=0, twist=5.5, list=2.6, arm=21, arm0=2, tuck=13, cross=6, elbow=20, pump=8)
JOG = dict(stride=2.05, duty=.265, width=.070, bias=-.018, strike=9, rise=.42, push=37, lift=.165, flick=.45, trail=.62, pull=.34, kick=58, sway=.007, base=-.062, bob=-.030, lean=8, look=1, twist=7, list=2.4, arm=33, arm0=6, tuck=14, cross=20, elbow=78, pump=13)
RUN = dict(stride=3.30, duty=.175, width=.056, bias=-.045, strike=4, rise=.30, push=42, lift=.255, flick=.55, trail=.80, pull=.50, kick=78, sway=.004, base=-.058, bob=-.034, lean=16, look=3, twist=9, list=2.2, arm=50, arm0=4, tuck=13, cross=24, elbow=94, pump=16)
STRIDES = {"Walk": WALK["stride"], "Jog": JOG["stride"], "Run": RUN["stride"]}                     # player.jsx plays the clips by these
AIR = {"move": (0, .03, 0), "hips": (6, 0, 0), "chest": (4, 6, 0), "head": (-6, -4, 0), "armL": (-48, 0, 8), "foreL": (-34, 0, 6), "armR": (26, 0, 2), "foreR": (-30, 0, -6), "handR": (-6, 0, 0),
       "legL": (-62, 0, 4), "shinL": (78, 0, 0), "footL": (12, 0, 0), "legR": (12, 0, -3), "shinR": (42, 0, 0), "footR": (26, 0, 0)}
CROUCH = {"move": (0, -.17, -.03), "hips": (14, 0, 0), "chest": (17, 0, 0), "head": (-18, 0, 0), "armL": (34, 0, -22), "foreL": (-24, 0, 6), "armR": (30, 0, 24), "foreR": (-22, 0, -6),
          "legL": (-66, 0, 7), "shinL": (88, 0, 0), "footL": (-36, 4, -5), "legR": (-60, 0, -7), "shinR": (86, 0, 0), "footR": (-40, -4, 5)}
STRETCH = {"move": (0, .03, 0), "hips": (2, 0, 0), "chest": (-6, 0, 0), "head": (-8, 0, 0), "armL": (-84, 0, -4), "foreL": (-22, 0, 4), "armR": (-30, 0, 14), "foreR": (-24, 0, -4), "legL": (-14, 0, 2), "shinL": (18, 0, 0), "footL": (30, 0, 0), "legR": (12, 0, -2), "shinR": (12, 0, 0), "footR": (34, 0, 0)}
START = idle(0); add = lambda A, B: {k: tuple(x + y for x, y in zip(A.get(k, (0, 0, 0)), B.get(k, (0, 0, 0)))) for k in {*A, *B}}
def fall(t):                                                                                     # arms out for balance, legs searching for the ground
    f, g = sin(t), sin(t + .3); return {"move": (0, .02 + .006 * f, 0), "hips": (9, 0, 2 * f), "chest": (7, 3 * f, -2 * f), "head": (13, 0, 0), "armL": (-20 + 9 * f, 0, 34 + 7 * g), "foreL": (-30 - 8 * g, 0, 10), "handL": (8 * f, 0, 6), "armR": (-14 - 9 * g, 0, -36 - 7 * f), "foreR": (-32 + 8 * f, 0, -10), "handR": (-8 * g, 0, -6),
        "legL": (-46 + 7 * f, 0, 6), "shinL": (62 - 6 * f, 0, 0), "footL": (16, 0, 0), "legR": (-8 - 8 * g, 0, -6), "shinR": (44 + 8 * g, 0, 0), "footR": (24, 0, 0)}
def look(t):                                                                                     # a slow look over both shoulders, one hand up against the sun
    w = lambda a, b, c, d: ease(min(1, max(0, (t - a) / (b - a)))) * (1 - ease(min(1, max(0, (t - c) / (d - c))))); l, r = w(.04, .20, .36, .50), w(.48, .62, .82, .97); B = idle(t)
    return plant(add(B, {"hips": (0, 5 * l - 6 * r, -1.5 * l + 1.5 * r), "chest": (-2 * r, 12 * l - 13 * r, 0), "head": (-3 * l - 8 * r, 32 * l - 34 * r, -3 * l + 3 * r), "armR": (-92 * r, 0, -6 * r), "foreR": (-98 * r, 0, 26 * r), "handR": (-8 * r, 0, 10 * r), "move": (.006 * l - .006 * r, 0, 0)}))
REACH = add(START, {"move": (0, -.02, .03), "hips": (4, 10, 0), "chest": (8, 16, 0), "head": (2, -16, 0), "armR": (-74, 0, -18), "foreR": (-12, 0, 4), "handR": (-12, 0, 0), "armL": (16, 0, 0), "foreL": (-14, 0, 0)})
WIND = add(START, {"hips": (0, -4, 0), "chest": (-1, -7, 0), "armR": (10, 0, 0), "foreR": (-22, 0, 0)})
SKID = {"move": (0, -.112, -.04), "hips": (-9, 14, 0), "chest": (15, -8, 0), "head": (-3, -4, 0), "armL": (-30, 0, 2), "foreL": (-32, 0, 6), "armR": (22, 0, 4), "foreR": (-36, 0, -6), "legL": (-40, 0, 4), "shinL": (24, 0, 0), "footL": (4, 10, 0), "legR": (-14, 0, -5), "shinR": (52, 0, 0), "footR": (-24, -6, 0)}
def palms(p, turn, fore=0):                                                                      # turn both hands about their own length, thumbs toward each other for +
    p = dict(p)
    for s, m in (("L", 1), ("R", -1)):
        ax = Vector((.66 * m, -.75, .09)).normalized(); p["hand" + s] = deg(rot(*p.get("hand" + s, (0, 0, 0))) @ Matrix.Rotation(math.radians(turn * m), 3, ax))
    return p
HANG = palms({"move": (0, .02, -.02), "hips": (-4, 0, 0), "chest": (-6, 0, 0), "head": (-26, 0, 0), "armL": (-158, 0, 34), "foreL": (-14, 0, 0), "handL": (24, 0, 0), "armR": (-158, 0, -34), "foreR": (-14, 0, 0), "handR": (24, 0, 0), "legL": (-26, 0, 4), "shinL": (52, 0, 0), "footL": (22, 0, 0), "legR": (4, 0, -4), "shinR": (34, 0, 0), "footR": (28, 0, 0)}, 80)
PULL = {"move": (0, -.02, .02), "hips": (24, 0, 0), "chest": (20, 0, 0), "head": (-28, 0, 0), "armL": (-40, 0, 16), "foreL": (-92, 0, 0), "handL": (58, 0, 0), "armR": (-40, 0, -16), "foreR": (-92, 0, 0), "handR": (58, 0, 0), "legL": (-98, 0, 14), "shinL": (104, 0, 0), "footL": (0, 0, 0), "legR": (6, 0, -4), "shinR": (40, 0, 0), "footR": (30, 0, 0)}
MOUNT = add(CROUCH, {"armL": (-46, 0, 0), "armR": (-42, 0, 0), "chest": (8, 0, 0)})
def sit(t):                                                                                      # hands on the bar across the cabin, eyes on the view
    br = sin(t); return {"move": (0, -.39 + .004 * br, -.03), "hips": (-6, 0, 0), "chest": (6 - 1.4 * br, 4 * sin(t + .1), 0), "head": (-3 + 1.2 * sin(t - .1), 20 * sin(t + .2), 2 * br), "armL": (-34, 0, -24), "foreL": (-44, 0, 10), "handL": (6, 0, 0), "armR": (-34, 0, 24), "foreR": (-44, 0, -10), "handR": (6, 0, 0),
        "legL": (-84, 0, 5), "shinL": (82 + 3 * br, 0, 0), "footL": (4, 6, -4), "legR": (-84, 0, -5), "shinR": (78 - 3 * br, 0, 0), "footR": (6, -6, 4)}
DUG = {"L": (Vector((.100, .118, .275)), -13, 4), "R": (Vector((-.105, .165, -.185)), 36, 8)}
def stop(t):                                                                                     # heels in, then one short step back under him
    p = track([(0, mixp(START, SKID, .35)), (.32, SKID), (1, START)])(t); f = {}
    for s, (a, b_) in {"L": (.34, .72), "R": (.52, .94)}.items(): k = ease(min(1, max(0, (t - a) / (b_ - a)))); A, B = DUG[s], STANCE[s]; f[s] = (A[0].lerp(B[0], k) + Vector((0, .045 * math.sin(math.pi * k), 0)), A[1] * (1 - k), A[2] + (B[2] - A[2]) * k)
    return plant(p, f)
for a_ in list(bpy.data.actions):                                                                # a second run replaces the clips instead of stacking them
    if a_.name.split(".")[0] in {"Idle", "Walk", "Jog", "Run", "Jump", "Land", "Ride", "Push", "Fall", "Look", "Interact", "Stop", "Climb", "Sit"}: bpy.data.actions.remove(a_)
clips = [clip("Idle", 150, idle, 3),
         clip("Walk", 32, lambda t: gait(t, WALK)), clip("Jog", 30, lambda t: gait(t, JOG)), clip("Run", 30, lambda t: gait(t, RUN)),
         clip("Jump", 14, track([(0, mixp(START, CROUCH, .55)), (.3, STRETCH), (1, AIR)])),
         clip("Fall", 24, fall, 2),
         clip("Land", 12, lambda t: plant(track([(0, mixp(AIR, CROUCH, .45)), (.28, CROUCH), (1, START)])(t))),
         clip("Stop", 18, stop),
         clip("Look", 165, look, 3), clip("Interact", 24, lambda t: plant(track([(0, START), (.18, WIND), (.46, REACH), (.62, REACH), (1, START)])(t))),
         clip("Climb", 24, track([(0, HANG), (.18, HANG), (.52, PULL), (.78, MOUNT), (1, START)])), clip("Sit", 120, sit, 4),
         clip("Ride", 60, ride, 3), clip("Push", 24, push)]
rig.animation_data.action = clips[0]; sc.frame_start, sc.frame_end = 0, 150; sc.frame_set(0)

# ---- export (at the origin), then stand him on the plaza for renders -------------------------------------
def export():
    keep = rig.location.copy(), rig.rotation_euler.copy(), rig.rotation_mode
    rig.rotation_mode = "XYZ"; rig.location = (0, 0, 0); rig.rotation_euler = (0, 0, 0)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (rig, body): o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "character.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_attributes=False, export_vertex_color="NONE", export_image_format="NONE",
                              export_animations=True, export_animation_mode="ACTIONS", export_optimize_animation_size=True, export_materials="EXPORT", export_yup=True, export_extras=False)
export(); result = {"stretch": FAR}; print("RIGGED", result, [a.name for a in clips], flush=True)
