"""The PBR materials of the world outside and of every building: stone, wood, bark, slate, cloth, paint, iron, earth, brass, cliff rock, gravel path, marble.
As in 21_surfaces.py every one is a height field first; its colour, slope, roughness and metal are all read from it, so they agree. Needs ROOT. Then: node tools/pack-textures.mjs world
The colour is a factor on the colour a model already has, and every channel averages to 1, so the palette of the world stays what it is: written as sqrt(factor) / 2.
Writes _export/world_albedo.png (one 512 px tile per row) and _export/world_maps.png (left: slope x, slope y, metal; right: roughness)."""
import os
exec(open(os.path.join(ROOT, "tools", "blender", "21_surfaces.py"), encoding="utf8").read().split("\nL = []")[0])   # its noise, its cells and its tile size
L = []
T = lambda a: a[..., None]
mix = lambda a, b, t: a + (b - a) * (T(t) if np.ndim(t) else t)
rgb = lambda r, g, b: np.array([r, g, b], float)
rnd = lambda seed, *shape: np.random.default_rng(seed).random(shape)
def put(h, depth, metres, col, rough, metal=0., deep=.75):
    """h in 0..1, depth in metres, tile size in metres, colour factor, roughness. `deep`: how much dirt and shade sit in the hollows."""
    px = metres / S; dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * depth / (2 * px); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * depth / (2 * px); l = np.sqrt(dx * dx + dy * dy + 1)
    hollow = np.clip(1 - 2.2 * np.maximum(0, blur(h, 9) - h) - 1.4 * np.maximum(0, blur(h, 3) - h), 0, 1); edge = np.clip(1.6 * np.maximum(0, h - blur(h, 4)), 0, .5)
    col = col * T(1 - deep * (1 - hollow)) * T(1 + .5 * edge); col = col / col.mean((0, 1)); rough = np.clip(rough + .12 * (1 - hollow) - .10 * edge, .05, 1)
    L.append((np.clip(np.sqrt(np.clip(col, 0, 4)) / 2, 0, 1), .5 - .5 * dx / l, .5 - .5 * dy / l, metal + 0 * h, rough))

w1, w2 = (fbm(3, 3, 11) - .5) * .10, (fbm(3, 3, 12) - .5) * .10
# 0 stone, 2 m: chisel marks, pits, a few cracks; warm and cool patches, pale lichen
a, b, n = cells(5, 5, 3, xx + w1, yy + w2); facet = a / 1.1; c2a, c2b, _ = cells(3, 3, 8, xx + w1 * 1.6, yy + w2 * 1.6); crack = sm(.035, .0, c2b - c2a) * sm(.45, .60, fbm(4, 4, 31)); pit = sm(.74, .86, fbm(30, 30, 41, 4)); fine = fbm(40, 40, 22, 3) - .5
h = .55 + .21 * (1 - facet) + .22 * (fbm(7, 7, 21) - .5) + .12 * fine - .30 * crack - .16 * pit; hue = fbm(4, 4, 51, 4); lich = sm(.60, .70, fbm(9, 9, 54, 5)) * sm(.42, .6, fbm(3, 3, 55, 3))
c = mix(rgb(.95, .98, 1.05), rgb(1.07, 1.00, .94), sm(.3, .7, hue)) * T(1 + .30 * (fbm(6, 6, 52) - .5) + .26 * (n - .5) + .55 * fine); c = mix(c, rgb(1.00, 1.10, .92) * 1.12, lich * (.35 + 1.1 * np.clip(fine + .2, 0, .5))); c = mix(c, rgb(.50, .46, .52), np.clip(crack + .38 * pit, 0, 1))
put(h, .030, 2.0, c, .80 + .12 * (fbm(9, 9, 53) - .5) + .12 * pit + .10 * lich)

