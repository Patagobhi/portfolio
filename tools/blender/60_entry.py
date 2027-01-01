"""The treasures around the controller: chest, cottage, crystals, potion, cartridge and pocket console. Same surfaces as the world (joinery.py), so they wear
the same wood, stone and metal. Each object is built at its real size and scaled into place. Writes _export/treasures.glb; `finish-export.mjs entry` joins it
to the pixel pieces (08_floating.py) and the controller (07_controller.py)."""
import os, sys, time; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit, plants, joinery, terra, details; [importlib.reload(m) for m in (simkit, plants, joinery, terra, details)]
from simkit import *; from mathutils import Vector; from mathutils.bvhtree import BVHTree; from joinery import *; from terra import *; from details import *
OUT = os.path.join(ROOT, "blender-projects", "_export"); t0 = time.time(); ONLY = globals().get("ONLY"); ENV = collection("ENTRY_Treasures"); MATS = {k: bpy.data.materials.new(k) for k in ("solid", "leaf", "glow", "gem", "glass", "brew", "water", "print")}; terra.ENV, terra.MATS, terra.t0 = ENV, MATS, t0
def shaded(b, size=5.0):
    """Soft contact shade, worked out at the size of the finished object."""
    F, V, k = [], [], 0
    for name, g in b.g.items():
        W = np.concatenate(g["v"]) * size
        if name in ("solid", "print", "gem"): V += list(map(Vector, W)); F += [tuple(i + k for i in f) for f in g["f"]]; k += len(W)
    tree = BVHTree.FromPolygons(V, F)
    for name in ("solid", "print"):
        if name in b.g: g = b.g[name]; g["a"] = [shade(np.concatenate(g["v"]) * size, np.concatenate(g["n"]), tree, 16, 3.2, .16) * np.concatenate(g["a"])]
def part(id):
    def run(fn):
        if ONLY and id not in ONLY: return
        b = Build(sum(map(ord, id))); fn(b); shaded(b); made = b.emit(id, ENV, MATS); print(id, {k: tris(o) for k, o in made.items()}, round(time.time() - t0, 1), "s", flush=True)
    return run
def picture(b, x, y, z, w, h, rect, m=GLAZE):
    """A printed picture. rect: where it sits on the sheet tools/blender/prints.svg, in parts of its size (left, top, right, bottom)."""
    u0, v0, u1, v1 = rect; b.add([(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z)], [(0, 0, 1)] * 4, [(u0, v1), (u1, v1), (u1, v0), (u0, v0)], "#ffffff", m, [(0, 1, 2, 3)], group="print")
def rivet(b, p, d, r=.013, col="#a98a4c"):
    """A domed nail head on a surface that looks along d."""
    d = unit(d); rx, ry = math.degrees(math.acos(np.clip(d[1], -1, 1))), math.degrees(math.atan2(d[0], d[2]))
    with b.at(*p, ry=ry):
        with b.at(rx=rx): b.lathe((0, 0, 0), [(r, 0), (r * .86, r * .42), (r * .45, r * .68), (.001, r * .74)], col, METAL, 8, sharp=180)

# ---- treasure chest
OAK, AGED, BRIGHT = ("#704a31", "#825839", "#5f3d2a", "#7a5035"), "#86683f", "#bd934d"
def coin(b, p, n, turn, r=.056):
    n = unit(n); rx, ry = math.degrees(math.acos(np.clip(n[1], -1, 1))), math.degrees(math.atan2(n[0], n[2]))
    with b.at(*p, ry=ry):
        with b.at(rx=rx, ry=0):
            with b.at(ry=turn): b.lathe((0, 0, 0), [(r * .96, -.007), (r, 0), (r * .96, .007), (r * .80, .0075), (r * .75, .0035), (r * .30, .0035), (r * .22, .007), (.001, .0075)], b.r.choice(("#ffc23a", "#f5b02e", "#ffcf5a")), METAL, 15, cols=["#a86a18", "#ffd873", "#ffd873", None, "#c98a22", "#e0a02c", None, None], jitter=.08)
