"""The PBR materials inside the Contact Tower: brick, oak, glazed tile, brass, hammered iron, leather, wool, marble, painted wood.
As in 21_surfaces.py every one is a height field first; its colour, slope, roughness and metal are all read from it, so they agree. Needs ROOT. Then: node tools/pack-textures.mjs tower
Writes _export/tower_albedo.png (sRGB colour, one 512 px tile per row) and _export/tower_maps.png (left: slope x, slope y, metal; right: roughness)."""
import os
exec(open(os.path.join(ROOT, "tools", "blender", "21_surfaces.py"), encoding="utf8").read().split("\nL = []")[0])   # its noise, its cells and finish()
hexc = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)])
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(t) else t)
flat = lambda c: np.ones((S, S, 3)) * hexc(c)
pick = lambda n, cols: np.array([hexc(c) for c in cols])[np.minimum((n * len(cols)).astype(int), len(cols) - 1)]
rnd = lambda seed, *shape: np.random.default_rng(seed).random(shape)
L = []
def put(h, depth, metres, rgb, rough, metal=0., deep=.75):
    f = finish(h, depth, metres, h * 0 + .5, h * 0 + rough); hollow = (1 - deep + deep * f[..., 4])[..., None]
    L.append((np.clip(rgb * hollow, 0, 1), f[..., 0], f[..., 1], np.clip(h * 0 + metal, 0, 1), f[..., 3]))

# 0 brick, 1 m: four long and twelve courses high, hand made, no two alike
wx, wy = xx + (fbm(9, 9, 201, 3) - .5) * .012, yy + (fbm(9, 9, 202, 3) - .5) * .010
row = np.floor(wy * 12).astype(int) % 12; u = (wx * 4 + (row % 2) * .5) % 4; col = np.floor(u).astype(int) % 4; fu, fv = (u % 1) * .25, (wy * 12 % 1) / 12
edge = np.minimum(np.minimum(fu, .25 - fu), np.minimum(fv, 1 / 12 - fv)); inb = sm(.0035, .0125, edge + (fbm(40, 40, 203, 3) - .5) * .006); n1, n2, n3 = (rnd(k, 12, 4)[row, col] for k in (204, 205, 206))
tilt = (n2 - .5) * (fu / .25 - .5) * .22 + (n3 - .5) * (fv * 12 - .5) * .22; grit = fbm(48, 48, 207, 3); chip = sm(.66, .78, fbm(20, 20, 208, 3)) * sm(.030, .006, edge)
h = .22 + .16 * (fbm(60, 60, 209, 2) - .5) + inb * (.50 + .16 * (n1 - .5) + tilt + .20 * (grit - .5) + .14 * (fbm(9, 9, 210, 3) - .5)) - .25 * chip * inb
clay = pick(n1, ["#b98678", "#c69a88", "#a8756c", "#d2b09d", "#b38479", "#93666a", "#d8b9a6", "#bd8d7c"]) * (1 + .30 * (fbm(12, 12, 211, 4) - .5) + .22 * (grit - .5))[..., None]; clay = mix(clay, hexc("#eadccd"), .30 * sm(.55, .75, fbm(5, 5, 212, 4))); mortar = flat("#dccfc4") * (.9 + .25 * (fbm(50, 50, 213, 2) - .5))[..., None]
put(h, .016, 1.0, mix(mortar, clay, inb), .90 - .10 * inb + .10 * (grit - .5))

# 1 oak, 1 m: grain along x, pores, the sheen of old varnish worn off where feet go
ww = (fbm(2, 3, 221, 4) - .5); kx = np.hypot(((xx - .62 + .5) % 1 - .5) * .9, ((yy - .36 + .5) % 1 - .5) * 3.6); kn = np.exp(-(kx / .06) ** 2)
ring = .5 + .5 * np.sin(TAU * (yy * 11 + ww * 2.6 + kn * 2.2 + (fbm(3, 11, 222, 3) - .5) * 1.0)); fib = fbm(3, 200, 223, 3); pore = sm(.66, .84, fbm(9, 230, 224, 2)); worn = fbm(4, 3, 225, 4)
h = .62 + .14 * (ring - .5) + .20 * (fib - .5) - .18 * pore - .08 * kn; wood = mix(flat("#b78d6a"), hexc("#7a5340"), .55 * ring ** 1.8 + .22 * fib); wood = mix(wood, hexc("#45302b"), .26 * pore + .5 * sm(.25, 1, kn)); wood = wood * (.90 + .30 * (fbm(3, 4, 226, 3) - .2))[..., None]
put(h, .0032, 1.0, wood, .32 + .22 * sm(.40, .70, worn) + .14 * pore + .08 * (fib - .5), deep=.5)

