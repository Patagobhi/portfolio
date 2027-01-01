"""The tiling materials of the world: stone, wood, bark, slate, cloth, plaster, metal, earth. Each is a height field first; slope, hollows, colour and roughness are all read from it, so they agree.
Writes blender-projects/_export/surfaces.png: one 512 px tile per row; left half rgb = slope x, slope y, colour (0.5 = unchanged), right half r = roughness, g = hollows."""
import os, numpy as np
S = 512; OUT = os.path.join(ROOT, "blender-projects", "_export")
yy, xx = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S, indexing="ij"); TAU = np.pi * 2
def val(fx, fy, seed, x=None, y=None):
    """Value noise that tiles: fx by fy cells."""
    r = np.random.default_rng(seed).random((fy, fx)); x = (xx if x is None else x) % 1 * fx; y = (yy if y is None else y) % 1 * fy; i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; u, v = u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10); g = lambda a, b: r[(j + b) % fy, (i + a) % fx]
    return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v
def fbm(fx, fy, seed, o=5, x=None, y=None, k=.5):
    out, w, t = 0, 1, 0
    for i in range(o): out = out + w * val(fx * 2 ** i, fy * 2 ** i, seed + i * 7, x, y); t += w; w *= k
    return out / t
def cells(fx, fy, seed, x=None, y=None, jit=.9):
    """Distance to the nearest and second nearest point, and the nearest one's number."""
    rg = np.random.default_rng(seed); px, py, idn = rg.random((fy, fx)) * jit + (1 - jit) / 2, rg.random((fy, fx)) * jit + (1 - jit) / 2, rg.random((fy, fx)); x = (xx if x is None else x) % 1 * fx; y = (yy if y is None else y) % 1 * fy; i, j = np.floor(x).astype(int), np.floor(y).astype(int); a = np.full(x.shape, 9.); b = a.copy(); n = np.zeros(x.shape)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            q, w = (j + dj) % fy, (i + di) % fx; d = np.hypot(i + di + px[q, w] - x, j + dj + py[q, w] - y); near = d < a; b = np.where(near, a, np.minimum(b, d)); n = np.where(near, idn[q, w], n); a = np.where(near, d, a)
    return a, b, n
sm = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def blur(h, r):
    f = np.fft.rfft2(h); ky, kx = np.fft.fftfreq(S)[:, None], np.fft.rfftfreq(S)[None]; return np.fft.irfft2(f * np.exp(-2 * (np.pi * r) ** 2 * (kx ** 2 + ky ** 2)), (S, S))
def finish(h, depth, metres, col, rough):
    """h in 0..1, depth in metres, tile size in metres -> slope, colour, roughness, hollows."""
    px = metres / S; dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * depth / (2 * px); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * depth / (2 * px); l = np.sqrt(dx * dx + dy * dy + 1); hollow = np.clip(1 - 2.2 * np.maximum(0, blur(h, 9) - h) - 1.4 * np.maximum(0, blur(h, 3) - h), 0, 1)
    return np.stack([.5 - .5 * dx / l, .5 - .5 * dy / l, np.clip(col, 0, 1), np.clip(rough, .05, 1), hollow], -1)