@part("chest")
def _(b):
    W, H, D = 1.0, .45, .64
    with b.at(0, -.47, 0, k=1.03):
        b.box((0, .035, 0), (W - .03, .05, D - .03), "#4a3023", WOOD, .01); b.box((0, .32, 0), (W - .08, .02, D - .08), "#2a1a16", WOOD, 0)
        for i in range(4):
            y = .055 + (i + .5) * .094
            for e in (-1, 1): b.box((0, y, e * (D / 2 - .022)), (W - .03, .090, .044), b.r.choice(OAK), WOOD, .008, jitter=.14); b.box((e * (W / 2 - .022), y, 0), (.044, .090, D - .09), b.r.choice(OAK), WOOD, .008, jitter=.14)
        for e in (-1, 1):
            for f in (-1, 1):                                                                                          # corner irons, nailed on
                b.box((e * (W / 2 - .05), H / 2, f * (D / 2 + .003)), (.115, H, .014), AGED, METAL, .004); b.box((e * (W / 2 + .003), H / 2, f * (D / 2 - .05)), (.014, H, .115), AGED, METAL, .004)
                for y in (.09, .19, .29, .38): rivet(b, (e * (W / 2 - .05), y, f * (D / 2 + .010)), (0, 0, f)); rivet(b, (e * (W / 2 + .010), y, f * (D / 2 - .05)), (e, 0, 0))
            b.box((0, .025, e * (D / 2 + .004)), (W + .02, .05, .020), AGED, METAL, .005); b.box((0, H - .012, e * (D / 2 - .008)), (W + .02, .038, .050), AGED, METAL, .006); b.box((e * (W / 2 + .004), .025, 0), (.020, .05, D), AGED, METAL, .005); b.box((e * (W / 2 - .008), H - .012, 0), (.050, .038, D), AGED, METAL, .006)
            b.box((e * .25, H / 2, D / 2 + .004), (.072, H, .014), AGED, METAL, .004); [rivet(b, (e * .25, y, D / 2 + .011), (0, 0, 1)) for y in (.10, .21, .33)]; [rivet(b, (e * x, H - .012, D / 2 + .016), (0, 0, 1), .011) for x in (.14, .36)]
            b.box((e * (W / 2 + .012), .27, 0), (.018, .07, .22), AGED, METAL, .006); b.tube([(e * (W / 2 + .03 + .045 * math.sin(t * math.pi)), .27 - .075 * math.sin(t * math.pi), -.075 + .15 * t) for t in np.linspace(0, 1, 11)], .013, BRIGHT, METAL, 8)
        b.soft((0, .285, D / 2 + .016), (.20, .21, .034), .012, BRIGHT, METAL, n=4); b.lathe((0, .300, D / 2 + .032), [(.040, 0), (.038, .007), (.026, .008), (.024, .002)], AGED, METAL, 20, rot=(90, 0, 0)); b.lathe((0, .300, D / 2 + .034), [(.021, 0), (.001, .0005)], "#17131c", PAINT, 14, rot=(90, 0, 0), jitter=0); b.box((0, .272, D / 2 + .0345), (.015, .045, .002), "#17131c", PAINT, 0, jitter=0); [rivet(b, (x, y, D / 2 + .033), (0, 0, 1), .010) for x in (-.08, .08) for y in (.20, .37)]
        mound = lambda x, z: .405 + .115 * (1 - (x / .5) ** 2) * (1 - (z / .34) ** 2) + .018 * math.sin(x * 17 + 1) * math.cos(z * 19)
        nx, nz = 16, 10; V = [(-.44 + .88 * i / nx, mound(-.44 + .88 * i / nx, -.27 + .54 * j / nz) - .02, -.27 + .54 * j / nz) for j in range(nz + 1) for i in range(nx + 1)]; b.add(V, [(0, 1, 0)] * len(V), [(v[0], v[2]) for v in V], "#9a5f16", METAL, [(j * (nx + 1) + i + nx + 1, j * (nx + 1) + i + nx + 2, j * (nx + 1) + i + 1, j * (nx + 1) + i) for j in range(nz) for i in range(nx)])
        P = []
        for _ in range(1600):                                                                                          # coins thrown on the heap, none through another
            x, z = b.r.uniform(-.42, .42), b.r.uniform(-.255, .265)
            if all((x - q[0]) ** 2 + (z - q[1]) ** 2 > .066 ** 2 for q in P): P.append((x, z))
        for x, z in P: e = .01; s_ = np.array((mound(x - e, z) - mound(x + e, z), 2 * e, mound(x, z - e) - mound(x, z + e))); coin(b, (x, mound(x, z) + b.r.uniform(-.004, .020), z), unit(s_) + np.array((b.r.uniform(-.55, .55), 0, b.r.uniform(-.25, .65))), b.r.uniform(0, 360))
        with b.at(0, H + .012, -D / 2, rx=-50):
            with b.at(0, 0, D / 2):
                R, T = D / 2, .255; arc = lambda a, k=0: np.array((0, math.sin(a) * (T + k), -math.cos(a) * (R + k))); n = 8
                for i in range(n): a = (i + .5) / n * math.pi; p = arc(a, -.016); d = np.array((math.cos(a) * T, math.sin(a) * R)); b.box(p, (W - .03, .034, np.linalg.norm(d) * math.pi / n * .985), b.r.choice(OAK), WOOD, .008, rot=(-math.degrees(math.atan2(d[0], d[1])), 0, 0), jitter=.14)
                for e in (-1, 1):
                    with b.at(e * (W / 2 - .03), 0, 0, ry=90): b.plate([(-arc(a, -.03)[2], arc(a, -.03)[1]) for a in np.linspace(0, math.pi, 17)], .030, b.r.choice(OAK), WOOD)
                for x, w in ((-.25, .072), (.25, .072), (-W / 2 + .035, .085), (W / 2 - .035, .085)):
                    for i in range(14): a = (i + .5) / 14 * math.pi; p = arc(a, .006); d = np.array((math.cos(a) * T, math.sin(a) * R)); b.box(p + (x, 0, 0), (w, .014, np.linalg.norm(d) * math.pi / 14 * 1.06), AGED, METAL, .003, rot=(-math.degrees(math.atan2(d[0], d[1])), 0, 0), jitter=.03)
                    for a in (.42, .9, 1.5, 2.1, 2.7): rivet(b, arc(a, .013) + (x, 0, 0), (0, math.sin(a) * R, -math.cos(a) * T))
                for e in (-1, 1): b.box((0, .018, e * (R - .004)), (W + .02, .046, .046), AGED, METAL, .006); b.box((e * (W / 2 - .006), .018, 0), (.046, .046, D), AGED, METAL, .006)
                b.soft((0, -.005, R + .028), (.115, .165, .026), .010, BRIGHT, METAL, n=4); b.lathe((0, -.035, R + .040), [(.018, 0), (.018, .022), (.026, .024), (.026, .034), (.001, .038)], BRIGHT, METAL, 12, rot=(90, 0, 0)); [rivet(b, (x, .045, R + .040), (0, 0, 1), .009) for x in (-.035, .035)]

