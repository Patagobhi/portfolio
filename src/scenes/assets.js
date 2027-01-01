import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, RGBAFormat, BufferAttribute, BufferGeometry, Matrix4 } from 'three';
import { asset } from '../systems/asset.js';
import { FILES as files } from '../systems/files.js';
import { WORLD_HALF } from '../world/terrain.js';
import GroundWorker from '../world/ground.worker.js?worker&inline'; // travels with this code: as a file of its own it queued behind all the models, and the ground was only started once they were in

export const assets = {};
const index = new Map();
/** Look a model up by file and node name. Indexed at load, so it still works after the object joins the live scene. */
export const model = (file, name) => { const o = index.get(`${file}/${name}`); if (!o) throw new Error(`Model ${file}/${name} is missing`); return o; };
let pending = null;

function buildGround(onProgress) {
  return new Promise((resolve, reject) => {
    const w = new GroundWorker();
    w.onerror = (e) => reject(new Error(`Ground worker: ${e.message}`));
    w.onmessage = ({ data }) => {
      if (data.progress) return onProgress(data.progress);
      const g = data.done, tex = (arr, format, type) => { const t = new DataTexture(arr, g.N, g.N, format, type); t.magFilter = t.minFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true; return t; };
      const half = new Uint16Array(g.height.length); for (let i = 0; i < half.length; i++) half[i] = DataUtils.toHalfFloat(g.height[i]);
      g.heightTex = tex(half, RedFormat, HalfFloatType); g.surfaceTex = tex(g.surface, RGBAFormat); g.lightTex = tex(g.light, RGBAFormat);
      g.geometry = new BufferGeometry(); g.geometry.setAttribute('position', new BufferAttribute(g.pos, 3)); g.geometry.setIndex(new BufferAttribute(g.index, 1)); g.geometry.computeVertexNormals();
      const N = g.N, k = (N - 1) / (WORLD_HALF * 2), H = g.height;
      /** Bilinear ground height: the same surface the mesh and the grass use. */
      g.at = (x, z) => {
        const u = Math.min(N - 1.001, Math.max(0, (x + WORLD_HALF) * k)), v = Math.min(N - 1.001, Math.max(0, (z + WORLD_HALF) * k)), i = u | 0, j = v | 0, a = u - i, b = v - j, q = i + j * N;
        return (H[q] * (1 - a) + H[q + 1] * a) * (1 - b) + (H[q + N] * (1 - a) + H[q + N + 1] * a) * b;
      };
      w.terminate(); onProgress(1); resolve(g);
    };
    w.postMessage(0);
  });
}

/** Fetch and decode everything the world needs. Progress is real: bytes in, plus ground building. */
export function loadAssets(onProgress = () => {}) {
  if (pending) return pending;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const part = Object.fromEntries([...files, 'ground'].map((f) => [f, 0]));
  const report = (k, v) => { part[k] = v; onProgress(Object.values(part).reduce((a, b) => a + b, 0) / (files.length + 1)); };
  let left = files.length; pending = Promise.all([
    buildGround((p) => report('ground', p)).then((g) => { assets.ground = g; performance.mark('w:ground'); }),
    ...files.map((f) => loader.loadAsync(asset(`/models/${f}.glb`), (e) => e.total && report(f, 0.9 * (e.loaded / e.total))).then((g) => { assets[f] = g.scene; g.scene.traverse((o) => { if (o.name && !index.has(`${f}/${o.name}`)) index.set(`${f}/${o.name}`, o); }); if (f === 'character') assets.characterClips = g.animations; report(f, 1); if (--left === 0) performance.mark('w:models'); })),
  ]).then(() => assets).catch((e) => { pending = null; throw e; });
  return pending;
}

/** Quantised meshes carry their scale on the node; instancing needs it in the vertices. */
export function flatten(mesh) {
  const g = mesh.geometry.clone(), p = g.attributes.position, out = new Float32Array(p.count * 3), m = new Matrix4().compose(mesh.position, mesh.quaternion, mesh.scale), v = mesh.position.clone();
  mesh.updateWorldMatrix(true, false); m.copy(mesh.matrixWorld);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); out.set([v.x, v.y, v.z], i * 3); }
  g.setAttribute('position', new BufferAttribute(out, 3)); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
