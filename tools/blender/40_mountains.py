"""The mountain range round the island: ridged summits worn down by simulated rain, so that valleys, gullies and spurs run the way water would cut them.
The sun never moves, so its light and the shadows between the peaks are computed here and stored in one long picture (u = direction, v = distance).
Run with ROOT defined. GRID (default 1536) is the working resolution. Writes _export/mountains.glb and _export/ridge.png."""
import os, sys, time; sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import importlib, simkit; importlib.reload(simkit); from simkit import *
OUT = os.path.join(ROOT, "blender-projects", "_export"); t0 = time.time(); GRID = int(globals().get("GRID", 1536)); HALF = 545.; CELL = 2 * HALF / GRID; BASE = -46.; R0, R1 = 205., 520.; SEA = -38.
SUN = np.array((-.4226, math.tan(math.radians(15.5)), -.9063)); SUN /= np.linalg.norm(SUN)                                                           # DISC in src/scenes/atmosphere.js
rg = np.random.default_rng(12); PERM = rg.permutation(256); ANG = rg.random(256) * TAU; GX, GY = np.cos(ANG).astype(np.float32), np.sin(ANG).astype(np.float32)
def noise(x, y, s=0):
    i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32); u, v = (x - i).astype(np.float32), (y - j).astype(np.float32); a, b = u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)
    def g(di, dj): k = PERM[(PERM[(i + di + s * 31) & 255] + j + dj) & 255]; return GX[k] * (u - di) + GY[k] * (v - dj)
    return 1.5 * ((g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b)
def ridged(x, y, n, s, gain=.5):
    out, amp, w, tot = 0, 1., 1., 0
    for k in range(n): q = 1 - np.abs(noise(x, y, s + k)); q = q * q; out = out + q * amp * w; tot += amp; w = np.clip(q * 1.6, 0, 1); x, y, amp = x * 2.03 + 7.1, y * 2.03 - 3.7, amp * gain
    return out / tot
ax = ((np.arange(GRID) + .5) * CELL - HALF).astype(np.float32); X, Z = np.meshgrid(ax, ax); RR = np.hypot(X, Z)
# direction (degrees from north, clockwise), distance, height of the summit, breadth. The sun stands at -25: there the range dips.
PEAKS = [(-64, 335, 112, 92), (-50, 300, 74, 74), (-38, 385, 58, 84), (-25, 430, 36, 90), (-13, 365, 70, 78), (-3, 400, 132, 104), (8, 330, 76, 70), (20, 300, 58, 64), (33, 355, 108, 90), (49, 320, 74, 74), (65, 385, 116, 100), (83, 310, 66, 72), (101, 355, 98, 90), (119, 300, 58, 68), (137, 365, 108, 94), (155, 320, 70, 76), (174, 375, 120, 100), (-169, 310, 64, 72), (-151, 355, 102, 92), (-133, 300, 62, 70), (-115, 375, 114, 98), (-97, 310, 76, 76), (-80, 345, 90, 84)]
wx, wz = X + 26 * noise(X / 95, Z / 95, 3) + 9 * noise(X / 31, Z / 31, 4), Z + 26 * noise(X / 95 + 9, Z / 95, 5) + 9 * noise(X / 31, Z / 31 + 5, 6); E_ = np.zeros_like(X)
for az, r, h, w in PEAKS: a = math.radians(az); d = np.hypot(wx - math.sin(a) * r, wz + math.cos(a) * r) / w; q = (h - BASE) * np.exp(-1.25 * d ** 1.25); E_ = np.logaddexp(E_ / 7, q / 7) * 7
E_ -= 7 * math.log(len(PEAKS)) * .5; keep = smooth(R0 + 8, R0 + 60, RR) * smooth(R1 + 14, R1 - 30, RR); R_ = ridged(wx / 120, wz / 120, 6, 10); H = (BASE + np.maximum(E_, 0) * keep * (.50 + .74 * R_)).astype(np.float32)
def blur(a): a = (np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4; return (np.roll(a, 1, 1) + 2 * a + np.roll(a, -1, 1)) / 4
def tap(a, x, y): i, j = x.astype(np.int32), y.astype(np.int32); u, v = x - i, y - j; k = j * GRID + i; f = a.ravel(); return f[k] * (1 - u) * (1 - v) + f[k + 1] * u * (1 - v) + f[k + GRID] * (1 - u) * v + f[k + GRID + 1] * u * v, k, u, v
def rain(H, drops, steps, seed):
    g = np.random.default_rng(seed); H = H / CELL; idx = g.choice(np.flatnonzero(H.ravel() > (SEA + 6) / CELL), drops); x, y = idx % GRID + g.random(drops), idx // GRID + g.random(drops); x, y = np.clip(x, 2, GRID - 3), np.clip(y, 2, GRID - 3); dx = dy = np.zeros(drops); vel, wat, sed = np.ones(drops), np.ones(drops), np.zeros(drops)
    for _ in range(steps):
        f = H.ravel(); i, j = x.astype(np.int32), y.astype(np.int32); u, v = x - i, y - j; k = j * GRID + i; a, b, c, d = f[k], f[k + 1], f[k + GRID], f[k + GRID + 1]; gx, gy = (b - a) * (1 - v) + (d - c) * v, (c - a) * (1 - u) + (d - b) * u; h0 = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
        dx, dy = dx * .12 - gx * .88, dy * .12 - gy * .88; l = np.hypot(dx, dy) + 1e-9; dx, dy = dx / l, dy / l; nx, ny = np.clip(x + dx, 2, GRID - 3), np.clip(y + dy, 2, GRID - 3); dh = tap(H, nx, ny)[0] - h0
        cap = np.maximum(-dh, .012) * vel * wat * 7; drop = np.where(dh > 0, np.minimum(dh, sed), np.maximum(0, sed - cap) * .30); take = np.where(dh > 0, 0, np.minimum(np.maximum(0, cap - sed) * .32, -dh * .8)); m = drop - take; sed = sed - m
        D = np.bincount(np.concatenate([k, k + 1, k + GRID, k + GRID + 1]), np.concatenate([m * (1 - u) * (1 - v), m * u * (1 - v), m * (1 - u) * v, m * u * v]), GRID * GRID).reshape(GRID, GRID); H = H + np.clip(blur(D), -.5, .5); vel = np.sqrt(np.clip(vel * vel - dh * 2.2, .02, 30)); wat = wat * .975; x, y = nx, ny
    return (H * CELL).astype(np.float32)
for k in range(6): H = rain(H, int(60000 * (GRID / 1024) ** 2), 46, 30 + k)
H = .75 * H + .25 * blur(H); print("worn", round(time.time() - t0, 1), flush=True)
# ---- light: sun with soft shadows between the peaks, open sky, snow where it can lie
gz, gx = np.gradient(H, CELL); n = np.stack([-gx, np.ones_like(H), -gz], -1); n /= np.linalg.norm(n, axis=-1)[..., None]; flat = SUN[[0, 2]] / np.linalg.norm(SUN[[0, 2]]); rise = SUN[1] / np.linalg.norm(SUN[[0, 2]])
I, J = np.meshgrid(np.arange(GRID, dtype=np.float32), np.arange(GRID, dtype=np.float32)); up = np.full_like(H, -9.)
step = 1.4
for s in range(1, 150): d = step * s * (1 + s * .006); px, py = np.clip(I + flat[0] * d, 0, GRID - 2), np.clip(J + flat[1] * d, 0, GRID - 2); up = np.maximum(up, (tap(H, px, py)[0] - H) / (d * CELL))
shade = smooth(rise + .045, rise - .045, up); lit = np.clip(n @ SUN * 1.25 + .06, 0, 1) * shade; sky = np.zeros_like(H)
for k in range(12):
    a = k / 12 * TAU; m = np.zeros_like(H)
    for s in (1.5, 3, 6, 11, 20, 36, 60): px, py = np.clip(I + math.cos(a) * s, 0, GRID - 2), np.clip(J + math.sin(a) * s, 0, GRID - 2); m = np.maximum(m, (tap(H, px, py)[0] - H) / (s * CELL))
    sky += 1 - np.sin(np.arctan(m))
sky = sky / 12 * (.6 + .4 * n[..., 1]); line = 34 + 10 * noise(X / 40, Z / 40, 21) + 5 * noise(X / 11, Z / 11, 22); snow = smooth(line - 7, line + 9, H) * smooth(.40, .60, n[..., 1]); strata = .5 + .28 * np.sin(H * .62 + 3.2 * noise(X / 60, Z / 60, 23)) + .22 * noise(X / 7, H / 2.2 + Z / 9, 24)
W, HT = int(globals().get("WIDTH", 4096)), int(globals().get("WIDTH", 4096)) // 8; u = (np.arange(W) + .5) / W * TAU; v = R0 + (np.arange(HT) + .5) / HT * (R1 - R0); A, V = np.meshgrid(u, v); px, py = (np.sin(A) * V + HALF) / CELL - .5, (-np.cos(A) * V + HALF) / CELL - .5
sheet = np.concatenate([tap(a.astype(np.float32), px, py)[0] for a in (np.sqrt(lit), sky, .5 * np.clip(strata, 0, 1) + .5 * snow)]); rgba = np.stack([np.clip(sheet, 0, 1)[::-1]] * 3 + [np.ones_like(sheet)], -1).astype(np.float32); im = bpy.data.images.new("ridge", W, HT * 3); im.colorspace_settings.name = "Non-Color"; im.pixels.foreach_set(rgba.ravel()); im.filepath_raw = os.path.join(OUT, "ridge.png"); im.file_format = "PNG"; im.save()
print("lit", round(time.time() - t0, 1), flush=True)
# ---- the mesh: a fine ring, thinned where the slope is plain
C = collection("ENVIRONMENT_Mountains"); na, nr = 1500, 96; a = np.arange(na) / na * TAU; r = R0 + (np.arange(nr + 1) / nr) ** 1.1 * (R1 - R0); A, Rr = np.meshgrid(a, r); x, z = np.sin(A) * Rr, -np.cos(A) * Rr; y = tap(H, (x + HALF) / CELL - .5, (z + HALF) / CELL - .5)[0]; P = np.stack([x, y, z], -1).reshape(-1, 3); Q = y.reshape(-1)
j, i = np.meshgrid(np.arange(nr), np.arange(na), indexing="ij"); q = np.stack([j * na + i, j * na + (i + 1) % na, (j + 1) * na + (i + 1) % na, (j + 1) * na + i], -1).reshape(-1, 4); q = q[Q[q].max(1) > SEA - 2]; used, inv = np.unique(q, return_inverse=True); o = obj("range", P[used], inv.reshape(-1, 4)[:, ::-1].tolist(), C)
m = o.modifiers.new("d", "DECIMATE"); m.ratio = int(globals().get("TRIS", 42000)) / tris(o); active(o); apply(o); me = o.data; me.calc_loop_triangles(); P = coords(o); T = np.array([t.vertices for t in me.loop_triangles]); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T[fn[:, 1] < 0] = T[fn[:, 1] < 0][:, ::-1]
ang = (np.arctan2(P[:, 0], -P[:, 2]) / TAU) % 1; rad = (np.hypot(P[:, 0], P[:, 2]) - R0) / (R1 - R0); cen = P[T].mean(1); sec = ((np.arctan2(cen[:, 0], -cen[:, 2]) / TAU % 1) * 8).astype(int); mat = bpy.data.materials.new("ridge")
for k in range(8):
    t = T[sec == k]; used, inv = np.unique(t, return_inverse=True); g = obj(f"range{k}", P[used], inv.reshape(-1, 3).tolist(), C, mat=mat); uvl = g.data.uv_layers.new(name="UVMap"); lv = np.empty(len(g.data.loops), np.int32); g.data.loops.foreach_get("vertex_index", lv); uu = ang[used][lv].reshape(-1, 3); uu = np.where(uu.max(1, keepdims=True) - uu > .5, uu + 1, uu); uvl.data.foreach_set("uv", np.stack([uu.ravel(), 1 - rad[used][lv]], 1).astype(np.float32).ravel())
bpy.data.objects.remove(o); bpy.ops.object.select_all(action="DESELECT"); [x.select_set(True) for x in C.objects]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "mountains.glb"), export_format="GLB", use_selection=True, export_normals=False, export_animations=False, export_image_format="NONE"); print("RANGE", sum(tris(x) for x in C.objects), "tris", round(time.time() - t0, 1), "s; highest", round(float(H.max())), flush=True)