# 2 glazed tile, 0.6 m: hexagons under a thick, slightly uneven glaze
def hexes(nx, ny):
    px, py = xx * nx, yy * ny; best = np.full((S, S), 9.); second = best.copy(); idn = np.zeros((S, S), int)
    for j in range(-1, ny + 1):
        for i in range(-1, nx + 1):
            d = np.hypot(px - (i + .5 + (j % 2) * .5), (py - (j + .5)) * .8660); near = d < best; second = np.where(near, best, np.minimum(second, d)); idn = np.where(near, (j % ny) * nx + (i % nx), idn); best = np.where(near, d, best)
    return best, second, idn
a, b, n = hexes(7, 8); e = b - a; t1, t2, t3 = (rnd(k, 56)[n] for k in (231, 232, 233)); body = sm(.045, .17, e + (fbm(30, 30, 234, 2) - .5) * .02)
h = .15 + body * (.62 + .10 * (1 - (a / .58) ** 2) + .10 * (t1 - .5) + (t2 - .5) * .16 * np.cos(t3 * TAU + xx * 7 * TAU * 0) + .05 * (fbm(18, 18, 235, 3) - .5)); glaze = pick(t1, ["#1f7480", "#2b8f94", "#175a70", "#37a3a0", "#1b6a7a", "#22808c", "#123f5c"]); glaze = glaze * (.82 + .5 * (fbm(14, 14, 236, 4) - .28))[..., None]; glaze = mix(glaze, hexc("#8fe0d2"), .35 * sm(.30, .10, e - .03) * body)
put(h, .010, .6, mix(flat("#cdbfae") * (.85 + .3 * fbm(50, 50, 237, 2))[..., None], glaze, body), .88 - .74 * body + .10 * (fbm(7, 7, 238, 4) - .5) * body)

# 3 brass, 0.5 m: polished, handled, brown in the scratches and green where nobody wipes
sc = fbm(3, 260, 241, 2); sc2 = fbm(220, 4, 242, 2); dent = fbm(7, 7, 243, 3); smudge = fbm(5, 5, 244, 5); pat = sm(.60, .76, fbm(6, 6, 245, 5)); verd = sm(.73, .84, fbm(9, 9, 246, 5))
h = .5 + .18 * (sc - .5) + .08 * (sc2 - .5) + .5 * (dent - .5) - .06 * pat; gold = mix(flat("#eac27c"), hexc("#f5dba6"), sm(.3, .7, smudge)); gold = mix(gold, hexc("#b9854c"), .30 * pat); gold = mix(gold, hexc("#7aa68c"), .34 * verd)
put(h, .0016, .5, gold * (.94 + .14 * sc)[..., None], .20 + .20 * sm(.42, .72, smudge) + .12 * pat + .18 * verd + .08 * (sc - .5), 1. - .15 * pat - .45 * verd, .4)

# 4 iron, 0.5 m: hammered flat by hand
a, b, n = cells(11, 11, 251, xx + (fbm(4, 4, 252) - .5) * .05, yy + (fbm(4, 4, 253) - .5) * .05, .85); h = .25 + .60 * np.clip(a / .8, 0, 1) ** 1.6 + .06 * (fbm(60, 60, 254, 2) - .5); rust = sm(.66, .80, fbm(7, 7, 255, 5))
put(h, .0055, .5, mix(flat("#6d6f86") * (.86 + .24 * (1 - a) + .12 * (n - .5))[..., None], hexc("#8a4f3a"), .55 * rust), .40 + .16 * (fbm(9, 9, 256, 4) - .5) + .32 * rust, .92 - .7 * rust, .5)