# ---- a pocket of the world
CLAY = ("#c4603c", "#ab4c32", "#d4744a", "#b65638"); warm = lambda c, k=.6: mix(np.asarray(c), (np.asarray(c) @ (.3, .5, .2))[:, None] * lin("#e0b692") / .5, k)
def clay_roof(b, w, run, rise, over=.26, rows=7, cols=13):
    """Burnt clay tiles, each a half pipe that lies over the one below."""
    L = math.hypot(run + over, rise * (1 + over / run)); an = math.atan2(rise * (1 + over / run), run + over); cw = (w + 2 * over) / cols
    for sg in (-1, 1):
        with b.at(0, rise, 0, ry=0 if sg > 0 else 180):
            with b.at(rx=math.degrees(an)):
                b.box((0, -.045, L / 2), (w + 2 * over, .05, L), "#5b2b26", WOOD, 0)
                for j in range(rows):
                    for i in range(cols):
                        x = -w / 2 - over + (i + .5) * cw + b.r.uniform(-.006, .006); z0, z1 = L * j / rows - .02, L * (j + 1.16) / rows; V, N_, U, r0, r1 = [], [], [], cw * .47, cw * .56; lift = b.r.uniform(0, .012); c = b.r.choice(CLAY)
                        for k, a in enumerate(np.linspace(0, math.pi, 7)):
                            n_ = (math.cos(a), math.sin(a), 0)
                            for z, r, y in ((z0, r0, -.02), (z1, r1, .012 + lift)): V.append((x + n_[0] * r, y + n_[1] * r, z)); N_.append(n_); U.append((z, k * .03))
                        F = [(2 * k + 2, 2 * k + 3, 2 * k + 1, 2 * k) for k in range(6)]; b.add(V, N_, U, c, SLATE, F, jitter=.14); o = [(x + math.cos(a) * r_, .012 + lift + math.sin(a) * r_, z1) for a in np.linspace(0, math.pi, 7) for r_ in (r1, r1 * .66)]; b.add(o, [(0, 0, 1)] * 14, [(p[0], p[1]) for p in o], lin(c) * .55, SLATE, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1)[::-1] for k in range(6)])
        for e in (-1, 1): b.beam((e * (w / 2 + over - .02), rise - .05, 0), (e * (w / 2 + over - .02), -rise * over / run - .05, sg * (run + over)), .06, .15, WD, WOOD, b=.012)
    for i in range(9): x = -w / 2 - over + (i + .5) * (w + 2 * over) / 9; b.lathe((x - .5 * (w + 2 * over) / 9, rise + .0, 0), [(.105, 0), (.122, (w + 2 * over) / 9 * 1.04)], b.r.choice(CLAY), SLATE, 14, rot=(0, 0, -90), jitter=.1)
def fir(b, x, y, z, h, r, seed):
    """A fir: whorls of drooping boughs, each bough a folded, toothed blade."""
    g = random.Random(seed); b.tube([(x, y - .1, z), (x + .02, y + h * .5, z), (x, y + h * .96, z)], [.075 * h / 2, .045 * h / 2, .008], "#5d3b33", BARK, 7); n = int(6 + h * 3.4)
    for t_ in range(n):
        t = t_ / (n - 1); R_ = r * (1 - t) ** .82 + .05; yy = y + h * (.14 + .84 * t); m = max(5, round(11 - 5 * t))
        for k in range(m):
            a = (k + g.uniform(-.25, .25)) / m * TAU + t_ * 1.3; L = R_ * g.uniform(.82, 1.12); d = np.array((math.cos(a), 0, math.sin(a))); s = np.array((-d[2], 0, d[0])); w = .30 * L + .05; C0, C1 = lin("#0e4f45"), lin(g.choice(("#3c9a68", "#52ad70", "#2f8a66")))
            c = [np.array((x, yy, z)) + d * L * q + np.array((0, .10 * h * .2 - .34 * L * q ** 1.5, 0)) for q in (.04, .36, .68, 1.0)]; e = [.34, .68, .95]; V, N_, K, F = list(c), [unit(d * .45 + (0, 1, 0))] * 4, [mix(C0, C1, q) * (.55 + .45 * q) for q in (0, .36, .7, 1)], []
            for sd in (-1, 1):
                for i in range(3): V.append(c[i] + (c[i + 1] - c[i]) * .30 + s * sd * w * (1 - .26 * i) + np.array((0, -.06 * L, 0))); N_.append(unit(d * .3 + s * sd * .6 + (0, 1, 0))); K.append(mix(C0, C1, e[i])); j = len(V) - 1; F.append((i, j, i + 1) if sd > 0 else (i, i + 1, j))
            b.add(V, N_, [(0, 0)] * len(V), np.array(K), LEAF, F); b.add(V, [v * (1, -.3, 1) for v in N_], [(0, 0)] * len(V), np.array(K) * .45, LEAF, [f[::-1] for f in F])