# 1 wood, 1 m: grain along x, two knots; dark late rings, golden early wood, grey where it has weathered
wy = (fbm(2, 2, 61, 3) - .5); k1 = np.hypot((((xx - .31 + .5) % 1) - .5) * 1.0, (((yy - .27 + .5) % 1) - .5) * 3.2); k2 = np.hypot((((xx - .78 + .5) % 1) - .5), (((yy - .71 + .5) % 1) - .5) * 3.0); kn = np.exp(-(k1 / .075) ** 2) + np.exp(-(k2 / .055) ** 2)
g = yy * 15 + wy * 2.1 + kn * 1.9 + (fbm(3, 9, 62, 3) - .5) * 1.1; ring = .5 + .5 * np.sin(TAU * g); fib = fbm(6, 150, 63, 3); split = sm(.79, .90, fbm(3, 60, 64, 2)); h = .6 + .20 * (ring ** .7 - .5) + .26 * (fib - .5) - .34 * split - .25 * sm(.75, 1., kn); worn = sm(.48, .72, fbm(3, 5, 65, 4))
c = mix(rgb(.84, .72, .64), rgb(1.14, 1.06, .96), ring ** .8 * .75 + .25 * fib) * T(1 + .30 * (fib - .5)); c = mix(c, c.mean(2, keepdims=True) * rgb(1.02, 1.05, 1.12) * 1.04, worn * .55); c = mix(c, rgb(.40, .30, .27), np.clip(sm(.30, 1, kn) * .85 + split * .6, 0, 1))
put(h, .0085, 1.0, c, .66 - .10 * (ring - .5) + .14 * (fib - .5) + .15 * split + .12 * worn)

# 2 bark, 1 m: long plates with deep gaps running up (y), moss on the shaded side of some
x2 = xx + (fbm(2, 6, 71, 3) - .5) * .16; a, b, n = cells(7, 3, 72, x2, yy + (fbm(5, 2, 73, 3) - .5) * .22, .8); gap = sm(.0, .30, b - a); rough2 = fbm(30, 9, 75, 4); fis = np.abs(fbm(22, 4, 77, 4, x2) - .5) * 2; fis = sm(.0, .16, fis); h = .10 + .50 * gap ** .7 + .30 * (fbm(28, 8, 74, 5) - .5) + .10 * n + .16 * fis
c = mix(rgb(.94, .95, 1.06), rgb(1.16, 1.00, .88), n) * T(.45 + .55 * gap) * T(.72 + .28 * fis) * T(1 + .75 * (rough2 - .5)); c = mix(c, rgb(.70, 1.16, .86), sm(.58, .76, fbm(5, 4, 76, 5)) * gap * .6)
put(h, .034, 1.0, c, .93 - .10 * gap, deep=.85)

# 3 slate, 1 m: split layers, each with its own blue, violet or rust, and a faint sheen
t = (fbm(4, 2, 81, 4) - .5); lay = (yy * 5 + t * 1.3); lid = np.floor(lay).astype(int) % 5; lay = lay % 1; e = sm(.0, .10, lay); h = .45 + .30 * lay * e + .16 * (fbm(34, 12, 82, 4) - .5) + .18 * (fbm(3, 3, 83, 3) - .5); band = np.array([[.95, .99, 1.06], [1.03, .97, 1.05], [.97, 1.03, 1.01], [1.04, .99, .99], [.96, 1.00, 1.07]])[lid]; rust = sm(.66, .78, fbm(6, 9, 87, 5))
c = band * T(1 + .36 * (fbm(5, 5, 84) - .5) + .46 * (fbm(44, 14, 85, 3) - .5)) * T(.72 + .28 * e); c = mix(c, rgb(1.42, 1.00, .78), rust * .55)
put(h, .018, 1.0, c, .55 + .24 * (fbm(8, 8, 86) - .5) + .18 * rust)