# 5 leather, 0.5 m: pebbled, rubbed shiny on the high spots. Light, so a model can dye it
a, b, n = cells(46, 46, 261, xx + (fbm(6, 6, 262) - .5) * .03, yy + (fbm(6, 6, 263) - .5) * .03); g = sm(.0, .42, b - a); h = .2 + .6 * g ** .8 + .2 * (fbm(4, 4, 264, 3) - .5); rub = fbm(4, 4, 265, 4)
put(h, .0022, .5, flat("#dcd2c6") * (.72 + .26 * g + .20 * (rub - .5))[..., None], .62 - .20 * sm(.45, .7, rub) - .10 * g, deep=.5)

# 6 wool, 0.4 m: a plain weave of thick yarn
u, v = xx * 30, yy * 30; over = (np.floor(u) + np.floor(v)) % 2; fu, fv = np.abs(u % 1 - .5) * 2, np.abs(v % 1 - .5) * 2; ply = .5 + .5 * np.sin(TAU * (np.where(over > 0, u * 2 + v * 1.2, v * 2 + u * 1.2))); h = np.where(over > 0, np.sqrt(np.clip(1 - fv ** 2, 0, 1)) * (.7 + .3 * (1 - fu ** 2)), np.sqrt(np.clip(1 - fu ** 2, 0, 1)) * (.7 + .3 * (1 - fv ** 2))) * .78 + .12 * ply + .1 * fbm(60, 60, 271, 2)
put(h, .0042, .4, flat("#e4dccf") * (.62 + .34 * h + .18 * (fbm(6, 6, 272) - .5))[..., None], .96)

# 7 marble, 1.2 m: veins where two slow noises cross. Light, so a model can choose its stone
q1, q2 = (fbm(3, 3, 281, 5) - .5), (fbm(3, 3, 282, 5) - .5); v1 = 1 - np.abs(fbm(2, 3, 283, 6, xx + q1 * .5, yy + q2 * .5) - .5) * 2; v2 = 1 - np.abs(fbm(5, 4, 284, 5, xx + q2 * .4, yy + q1 * .4) - .5) * 2; vein = sm(.90, .995, v1) * .8 + sm(.93, 1., v2) * .4; cloud = fbm(3, 3, 285, 5)
put(h * 0 + .5 - .05 * vein, .004, 1.2, mix(flat("#f1e8df") * (.86 + .24 * (cloud - .3))[..., None], hexc("#9c8272"), np.clip(vein * (.45 + .6 * fbm(4, 4, 286, 3)), 0, .8)), .10 + .12 * sm(.45, .7, fbm(5, 5, 287, 5)) + .10 * vein, deep=.2)

# 8 painted wood, 1 m: brush strokes along x over grain that still shows. Light, so a model can choose the paint
st = fbm(4, 90, 291, 3); gr = fbm(4, 40, 292, 4); h = .5 + .36 * (st - .5) + .30 * (gr - .5) + .2 * (fbm(5, 5, 293, 3) - .5)
put(h, .0026, 1.0, flat("#ece7e0") * (.90 + .14 * (st - .5) + .14 * (fbm(5, 4, 294, 4) - .5))[..., None], .42 + .16 * (fbm(6, 6, 295, 4) - .5) + .10 * (st - .5), deep=.5)

import bpy
def save(name, a):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0]); im.colorspace_settings.name = "Non-Color"; px = np.ones((*a.shape[:2], 4), np.float32); px[..., :3] = a; im.pixels.foreach_set(px[::-1].ravel()); im.filepath_raw = os.path.join(OUT, name + ".png"); im.file_format = "PNG"; im.save()
save("tower_albedo", np.concatenate([l[0] for l in L])); save("tower_maps", np.concatenate([np.concatenate([np.stack(l[1:4], -1), np.repeat(l[4][..., None], 3, 2)], 1) for l in L]))
print("TOWER", len(L), [(round(float(l[0].mean()), 2), round(float(l[4].mean()), 2), round(float(l[3].mean()), 2)) for l in L], flush=True)