@part("world")
def _(b):
    with b.at(0, -.16, 0, k=.262):
        r = rim(2.62, 5, (.10, .05, .02)); top = lambda a_, q: np.zeros_like(np.asarray(a_, float)) + .20 * (1 - np.asarray(q) ** 2); at_ = lambda x, z: .20 * (1 - min(1, math.hypot(x, z) / 2.62) ** 2)
        V, N_, U, col, F, flip = body("cottage", r, top, 3.7, 2300, 12, 6, 220, 64); F = np.where(flip.reshape(-1, 3)[:, :1], F[:, ::-1], F); b.add(V, N_, np.array(U), np.clip(warm(col) * 1.25, 0, 1), STONE, [tuple(f) for f in F]); stream = [(.50, -1.5), (.62, -.7), (.98, .1), (1.18, .9), (1.38, 1.6), (1.44, 2.04)]; steps_ = [(-.62, .95), (-.50, 1.35), (-.66, 1.75), (-.48, 2.15)]
        V2, N2, U2, C2, F2 = ground(r, top, 72, 14, None, 3); ed = [(R_ * math.cos(a) * k, y, R_ * math.sin(a) * k) for a, R_ in zip(np.linspace(0, TAU, 73), np.append(r, r[0])[::10]) for k, y in ((1.0, .0), (1.02, -.16))]; b.add(ed, [(v[0], .8, v[2]) for v in ed], [(v[0], v[2]) for v in ed], lin('#2f7d4a'), LEAF, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(72)]); b.add(V2, N2, U2, mix(C2, lin("#6fae4a") * (.5 + 1.1 * (C2 @ (.3, .5, .2)))[:, None], .55), LEAF, F2); rr = lambda a: float(np.interp((a % TAU) / TAU * 720, np.arange(720), r)); wet = lambda x, z: min(math.hypot(x - p[0], z - p[1]) for p in stream) < .36
        for i in range(330):
            a = b.r.random() * TAU; q = b.r.uniform(.93, 1.0) if i < 150 else math.sqrt(b.r.random()) * .93; x, z = math.cos(a) * rr(a) * q, math.sin(a) * rr(a) * q
            if wet(x, z) or (abs(x + .75) < 1.05 and abs(z + .35) < .86): continue
            tuft(b, x, at_(x, z) - .01, z, b.r.uniform(.13, .34) * (1 if i < 150 else .7), 5, b.r.choice((("#1f6b46", "#8fc95c"), ("#14695a", "#62c48a"), ("#2b7a3e", "#b3d76a"))))
        for i in range(16): a = b.r.random() * TAU; q = b.r.uniform(.5, .92); x, z = math.cos(a) * rr(a) * q, abs(math.sin(a) * rr(a) * q); wet(x, z) or (b.tube([(x, at_(x, z), z), (x + .02, at_(x, z) + .17, z)], .010, "#3f8f4a", LEAF, 4), b.ball((x + .02, at_(x, z) + .18, z), (.050, .032, .050), b.r.choice(("#ffd25e", "#ff8a8a", "#fff3e0", "#ff8bc6")), LEAF, 7))
        for a_, z_ in ((0, 1), (180, 1), (90, 0), (270, 0)):                                                           # cottage: stone foot, plaster between timbers, clay roof
            with b.at(-.75, .12, -.35, ry=a_):
                w, d = (1.84, .66) if z_ else (1.40, .88)
                with b.at(0, 0, d + .05): stones(b, w, .34, .16, .17)
                b.box((0, .92, d - .05), (w - .04, 1.20, .08), "#f0dfc0", PAINT, 0, jitter=.03); [b.box((e * (w / 2 - .05), .92, d), (.13, 1.24, .11), WD, WOOD, .018) for e in (-1, 1)]; b.box((0, .36, d + .005), (w, .09, .12), WD, WOOD, .016); b.box((0, 1.52, d + .005), (w, .11, .12), WD, WOOD, .016); [b.beam((e * .24 * w, .42, d + .01), (e * (w / 2 - .12), 1.46, d + .01), .05, .08, WL, WOOD, up=(0, 0, 1), b=.01) for e in ((-1, 1) if a_ else (1,))]
        with b.at(-.75, .12, .31): door(b, -.30, .44, .92, .03, "#2c7f86"); window(b, .46, .96, .44, .48, .02); b.lathe((.02, 1.05, .16), [(.001, -.07), (.05, -.06), (.06, .05), (.085, .06), (.02, .12), (.001, .13)], IRON, METAL, 6); b.box((.02, 1.045, .16), (.085, .09, .085), "#ffc96a", PAINT, 0, group="glow", jitter=0)
        with b.at(-.75 + .92, .12, -.35, ry=90): window(b, .0, .96, .42, .48, .02)
        for e in (-1, 1):
            with b.at(-.75 + e * .88, 1.68, -.35, ry=90): b.plate([(-.72, 0), (.72, 0), (0, .80)], .07, "#f0dfc0", PAINT); b.box((0, .30, e * .045), (.10, .60, .04), WD, WOOD, .01)
        with b.at(-.75, 1.68, -.35): clay_roof(b, 1.80, .72, .80, .20)
        with b.at(-.18, 1.85, -.72):                                                                                   # chimney
            for j in range(8):
                for i in range(2): s_ = (j + i) % 2; b.box(((i - .5) * .19, j * .135, 0) if j % 2 else (0, j * .135, (i - .5) * .17), (.18, .125, .35) if j % 2 else (.38, .125, .16), b.r.choice(("#a89a98", "#8f8390", "#b8a59a")), STONE, .016, jitter=.14)
            b.box((0, 1.08, 0), (.48, .08, .44), "#8f8390", STONE, .02); b.lathe((0, 1.11, 0), [(.10, 0), (.12, .03), (.09, .17), (.105, .20), (.07, .20), (.06, .10)], "#b65638", SLATE, 12)
        fir(b, 1.55, .08, -1.15, 2.5, .78, 3); fir(b, 2.15, .04, -.15, 1.75, .58, 5); fir(b, -2.15, .05, -.55, 2.1, .66, 8); fir(b, -1.75, .05, -1.65, 1.5, .5, 9)
        for x, z in steps_: b.lathe((x, at_(x, z) - .02, z), [(.20, 0), (.19, .05), (.16, .065), (.001, .07)], b.r.choice(("#b9a79f", "#a3949a")), STONE, 9, rot=(0, b.r.uniform(0, 90), 0), sx=1.2, sharp=50)
        for i, (x, z) in enumerate(stream[:-1]):                                                                       # pebbles along the water
            for e in (-1, 1): q = b.r.uniform(.26, .36) * e; b.ball((x + q + b.r.uniform(-.04, .04), at_(x, z) + .02, z + b.r.uniform(-.2, .2)), (b.r.uniform(.08, .14), .06, b.r.uniform(.07, .12)), b.r.choice(("#9a8e92", "#b3a298", "#857a88")), STONE, 8)
        P = [np.array((x, at_(x, z) + .035, z)) for x, z in stream] + [np.array(p) for p in ((1.50, -.06, 2.30), (1.54, -.55, 2.42), (1.57, -1.3, 2.48), (1.59, -2.1, 2.51), (1.60, -2.95, 2.52))]; Q = []
        for i in range(len(P) - 1): a_, b_, c_, d_ = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]; Q += [.5 * ((2 * b_) + (c_ - a_) * t + (2 * a_ - 5 * b_ + 4 * c_ - d_) * t * t + (3 * b_ - a_ - 3 * c_ + d_) * t ** 3) for t in np.linspace(0, 1, 5)[:-1]]
        Q.append(P[-1])
        for sheet_, (wk, off, tint) in enumerate(((1, 0, "#58c8d6"), (.5, .035, "#d9fbff"))):                            # the falling water: a broad sheet and a white one in front of it
            V, N_, U, C_, L = [], [], [], [], 0
            for i, p in enumerate(Q):
                if i: L += np.linalg.norm(p - Q[i - 1])
                t = unit(Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]); fall = smooth(.2, .9, -t[1]); s_ = unit(np.cross(t, (0, 1, 0)) * (1 - fall) + np.array((-1, 0, .25)) * fall); w = (.20 + .05 * fall - .06 * max(0, i - len(Q) + 7) / 7) * wk; nn = unit(np.cross(s_, t)); nn = nn if nn @ (0, .6, 1) > 0 else -nn; g_ = mix(lin("#2f9fb4"), lin(tint), .25 + .75 * fall)
                for k in range(5): e = k / 2 - 1; V.append(p + s_ * w * e * (1 + .12 * math.sin(i * 2.1 + k)) + nn * (off + .05 * fall * (1 - e * e))); N_.append(unit(nn + s_ * e * .5)); U.append((e * w, L)); C_.append(mix(g_, lin("#ffffff"), .55 * abs(e) ** 3))
            if sheet_: start = 5 * 19; V, N_, U, C_ = V[start:], N_[start:], U[start:], C_[start:]
            n_ = len(V) // 5; F = [(i * 5 + k, i * 5 + k + 1, i * 5 + k + 6, i * 5 + k + 5) for i in range(n_ - 1) for k in range(4)]; f0 = F[0]; F = F if np.cross(np.array(V[f0[1]]) - V[f0[0]], np.array(V[f0[3]]) - V[f0[0]]) @ N_[f0[0]] > 0 else [f[::-1] for f in F]; b.add(V, N_, U, np.array(C_), GLAZE, F, group="water")
        for x, z, a_ in ((.30, 1.75, 0), (.72, 2.05, 20)): b.box((x, at_(x, z) + .22, z), (.07, .50, .07), WL, WOOD, .012, rot=(0, a_, b.r.uniform(-4, 4)))
        for y in (.20, .36): b.beam((.30, at_(.3, 1.75) + y, 1.75), (.72, at_(.72, 2.05) + y, 2.05), .05, .03, WL, WOOD, b=.008)
        roots(p := plants.Plant(4), r, top, 13, 3.2, 6); g = p.w; b.add(g["v"], g["n"], g["u"], np.array(g["c"]), BARK, g["f"])