# 4 cloth, half a metre: a plain weave whose two threads differ a little, rubbed pale in places
u, v = xx * 44, yy * 44; over = (np.floor(u) + np.floor(v)) % 2; fu, fv = np.abs(u % 1 - .5) * 2, np.abs(v % 1 - .5) * 2; h = np.where(over > 0, np.sqrt(np.clip(1 - fv ** 2, 0, 1)) * (.72 + .28 * (1 - fu ** 2)), np.sqrt(np.clip(1 - fu ** 2, 0, 1)) * (.72 + .28 * (1 - fv ** 2))) * .8 + .2 * fbm(6, 6, 91); thread = val(44, 44, 93)
c = np.where(T(over) > 0, rgb(1.06, 1.00, .95), rgb(.95, .99, 1.07)) * T(.70 + .42 * h) * T(1 + .22 * (fbm(5, 5, 92) - .5) + .16 * (thread - .5)); c = mix(c, c * 1.22, sm(.56, .76, fbm(4, 4, 94, 4)) * h)
put(h, .0040, .5, c, .96 + 0 * h, deep=.5)

# 5 paint and plaster, 1 m: brush and trowel sweeps, slightly chalky, thin where hands have been
tr = fbm(4, 9, 101, 4, xx + (fbm(3, 3, 102) - .5) * .12); st = fbm(5, 70, 106, 3); h = .5 + .42 * (tr - .5) + .14 * (fbm(50, 50, 103, 2) - .5) + .20 * (st - .5); hand = sm(.50, .74, fbm(6, 6, 105, 4)); dust = fbm(4, 4, 104, 5)
c = mix(rgb(.98, .99, 1.04), rgb(1.03, 1.01, .95), sm(.3, .7, dust)) * T(1 + .20 * (tr - .5) + .16 * (st - .5) + .14 * (dust - .5)); speck = sm(.80, .88, fbm(46, 46, 107, 2)); c = mix(c, c * .72, speck * .6)
put(h, .0052, 1.0, c, .58 + .20 * (dust - .5) - .16 * hand + .14 * speck, deep=.55)

# 6 iron, 1 m: forged, so dented by the hammer; rust in the hollows, bare edges
a, b, n = cells(9, 9, 115, xx + w1 * .8, yy + w2 * .8); dent = np.minimum(a, .62) ** 2; sc = fbm(3, 240, 111, 2); h = .35 + 1.0 * dent + .10 * (sc - .5) + .22 * (fbm(5, 5, 112, 3) - .5); rust = sm(.40, .92, fbm(5, 5, 114, 4) * .55 + fbm(26, 26, 117, 5) * .45 + .30 * (.20 - dent) + .06) ** 1.4; pore = sm(.72, .84, fbm(40, 40, 116, 2)) * rust
c = mix(rgb(.96, .99, 1.06), rgb(1.06, 1.02, .97), fbm(4, 4, 113, 4)) * T(1 + .30 * (sc - .5) + .35 * (dent - .16)); c = mix(c, rgb(2.30, 1.05, .62), rust * .85); c = mix(c, rgb(.90, .45, .30), pore * .5)
put(h, .0046, 1.0, c, .36 + .42 * rust + .10 * (sc - .5) + .10 * pore, 1. - .8 * rust)

# 7 earth under the grass, 2 m: crumbs, dead blades and a little litter
cr = fbm(11, 11, 122, 5); h = .35 + .46 * (cr - .5) + .12 * (fbm(60, 60, 123, 2) - .5); c = mix(rgb(.96, .98, 1.01), rgb(1.05, 1.03, .95), sm(.34, .66, fbm(5, 5, 125, 5))) * T(1 + .95 * (cr - .5) + .30 * (fbm(50, 50, 124, 2) - .5))
for i in range(620): # blades lying about: thin strokes, some dry and pale
    q = np.random.default_rng(4000 + i).random(7); an, ln, wd = q[2] * TAU, .018 + .030 * q[3], .0016 + .0014 * q[4]; dx0, dy0 = ((xx - q[0] + .5) % 1) - .5, ((yy - q[1] + .5) % 1) - .5; r0 = ln * 1.2; J = np.nonzero((np.abs(dx0) < r0) & (np.abs(dy0) < r0)); px0, py0 = dx0[J], dy0[J]; al, ac = px0 * np.cos(an) + py0 * np.sin(an), -px0 * np.sin(an) + py0 * np.cos(an) + .18 * (q[5] - .5) * ((px0 * np.cos(an) + py0 * np.sin(an)) ** 2) / ln * 4
    m0 = sm(1., .55, np.abs(ac) / (wd * np.clip(1.05 - np.abs(al) / ln, .05, 1))) * (np.abs(al) < ln); h[J] = np.maximum(h[J], m0 * (.50 + .34 * q[6])); tone = (rgb(1.55, 1.42, .86) if q[5] > .62 else rgb(.86, 1.26, .84)) * (.75 + .5 * q[6]); c[J] = c[J] + (tone - c[J]) * (m0 * .8)[:, None]
