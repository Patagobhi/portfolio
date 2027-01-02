// The last step for every model in public/models: trims what nobody can see and packs the rest (src/systems/planes.js).
// The exporters call it; tools/pack-models.mjs does it by hand.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { Logger, PropertyType, VertexLayout } from '@gltf-transform/core';
import { cloneDocument, dedup, mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { NAME, unpack } from '../../src/systems/planes.js';

const C = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const zig = (v) => (v << 1) ^ (v >> 31), wrap = (v, B) => (B === 1 ? (v << 24) >> 24 : B === 2 ? (v << 16) >> 16 : v | 0), deflate = (b) => [7, 8, 9].map((memLevel) => deflateRawSync(b, { level: 9, memLevel })).sort((a, b) => a.length - b.length)[0];

/** n x k integers -> steps, one run per byte. */
function runs(d, n, k, B, green) {
  const out = Buffer.alloc(n * k * B), last = new Int32Array(k), r = new Int32Array(k);
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < k; a++) { r[a] = d[i * k + a] - last[a] | 0; last[a] = d[i * k + a]; }
    if (green) { r[0] -= r[1]; r[2] -= r[1]; }
    for (let a = 0; a < k; a++) { const z = zig(wrap(r[a], B)); for (let b = 0; b < B; b++) out[(a * B + b) * n + i] = (z >>> (8 * b)) & 255; }
  }
  return out;
}
/** A unit vector folded onto a square of +-X, rounded to the best of the four neighbours. */
function fold(x, y, z, X) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = y / l; if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u >= 0 ? 1 : -1), (1 - Math.abs(u)) * (v >= 0 ? 1 : -1)];
  let best = null, most = -1e9; for (const a of [Math.floor(u * X), Math.ceil(u * X)]) for (const b of [Math.floor(v * X), Math.ceil(v * X)]) { let p = a / X, q = b / X; const c = 1 - Math.abs(p) - Math.abs(q), t = c < 0 ? -c : 0; p += p >= 0 ? -t : t; q += q >= 0 ? -t : t; const d = (p * x + q * y + c * z) / Math.hypot(p, q, c); if (d > most) { most = d; best = [a, b]; } } if (!best) throw new Error(`direction ${[x, y, z]}`); return best;
}

const glb = (json, body) => {
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]); const head = Buffer.alloc(20), h2 = Buffer.alloc(8); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + body.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16); h2.writeUInt32LE(body.length, 0); h2.write('BIN\0', 4);
  return Buffer.concat([head, text, h2, body]);
};
/** Read a model for the tools, packed or not. */
export async function open(io, file) {
  const b = readFileSync(file), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n)), own = json.extensions?.[NAME]; if (!own) return io.read(file);
  const bin = b.subarray(28 + n), data = inflateRawSync(bin.subarray(own.o, own.o + own.l)), out = []; let at = 0;
  json.bufferViews = json.bufferViews.map((v) => { const e = v.extensions?.[NAME], raw = e ? Buffer.from(unpack(data, e)) : Buffer.from(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)), pad = Buffer.alloc((4 - (raw.length % 4)) % 4), w = { buffer: 0, byteOffset: at, byteLength: raw.length, ...(v.byteStride ? { byteStride: v.byteStride } : {}) }; out.push(raw, pad); at += raw.length + pad.length; return w; });
  json.buffers = [{ byteLength: at }]; delete json.extensions[NAME]; for (const k of ['extensionsUsed', 'extensionsRequired']) json[k] = json[k].filter((e) => e !== NAME); return io.readBinary(new Uint8Array(glb(json, Buffer.concat(out))));
}