# ---- crystals on their rock
def gem(b, x, y, z, h, r, lean, turn, seed):
    """Six uneven sides, a point a little off its axis, and bright worn edges."""
    g = random.Random(seed); a = [(i + g.uniform(-.16, .16)) / 6 * TAU for i in range(6)]; rr = [r * g.uniform(.84, 1.12) for _ in a]; sh = [h * g.uniform(.66, .82) for _ in a]; tip = np.array((r * g.uniform(-.25, .25), h, r * g.uniform(-.25, .25))); C0, C1, C2 = lin("#0e6f88"), lin("#37b4c6"), lin("#bff6fb")
    ring = lambda k, Y: [np.array((math.cos(q) * s * k, Y if np.isscalar(Y) else Y[i], math.sin(q) * s * k)) for i, (q, s) in enumerate(zip(a, rr))]; lo, mid = ring(.80, 0.), ring(1, sh); inset = lambda p, q, k: p + (q - p) * k
    with b.at(x, y, z, ry=turn):
        with b.at(rx=lean):
            def face(P, K): n_ = np.cross(P[1] - P[0], P[2] - P[0]); ce = sum(P) / len(P); n_ = unit(n_ if n_ @ (ce - (0, ce[1], 0)) > 0 or n_[1] > .9 else -n_); F = tuple(range(len(P))); F = F if np.cross(P[1] - P[0], P[2] - P[0]) @ n_ > 0 else F[::-1]; b.add(P, [n_] * len(P), [(0, 0)] * len(P), np.array(K), GLAZE, [F], group="gem"); return n_
            e = .07
            for i in range(6):
                j = (i + 1) % 6; t = g.uniform(.62, 1.3); A, B_, C_, D = lo[i], lo[j], mid[j], mid[i]; w = lambda p, q: inset(p, q, e); face([w(A, B_), w(B_, A), w(C_, D), w(D, C_)], [C0 * t * .7, C0 * t * .7, C1 * t, C1 * t]); face([w(D, C_), w(C_, D), inset(tip, C_, .05), inset(tip, D, .05)], [C1 * t * 1.1, C1 * t * 1.1, C2 * t, C2 * t]); k = (i - 1) % 6; face([w(D, mid[k]), w(A, lo[k]), w(A, B_), w(D, C_)], [C2, C1, C1, C2]); face([w(D, mid[k]), w(D, C_), inset(tip, D, .05)], [C2, C2, C2])