put(h, .030, 2.0, c, .93 - .10 * sm(.5, .8, h), deep=.9)

# 8 brass, 1 m: polished by hands, brown and a little green where nobody touches it, fine scratches
sc = fbm(4, 260, 131, 2); tar = sm(.40, .84, fbm(4, 4, 132, 4) * .7 + fbm(24, 24, 136, 4) * .3); green = sm(.52, .86, fbm(8, 8, 133, 6)) * tar; h = .5 + .18 * (sc - .5) + .55 * (fbm(6, 6, 134, 3) - .5)
c = mix(rgb(1.10, 1.06, .98), rgb(.98, 1.00, 1.04), fbm(3, 3, 135, 4)) * T(1 + .22 * (sc - .5)); c = mix(c, rgb(.66, .56, .52), tar * .62); c = mix(c, rgb(.56, .98, .92), green * .45)
put(h, .0024, 1.0, c, .22 + .34 * tar + .16 * green + .12 * (sc - .5), 1. - .35 * tar - .35 * green, deep=.5)

# 9 cliff rock, 3.3 m: beds of different thickness, split into blocks by weather, slanting cracks, moss along the ledges
q = (fbm(3, 3, 141, 5) - .5); q2 = (fbm(7, 7, 142, 4) - .5); bed = np.cumsum(.35 + rnd(140, 8) ** 1.5 * 1.9); bed = np.concatenate([[0], bed / bed[-1]]); ty = (yy + q * .20 + q2 * .05) % 1; bi = np.clip(np.searchsorted(bed, ty, side="right") - 1, 0, 7); f = (ty - bed[bi]) / (bed[bi + 1] - bed[bi]); tall = bed[bi + 1] - bed[bi]
a, b, n = cells(6, 9, 143, xx + q * .22 + rnd(144, 8)[bi], yy + q2 * .10 + q * .12, 1.); block = sm(.0, .16, b - a); c2a, c2b, n2 = cells(3, 4, 145, xx * 1 + q2 * .16 + yy * 1, yy + q * .3, 1.); slant = sm(.05, .0, c2b - c2a) * sm(.40, .58, fbm(4, 4, 146, 3)); chip = fbm(18, 22, 148, 6) - .5; coarse = fbm(5, 7, 150, 5) - .5
ledge = sm(0, .16, f) * sm(1.02, .80, f); show = sm(.30, .62, fbm(4, 5, 149, 4)); h = .36 + .20 * (ledge - .5) * show + .18 * rnd(151, 8)[bi] * ledge + .17 * n * block + .13 * block + .36 * chip + .46 * coarse - .20 * slant
c = np.array([[1.08, 1.00, .95], [.94, .97, 1.07], [1.04, .97, 1.02], [.99, 1.01, 1.01], [1.11, 1.03, .93], [.94, .95, 1.05], [1.01, .99, 1.00], [1.07, .98, .98]])[bi] * T(.90 + .20 * n) * T(1 + .95 * chip + .35 * coarse) * T(1 - .30 * (1 - ledge) * show) * T(.80 + .20 * block); c = mix(c, rgb(.50, .47, .56), slant * .8); moss = sm(.54, .74, fbm(7, 7, 152, 6) + .14 * sm(.4, .0, f)) * sm(.30, .75, fbm(3, 3, 153, 3) + .2)
c = mix(c, rgb(.60, 1.08, .86) * T(.8 + .8 * (chip + .3)), moss * .55); put(h, .17, 3.3, c, .86 + .10 * chip + .08 * moss, deep=.8)