/** What a model is seen from decides how exact it must be: some are held up to the camera, the landscape never is. */
const FINE = /(character|entry)\.glb$/, FAR = /(islands|mountains|flora|flowers)\.glb$/;
/** Parts with a file of their own: the rooms nobody can see from outside come after the rest (src/scenes/later.js), and the panes that hide the workshop until then come before it. */
const APART = { hall: ['hallIn', 'hall-in'], workshop: ['room_pane', 'panes'] };
const apart = (file) => { const [, dir, id] = file.replace(/\\/g, '/').match(/^(.*?)([^/]+)\.glb$/); return APART[id] && { node: APART[id][0], file: `${dir}${APART[id][1]}.glb` }; };
const theirs = (part, n) => n.getName() === part.node || n.getName().startsWith(`${part.node}_copies`); // a room takes the pieces that stand in it along
const top = (doc) => doc.getRoot().listScenes()[0].listChildren(), fell = (n) => { for (const c of n.listChildren()) fell(c); n.dispose(); };
/** A model with the part that was split off back in its place. */
export async function whole(io, file) {
  const doc = await open(io, file), part = apart(file); if (!part || top(doc).some((n) => theirs(part, n))) return doc;
  mergeDocuments(doc, await open(io, part.file)); const [scene, more] = doc.getRoot().listScenes(); for (const n of more.listChildren()) scene.addChild(n); more.dispose();
  doc.setLogger(new Logger(Logger.Verbosity.ERROR)); return doc.transform(unpartition(), dedup({ propertyTypes: [PropertyType.MATERIAL], keepUniqueNames: true })); // one block of data, and one `solid` instead of two
}
export async function pack(io, file) {
  const part = apart(file), all = part && await open(io, file);
  if (part && top(all).some((n) => theirs(part, n))) {
    const was = statSync(file).size, made = []; all.setLogger(new Logger(Logger.Verbosity.ERROR));
    for (const [f, own] of [[file, false], [part.file, true]]) { const d = cloneDocument(all); for (const n of top(d)) if (theirs(part, n) !== own) fell(n); await d.transform(prune({ keepAttributes: true, keepLeaves: true })); await io.write(f, d); made.push(await packed(io, f)); }
    return [was, made[0][1] + made[1][1]];
  }
  return packed(io, file);
}
async function packed(io, file) {
  const fine = FINE.test(file), far = FAR.test(file);
  const was = statSync(file).size, doc = await open(io, file), root = doc.getRoot(); for (const e of root.listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
  const use = new Map(), tell = (a, s) => a && !use.has(a) && use.set(a, s); for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { tell(p.getIndices(), 'index'); for (const s of p.listSemantics()) tell(p.getAttribute(s), s); }
  for (const [a, s] of use) if (/COLOR|_LIGHT/.test(s) && a.getArray() instanceof Uint16Array) a.setArray(Uint8Array.from(a.getArray(), (v) => Math.round(v / 257))); // the alpha of _LIGHT is a material number: n / 255 exactly, either way
  const { json, resources } = await io.setVertexLayout(VertexLayout.SEPARATE).writeJSON(doc, {}), names = json.accessors.map(() => 'data'); for (const m of json.meshes) for (const p of m.primitives) { if (p.indices !== undefined) names[p.indices] = 'index'; for (const [k, i] of Object.entries(p.attributes)) names[i] = k; }
  const bin = Object.fromEntries(json.buffers.map((b, i) => [i, resources[b.uri]])), views = [], runs_ = [], pictures = []; let o = 0, worst = 0;
  json.accessors.forEach((a, i) => {
    const s = names[i], v = json.bufferViews[a.bufferView], [T, B] = C[a.componentType], k = SIZE[a.type], n = a.count, st = (v.byteStride ?? k * B) / B, from = new T(bin[v.buffer].slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength).buffer, a.byteOffset ?? 0), src = new T(n * k); for (let p = 0; p < n; p++) for (let c = 0; c < k; c++) src[p * k + c] = from[p * st + c];
    const spec = { n, k, T: a.componentType, s: s === 'index' || s === 'data' ? k * B : Math.ceil((k * B) / 4) * 4, o }; let best;
    if (s === 'index') { let top = 0; const q = Buffer.alloc(n * B); for (let p = 0; p < n; p++) { const z = zig(top - src[p]); if (src[p] >= top) top = src[p] + 1; for (let b = 0; b < B; b++) q[b * n + p] = (z >>> (8 * b)) & 255; } best = q; spec.m = 'index'; }
    else if (s === 'NORMAL' && T !== Float32Array) { const X = fine ? 511 : 127, q = new Int32Array(n * 2); for (let p = 0; p < n; p++) q.set(fold(src[p * 3], src[p * 3 + 1], src[p * 3 + 2], X), p * 2); best = runs(q, n, 2, fine ? 2 : 1); spec.m = 'oct'; spec.x = [X, B === 1 ? 127 : 32767]; }
    else {
      const metres = T === Float32Array && s.startsWith('TEXCOORD'); let d = metres ? Int32Array.from(src, (v) => Math.round(v * 16384)) : T === Float32Array ? new Int32Array(src.buffer) : Int32Array.from(src); if (metres) spec.x = 16384; // 4 mm of surface
      const coarse = far && s === 'POSITION' && T === Int16Array; if (s === '_LIGHT' || coarse || (s.startsWith('TEXCOORD') && T === Uint16Array)) { const x = s === '_LIGHT' ? [[255, 127], [255, 127], [255, 127], [1, 1]] : Array.from({ length: k }, () => (coarse ? [32767, 4095] : [65535, 16383])); d = d.map((v, p) => Math.round((v * x[p % k][1]) / x[p % k][0])); spec.x = x; }
      best = runs(d, n, k, B); if (/COLOR|_LIGHT/.test(s)) { const g = runs(d, n, k, B, true); if (deflate(g).length < deflate(best).length) { best = g; spec.m = 'green'; } }
    }
    runs_.push(best); o += best.length; views.push({ buffer: 0, byteOffset: 0, byteLength: n * spec.s, ...(spec.s !== k * B ? { byteStride: spec.s } : {}), extensions: { [NAME]: spec } }); a.bufferView = i; delete a.byteOffset;
    // check it with the code the website uses
    const near = typeof spec.x === 'number' ? 0.6 / spec.x : 0, back = new T(unpack(best, { ...spec, o: 0 })), w = spec.s / B; for (let p = 0; p < n; p++) for (let c = 0; c < k; c++) { const e = Math.abs(back[p * w + c] - src[p * k + c]), lim = s === '_LIGHT' && c < 3 ? 1 : s.startsWith('TEXCOORD') && T === Uint16Array ? 2 : s === 'NORMAL' ? (B === 1 ? 2 : 180) : s === 'POSITION' && far ? 5 : near; if (e > lim) { if (s === 'NORMAL' && fold(...src.slice(p * 3, p * 3 + 3), 1).some(Number.isNaN)) continue; worst = Math.max(worst, e); if (worst === e) pack.last = `${s} ${p}/${c}: ${src.slice(p * k, p * k + k)} -> ${back.slice(p * w, p * w + k)}`; } }
  });
  if (worst) throw new Error(`${file}: unpacks wrongly, ${pack.last}`);
  const all = Buffer.concat(runs_), small = deflate(all); let at = Math.ceil(small.length / 4) * 4; if (!inflateRawSync(small).equals(all)) throw new Error('deflate');
  for (const im of json.images ?? []) { const b = Buffer.from(im.uri ? resources[im.uri] : bin[json.bufferViews[im.bufferView].buffer].slice(json.bufferViews[im.bufferView].byteOffset ?? 0).subarray(0, json.bufferViews[im.bufferView].byteLength)); delete im.uri; im.bufferView = views.length; views.push({ buffer: 0, byteOffset: at, byteLength: b.length }); pictures.push([at, b]); at = Math.ceil((at + b.length) / 4) * 4; }
  const body = Buffer.alloc(at); small.copy(body); for (const [p, b] of pictures) b.copy(body, p);
  json.bufferViews = views; json.buffers = [{ byteLength: at }]; json.extensions = { ...json.extensions, [NAME]: { o: 0, l: small.length } }; json.extensionsUsed = [...(json.extensionsUsed ?? []), NAME]; json.extensionsRequired = [...(json.extensionsRequired ?? []), NAME];
  const file_ = glb(json, body); writeFileSync(file, file_); return [was, file_.length, Buffer.byteLength(JSON.stringify(json))];
}