@part("crystal")
def _(b):
    def stone_(s3, x, y, z, seed, ry):
        q = plants.rock(seed, 1, (1.1, .7, .95), 0, 4); g = q.w; A = np.array(g["v"]); lo, hi = A.min(0), A.max(0); g["v"] = (A - (lo + hi) / 2) * (2 * np.array(s3) / (hi - lo))
        with b.at(x, y, z, ry=ry): b.add(g["v"], g["n"], np.array(g["u"]) * .45, np.clip(warm(np.array(g["c"]), .8) * .95, 0, 1), STONE, g["f"])
    for s3, x, y, z, sd, ry in (((.44, .17, .32), 0, -.50, 0, 51, 20), ((.20, .15, .18), .34, -.50, .12, 52, 60), ((.19, .14, .17), -.35, -.50, .08, 53, 110), ((.17, .13, .14), .12, -.52, .26, 51, 200), ((.15, .11, .13), -.16, -.53, .25, 52, 300), ((.10, .08, .09), .50, -.55, .16, 53, 20), ((.09, .07, .08), -.50, -.55, .14, 51, 70), ((.20, .15, .16), .02, -.60, .02, 53, 150)): stone_(s3, x, y, z, sd, ry)
    for i, (x, z, h, r, lean, turn) in enumerate(((.02, -.03, 1.12, .135, 6, 60), (-.15, .02, .88, .105, 20, 270), (.19, .0, .84, .100, 24, 95), (-.27, .08, .60, .080, 42, 285), (.33, .06, .56, .078, 46, 80), (.07, .14, .58, .082, 24, 20), (-.08, .17, .42, .065, 32, 335), (.22, .17, .38, .055, 44, 50), (-.34, .15, .32, .048, 58, 300), (.44, .12, .30, .046, 62, 70), (.0, .24, .26, .042, 48, 0), (-.2, -.14, .55, .075, 30, 220), (.14, -.16, .60, .075, 28, 140), (-.22, .24, .20, .032, 50, 320), (.33, .22, .18, .030, 58, 40))): gem(b, x, -.44, z, h, r, lean, turn, i + 3)