L = []
w1, w2 = (fbm(3, 3, 11) - .5) * .10, (fbm(3, 3, 12) - .5) * .10                                                     # 0 stone: chisel marks, pits and a few cracks
a, b, n = cells(5, 5, 3, xx + w1, yy + w2); facet = a / 1.1; c2a, c2b, _ = cells(3, 3, 8, xx + w1 * 1.6, yy + w2 * 1.6); crack = sm(.035, .0, c2b - c2a) * sm(.45, .60, fbm(4, 4, 31)); pit = sm(.70, .82, fbm(26, 26, 41, 3)); h = .55 + .26 * (1 - facet) * .8 + .22 * (fbm(7, 7, 21) - .5) + .10 * (fbm(40, 40, 22, 3) - .5) - .30 * crack - .16 * pit
L.append(finish(h, .030, 2.0, .5 + .20 * (fbm(6, 6, 51) - .5) + .10 * (n - .5) + .18 * (fbm(30, 30, 52, 3) - .5) - .22 * crack - .10 * pit, .84 + .10 * (fbm(9, 9, 53) - .5) + .1 * pit))
wy = (fbm(2, 2, 61, 3) - .5); k1 = np.hypot((((xx - .31 + .5) % 1) - .5) * 1.0, (((yy - .27 + .5) % 1) - .5) * 3.2); k2 = np.hypot((((xx - .78 + .5) % 1) - .5), (((yy - .71 + .5) % 1) - .5) * 3.0); kn = np.exp(-(k1 / .075) ** 2) + np.exp(-(k2 / .055) ** 2)   # 1 wood: grain along x, two knots per tile
g = yy * 15 + wy * 2.1 + kn * 1.9 + (fbm(3, 9, 62, 3) - .5) * 1.1; ring = .5 + .5 * np.sin(TAU * g); fib = fbm(6, 150, 63, 3); split = sm(.79, .90, fbm(3, 60, 64, 2)); h = .6 + .20 * (ring ** .7 - .5) + .26 * (fib - .5) - .34 * split - .25 * sm(.75, 1., kn)
L.append(finish(h, .0075, 1.0, .5 + .22 * (ring - .5) + .24 * (fib - .5) + .12 * (fbm(3, 5, 65) - .5) - .26 * split - .22 * sm(.35, 1, kn), .70 - .10 * (ring - .5) + .12 * (fib - .5) + .15 * split))
x2 = xx + (fbm(2, 6, 71, 3) - .5) * .16; a, b, n = cells(7, 3, 72, x2, yy + (fbm(5, 2, 73, 3) - .5) * .22, .8); gap = sm(.0, .30, b - a); h = .15 + .62 * gap ** .7 + .22 * (fbm(24, 7, 74, 4) - .5) * 1.4 + .10 * n                # 2 bark: long plates with deep gaps, running up (y)
L.append(finish(h, .034, 1.0, .5 - .26 * (1 - gap) + .16 * (n - .5) + .26 * (fbm(30, 9, 75, 4) - .5), .93 - .08 * gap))
t = (fbm(4, 2, 81, 4) - .5); lay = (yy * 5 + t * 1.3) % 1; e = sm(.0, .10, lay); h = .45 + .30 * lay * e + .16 * (fbm(34, 12, 82, 4) - .5) + .18 * (fbm(3, 3, 83, 3) - .5)                                                  # 3 slate: split layers
L.append(finish(h, .018, 1.0, .5 + .14 * (fbm(5, 5, 84) - .5) * 1.6 + .16 * (fbm(44, 14, 85, 3) - .5) - .16 * (1 - e), .60 + .22 * (fbm(8, 8, 86) - .5)))
u, v = xx * 44, yy * 44; over = (np.floor(u) + np.floor(v)) % 2; fu, fv = np.abs(u % 1 - .5) * 2, np.abs(v % 1 - .5) * 2; h = np.where(over > 0, np.sqrt(np.clip(1 - fv ** 2, 0, 1)) * (.72 + .28 * (1 - fu ** 2)), np.sqrt(np.clip(1 - fu ** 2, 0, 1)) * (.72 + .28 * (1 - fv ** 2))) * .8 + .2 * fbm(6, 6, 91)     # 4 cloth: a plain weave
L.append(finish(h, .0040, .5, .5 + .16 * (h - .6) + .14 * (fbm(5, 5, 92) - .5) + .10 * (over - .5) * .5, .95 + 0 * h))
tr = fbm(4, 9, 101, 4, xx + (fbm(3, 3, 102) - .5) * .12); h = .5 + .5 * (tr - .5) + .14 * (fbm(50, 50, 103, 2) - .5); L.append(finish(h, .0060, 1.0, .5 + .12 * (tr - .5) + .08 * (fbm(6, 6, 104) - .5), .62 + .22 * (fbm(7, 7, 105) - .5)))                                                    # 5 paint and plaster: trowel sweeps
sc = fbm(3, 240, 111, 2); dent = fbm(6, 6, 112, 3); h = .5 + .25 * (sc - .5) + .5 * (dent - .5); L.append(finish(h, .0022, 1.0, .5 + .16 * (sc - .5) + .22 * (fbm(5, 5, 113, 5) - .5), .36 + .34 * sm(.42, .78, fbm(5, 5, 114, 5)) + .14 * (sc - .5)))                                             # 6 metal: brushed, worn in patches
a, b, n = cells(15, 15, 121, xx + w1 * .5, yy + w2 * .5); peb = sm(.62, .15, a) * (n > .55) * sm(.0, .22, b - a); cr = fbm(11, 11, 122, 5); h = .35 + .42 * (cr - .5) + .40 * peb * (1 - a) + .12 * (fbm(60, 60, 123, 2) - .5); L.append(finish(h, .034, 2.0, .5 + .34 * (cr - .5) + .20 * peb * (n - .6) + .14 * (fbm(50, 50, 124, 2) - .5), .92 - .12 * peb))   # 7 earth and gravel
A = np.stack(L); left = np.concatenate([A[..., :3], np.stack([A[..., 3], A[..., 4], A[..., 4] * 0 + .5], -1)], 2); strip = left.reshape(-1, S * 2, 3)
import bpy
im = bpy.data.images.new("surfaces", S * 2, S * len(L)); im.colorspace_settings.name = "Non-Color"; px = np.ones((S * len(L), S * 2, 4), np.float32); px[..., :3] = strip; im.pixels.foreach_set(px[::-1].ravel()); im.filepath_raw = os.path.join(OUT, "surfaces.png"); im.file_format = "PNG"; im.save()
print("SURFACES", [(round(float(l[..., 2].mean()), 2), round(float(l[..., 4].mean()), 2)) for l in L], flush=True)