# 10 the path, 2 m: trodden earth with pebbles of two sizes pressed into it
base = fbm(10, 10, 161, 5); h = .30 + .34 * (base - .5) + .10 * (fbm(70, 70, 162, 2) - .5); c = mix(rgb(.96, .97, 1.04), rgb(1.08, 1.02, .92), sm(.3, .7, fbm(4, 4, 163, 5))) * T(1 + .60 * (base - .5) + .34 * (fbm(56, 56, 164, 2) - .5)); r = .90 + 0 * h
for nx, seed, keep, big in ((26, 165, .40, .22), (13, 166, .34, .34)):
    a, b, n = cells(nx, nx, seed, xx + w1 * .6, yy + w2 * .6, .46); own = (n * 7.13) % 1; shape = a * (1.0 + .35 * own) + .14 * (fbm(nx * 2, nx * 2, seed + 9, 2) - .5); on = (n < keep); dome = np.sqrt(np.clip(1 - (shape / .37) ** 2, 0, 1)) * on; rim = sm(.0, .22, dome); hp = .30 + big * dome ** .8; h = np.where(hp * on > h, hp, h); shade = sm(.50, .36, shape) * on * (1 - rim); c = c * T(1 - .45 * shade)
    c = mix(c, np.stack([.90 + .20 * own, .92 + .14 * ((own * 3.7) % 1), .93 + .18 * ((own * 5.3) % 1)], -1) * T(.80 + .42 * n / keep) * T(1 + .3 * (fbm(44, 44, seed + 3, 2) - .5)), rim); r = r + (.56 + .2 * own - r) * rim
put(h, .034, 2.0, c, r, deep=.8)

# 11 marble, 1.2 m: veins under a polish, cloudy
q1, q2 = (fbm(3, 3, 281, 5) - .5), (fbm(3, 3, 282, 5) - .5); v1 = 1 - np.abs(fbm(2, 3, 283, 6, xx + q1 * .5, yy + q2 * .5) - .5) * 2; v2 = 1 - np.abs(fbm(5, 4, 284, 5, xx + q2 * .4, yy + q1 * .4) - .5) * 2; vein = sm(.90, .995, v1) * .8 + sm(.93, 1., v2) * .4; cloud = fbm(3, 3, 285, 5)
c = mix(rgb(.99, .99, 1.03), rgb(1.05, 1.01, .95), sm(.3, .7, cloud)) * T(.90 + .30 * (cloud - .2)); c = mix(c, rgb(.60, .50, .46), np.clip(vein * (.45 + .6 * fbm(4, 4, 286, 3)), 0, .8))
put(h * 0 + .5 - .05 * vein, .004, 1.2, c, .16 + .16 * sm(.45, .7, fbm(5, 5, 287, 5)) + .10 * vein, deep=.2)

import bpy
def save(name, a):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0]); im.colorspace_settings.name = "Non-Color"; px = np.ones((*a.shape[:2], 4), np.float32); px[..., :3] = a; im.pixels.foreach_set(px[::-1].ravel()); im.filepath_raw = os.path.join(OUT, name + ".png"); im.file_format = "PNG"; im.save()
save("world_albedo", np.concatenate([l[0] for l in L])); save("world_maps", np.concatenate([np.concatenate([np.stack(l[1:4], -1), np.repeat(l[4][..., None], 3, 2)], 1) for l in L]))
print("WORLD", len(L), [(round(float((4 * l[0] ** 2).mean()), 2), round(float(l[4].mean()), 2), round(float(l[3].mean()), 2)) for l in L], flush=True)