# ---- potion
@part("potion")
def _(b):
    sm = lambda p: [tuple(.5 * ((2 * p[i][k]) + (p[i + 1][k] - p[max(0, i - 1)][k]) * t + (2 * p[max(0, i - 1)][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[min(len(p) - 1, i + 2)][k]) * t * t + (3 * p[i][k] - p[max(0, i - 1)][k] - 3 * p[i + 1][k] + p[min(len(p) - 1, i + 2)][k]) * t ** 3) for k in (0, 1)) for i in range(len(p) - 1) for t in np.linspace(0, 1, 5)[:-1]] + [p[-1]]
    b.lathe((0, 0, 0), sm([(.001, -.425), (.17, -.445), (.24, -.435), (.35, -.36), (.418, -.22), (.425, -.07), (.37, .08), (.25, .19), (.155, .25), (.128, .31), (.125, .40), (.135, .435), (.168, .445), (.178, .470), (.168, .495), (.135, .500)]), "#e8fdff", GLAZE, 48, group="glass", sharp=180, jitter=0)
    L = sm([(.001, -.392), (.17, -.408), (.23, -.400), (.325, -.335), (.388, -.21), (.395, -.08), (.385, -.045)]); b.lathe((0, 0, 0), L, "#22c3cf", GLAZE, 44, group="brew", sharp=180, jitter=0, cols=[("#0c8ea8" if y < -.3 else "#18afc0" if y < -.17 else "#36d3d8") for _, y in L]); b.lathe((0, 0, 0), [(.386, -.046), (.376, -.050), (.30, -.055), (.001, -.055)], "#a5f6ef", GLAZE, 44, group="brew", sharp=180, jitter=0)
    for p, r in (((.13, -.17, .30), .030), ((-.17, -.24, .26), .038), ((.02, -.10, .36), .018), ((.24, -.28, .17), .022), ((-.05, -.30, .30), .016), ((-.26, -.11, .24), .020), ((.05, -.055, .2), .026), ((-.1, -.052, .22), .020), ((.17, -.05, .12), .030)): b.ball(p, r, "#c9fff6", GLAZE, 10, group="brew")
    b.lathe((0, .40, 0), [(.112, 0), (.120, .10), (.134, .12), (.140, .27), (.128, .30), (.001, .302)], "#c9975f", STONE, 22, cols=[None] * 3 + ["#d8aa70", "#e0b57c", "#d2a268"], jitter=.05)
    for i in range(6): b.tube([(math.sin(a) * (.140 + .004 * math.sin(a * 3 + i)), .292 + i * .021 + .006 * math.sin(a + i), math.cos(a) * (.140 + .004 * math.cos(a * 2 + i))) for a in np.linspace(0, TAU, 29)], .0125, b.r.choice(("#a5824f", "#b8935c", "#96733f")), CLOTH, 6, caps=False)
    b.ball((.07, .345, .145), (.034, .030, .028), "#a5824f", CLOTH, 9); b.tube([(.07, .345, .165), (.12, .33, .19), (.17, .27, .235), (.20, .215, .285)], .008, "#a5824f", CLOTH, 6); b.tube([(.06, .34, .165), (.02, .30, .185), (-.01, .235, .225), (.01, .18, .27)], .010, "#b8935c", CLOTH, 6); [b.tube([(.05 - s * .0, .345, .16), (.05 + s * .07, .39, .19), (.05 + s * .10, .34, .20), (.06, .345, .17)], .009, "#b8935c", CLOTH, 6) for s in (-1, 1)]
    with b.at(.225, .085, .375, ry=26, rx=-16, rz=14):
        b.plate([(-.075, -.13), (.075, -.13), (.075, .08), (.040, .13), (-.040, .13), (-.075, .08)], .010, "#f2e2c4", CLOTH); b.lathe((0, .098, .006), [(.020, 0), (.018, .004), (.010, .004)], BRASS, METAL, 14, rot=(90, 0, 0)); b.lathe((0, .098, .0065), [(.010, 0), (.001, .0004)], "#3a2b28", PAINT, 10, rot=(90, 0, 0)); [b.box((-.008 * i, .035 - i * .038, .0062), (.10 - .02 * (i % 2), .009, .002), "#4b3a5c", PAINT, 0) for i in range(4)]

# ---- cartridge
@part("cartridge")
def _(b):
    G0, G1, G2 = "#3a3c50", "#474a61", "#2b2c3c"; b.box((0, .05, -.01), (1.04, 1.06, .17), G0, PAINT, .030, jitter=0); b.box((0, .07, .0), (.99, .99, .195), G0, PAINT, .018, jitter=0)
    for e in (-1, 1): b.box((e * .478, .06, .008), (.085, .96, .205), G1, PAINT, .018, jitter=0); [b.box((e * .478, .47 - i * .052, .113), (.066, .020, .016), G2, PAINT, .004, jitter=0) for i in range(5)]; b.lathe((e * .478, -.37, .108), [(.030, 0), (.029, .006), (.020, .007), (.018, .002), (.001, .002)], STEEL, METAL, 16, rot=(90, 0, 0)); b.box((e * .478, -.37, .1125), (.030, .006, .003), G2, PAINT, 0, rot=(0, 0, 30 * e), jitter=0)
    for i in range(6): b.box((0, .548 - i * .036, .100), (.80, .0235, .030), G1, PAINT, .009, jitter=0)
    b.box((0, .0, .094), (.86, .66, .030), G2, PAINT, .012, jitter=0); [b.box((e * .425, .0, .106), (.022, .66, .020), G1, PAINT, .008, jitter=0) for e in (-1, 1)]; [b.box((0, e * .325, .106), (.872, .022, .020), G1, PAINT, .008, jitter=0) for e in (-1, 1)]; picture(b, 0, 0, .1105, .825, .625, (0, 0, .5, .74)); b.add([(-.055, -.380, .0985), (0, -.440, .0985), (.055, -.380, .0985)], [(0, 0, 1)] * 3, [(0, 0)] * 3, G2, PAINT, [(0, 1, 2)])
    b.box((0, -.530, -.005), (.86, .12, .125), G2, PAINT, .010, jitter=0); b.box((0, -.585, -.005), (.80, .075, .030), "#1f6b52", GLAZE, .003, jitter=0)
    for i in range(15): x = -.364 + i * .052; [b.box((x, -.586, -.005 + e * .0165), (.034, .068, .004), "#e8b64a", METAL, .0012) for e in (-1, 1)]; b.box((x + .026, -.545, .058), (.012, .085, .010), G0, PAINT, 0, jitter=0) if i < 14 else None

# ---- pocket console
@part("handheld")
def _(b):
    T, T1, K = "#22969a", "#17777f", "#23253a"; b.soft((0, 0, .025), (.80, 1.26, .15), .050, T, PAINT, n=6, jitter=0); b.soft((0, 0, -.052), (.80, 1.26, .12), .045, T1, PAINT, n=6, jitter=0); b.soft((0, 0, -.012), (.786, 1.246, .05), .020, K, PAINT, n=5, jitter=0)
    b.soft((0, .265, .098), (.68, .60, .034), .014, K, GLAZE, n=5, jitter=0); b.box((0, .285, .1135), (.505, .435, .006), "#0f1020", GLAZE, .002, jitter=0); picture(b, 0, .285, .1175, .48, .41, (.5, 0, 1, .74)); picture(b, 0, .022, .1162, .36, .050, (0, .80, .5, .93)); b.lathe((-.295, .33, .114), [(.011, 0), (.009, .005), (.001, .007)], "#ff4a5a", PAINT, 10, rot=(90, 0, 0), group="glow", jitter=0)
    b.lathe((-.205, -.225, .098), [(.150, 0), (.146, .004), (.135, .002), (.110, -.006), (.001, -.007)], T1, PAINT, 30, rot=(90, 0, 0), jitter=0); [b.box((-.205, -.225, .116), s_, K, PAINT, .010, jitter=0) for s_ in ((.235, .078, .044), (.078, .235, .044))]; b.lathe((-.205, -.225, .1375), [(.026, 0), (.018, -.004), (.001, -.005)], "#33364f", PAINT, 16, rot=(90, 0, 0), jitter=0)
    for a in range(4):
        with b.at(-.205, -.225, .1386, rz=a * 90): b.add([(-.014, .078, 0), (.014, .078, 0), (0, .098, 0)], [(0, 0, 1)] * 3, [(0, 0)] * 3, "#565a7c", PAINT, [(0, 1, 2)])
    for x, y in ((.120, -.275), (.270, -.190)): b.lathe((x, y, .098), [(.082, 0), (.080, .005), (.070, .005), (.068, 0)], T1, PAINT, 28, rot=(90, 0, 0), jitter=0); b.lathe((x, y, .098), [(.063, 0), (.063, .028), (.058, .037), (.040, .041), (.001, .038)], "#2d3050", GLAZE, 28, rot=(90, 0, 0), jitter=0, sharp=60)
    for x in (-.125, .040): b.soft((x, -.445, .104), (.118, .034, .022), .010, "#3b3e5a", CLOTH, n=3, rot=(0, 0, 24), jitter=0)
    for j in range(4):
        for i in range(4): x, y = .215 + i * .038 + j * .014, -.445 - j * .038 + i * .012; b.lathe((x, y, .0992), [(.0105, 0), (.001, .0004)], "#0e4a50", PAINT, 10, rot=(90, 0, 0), jitter=0)
    b.soft((.0, .60, -.10), (.46, .10, .06), .02, "#474a61", PAINT, n=4, jitter=0); b.box((.405, .30, -.01), (.020, .13, .05), K, PAINT, .006, jitter=0); [b.box((.414, .25 + i * .016, -.01), (.006, .006, .044), "#3b3e5a", PAINT, 0, jitter=0) for i in range(7)]; [b.lathe((x, y, -.112), [(.022, 0), (.020, .003), (.001, .003)], STEEL, METAL, 12, rot=(-90, 0, 0)) for x in (-.32, .32) for y in (-.52, .44)]

bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in ENV.objects]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, globals().get("FILE", "treasures.glb")), export_format="GLB", use_selection=True, export_attributes=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_image_format="NONE"); print("done", round(time.time() - t0, 1), "s")
