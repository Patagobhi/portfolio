// Our own packing for model data: numbers are stored as steps from one point to the next, each byte of a number in its own run, and the whole file is deflated once.
// It is about a quarter smaller than meshopt with gzip on top, and the browser inflates it natively. Written by tools/lib/pack.mjs, which checks every file with this same code.
export const NAME = 'SIMANT_planes';
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

/** One list of numbers. v: n points, k numbers each, T component type, s bytes from one point to the next, o where it starts, m how it was stored, x what the largest stored number stands for. */
export function unpack(data, { n, k, T, s, o, m = '', x }) {
  const A = TYPES[T], out = new ArrayBuffer(n * s), view = new A(out), w = s / A.BYTES_PER_ELEMENT, oct = m === 'oct', c = oct ? 2 : k, B = T === 5126 || T === 5125 ? 4 : oct ? (x[0] > 255 ? 2 : 1) : A.BYTES_PER_ELEMENT, sum = new Int32Array(c), row = new Int32Array(c), ints = T === 5126 ? new Int32Array(out) : view;
  if (m === 'index') { let top = 0; for (let i = 0; i < n; i++) { let z = 0; for (let b = 0; b < B; b++) z |= data[o + b * n + i] << (8 * b); const v = top - ((z >>> 1) ^ -(z & 1)); if (v >= top) top = v + 1; view[i] = v; } return out; }
  const keep = x && !oct && T !== 5126 ? x.map((a) => a[0] / a[1]) : null, part = T === 5126 && x ? 1 / x : 0, signed = T === 5120 || T === 5122;
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < c; a++) { const p = o + a * B * n + i; let z = data[p]; if (B > 1) z |= data[p + n] << 8; if (B > 2) z |= (data[p + 2 * n] << 16) | (data[p + 3 * n] << 24); row[a] = (z >>> 1) ^ -(z & 1); }
    if (m === 'green') { row[0] += row[1]; row[2] += row[1]; }
    for (let a = 0; a < c; a++) sum[a] = B === 1 ? (sum[a] + row[a]) << 24 >> 24 : B === 2 ? (sum[a] + row[a]) << 16 >> 16 : (sum[a] + row[a]) | 0;
    const q = i * w;
    if (oct) { // a direction, unfolded from a square
      const [X, max] = x; let u = sum[0] / X, v = sum[1] / X; const z = 1 - Math.abs(u) - Math.abs(v), t = z < 0 ? -z : 0; u += u >= 0 ? -t : t; v += v >= 0 ? -t : t; const l = max / Math.sqrt(u * u + v * v + z * z); view[q] = Math.round(u * l); view[q + 1] = Math.round(v * l); view[q + 2] = Math.round(z * l);
    } else if (keep) for (let a = 0; a < c; a++) view[q + a] = Math.round((signed ? sum[a] : B === 1 ? sum[a] & 255 : sum[a] & 65535) * keep[a]);
    else if (part) for (let a = 0; a < c; a++) view[q + a] = sum[a] * part;
    else for (let a = 0; a < c; a++) ints[q + a] = sum[a];
  }
  return out;
}

/** Inflate, with the browser's own code where it has it. */
export async function inflate(bytes) {
  if (typeof DecompressionStream === 'function') try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch { /* an older browser that knows only gzip */ }
  return (await import('three/examples/jsm/libs/fflate.module.js')).inflateSync(bytes);
}

/** Lets three's GLTFLoader read it. `gently` unpacks one list at a time and lets frames through in between. */
export const planes = (parser, gently = false) => {
  const own = parser.json.extensions?.[NAME]; let data = null;
  return {
    name: NAME,
    loadBufferView(i) {
      const v = parser.json.bufferViews[i].extensions?.[NAME]; if (!v) return null;
      data ??= parser.getDependency('buffer', 0).then((b) => inflate(new Uint8Array(b, own.o, own.l))); return gently ? data.then((d) => new Promise((done) => setTimeout(() => done(unpack(d, v))))) : data.then((d) => unpack(d, v));
    },
  };
};
