import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { DynamicDrawUsage, Frustum, Group, InstancedMesh, Matrix4, MeshBasicMaterial, DoubleSide, Quaternion, Sphere, Vector3, Vector4 } from 'three';
import { solidMaterial, glowMaterial, leafMaterial } from './materials.js';
import { textures } from './surface.js';
import { assets, flatten, model } from './assets.js';
import { SHADOW_ONLY } from './shadows.js';

// How far each small plant is drawn. It dissolves over the last stretch instead of blinking out.
const REACH = { flowersA: 52, flowersB: 46, flowersC: 52, mushrooms: 42, slabA: 74, slabB: 74, bushTeal: 95, bushRed: 95, fern: 60 };
const UP = new Vector3(0, 1, 0), has = (n) => { try { return !!model('flora', n); } catch { return false; } };

/**
 * Instanced planting. Every plant keeps one position, one size and one footprint for good. Its near, middle and far version are grown from the same
 * skeleton (tools/blender/plants.py), and between two versions both are drawn with opposite dither patterns, so nothing jumps, grows or blinks while you walk.
 * Shadows always come from the middle version and never change with distance.
 */
export default function Flora({ lod, view = 1, a2c = false, shadow = 0 }) {
  const camera = useThree((s) => s.camera);
  const group = useMemo(() => {
    const g = new Group(), glow = glowMaterial({ boost: 1.5 }), sets = [], q = new Quaternion(), cache = new Map();
    const rings = [lod, lod * 2.4], band = [lod * 0.24, lod * 0.5]; // where one version hands over to the next
    const mat = (kind, fade, still) => { const k = `${kind}${fade}${still}`; if (!cache.has(k)) { const f = new Vector4(...fade); cache.set(k, kind === 'leaf' ? leafMaterial({ sway: 1, fade: f, a2c }) : solidMaterial({ sway: still ? 0 : 1, doubleSide: false, rim: still ? 0.4 : 0.3, fade: f })); } return cache.get(k); };
    const pool = (name, n, fade, still, flat) => { const list = []; model('flora', name).traverse((o) => { if (!o.isMesh) return; const m = new InstancedMesh(flatten(o), flat ? flat(o.material.name) : o.material.name === 'glow' ? glow : mat(o.material.name, fade, still), n); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.receiveShadow = !flat; g.add(m); list.push(m); }); return list; };
    const shade = { solid: new MeshBasicMaterial(), leaf: new MeshBasicMaterial({ map: textures.leaf.value, alphaTest: 0.45, side: DoubleSide }) };
    for (const [type, data] of Object.entries(assets.ground.instances)) {
      const n = data.length / 5, mats = [], at = new Float32Array(n * 2), ball = [], still = /rock|slab/.test(type), levels = [type, `${type}Mid`, `${type}Far`].filter(has), reach = (REACH[type] ?? 1e5) * view;
      for (let i = 0; i < n; i++) { const [x, y, z, yaw, s] = data.subarray(i * 5, i * 5 + 5); mats.push(new Matrix4().compose(new Vector3(x, y, z), q.setFromAxisAngle(UP, yaw), new Vector3(s, s, s))); at[i * 2] = x; at[i * 2 + 1] = z; }
      // each version's own distances: [appears from, fully there, starts to go, gone]
      const k = levels.length, spans = levels.map((_, i) => [i ? rings[i - 1] - band[i - 1] : -2, i ? rings[i - 1] : -1, i < k - 1 ? rings[i] - band[i] : reach * 0.84, i < k - 1 ? rings[i] : reach]);
      const pools = levels.map((name, i) => pool(name, n, spans[i], still)), box = pools[0].map((m) => m.geometry.boundingBox), top = Math.max(...box.map((b) => b.max.y)), wide = Math.max(...box.map((b) => Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z)));
      for (let i = 0; i < n; i++) { const [x, y, z, , s] = data.subarray(i * 5, i * 5 + 5); ball.push(new Sphere(new Vector3(x, y + top * s * 0.5, z), Math.hypot(top * 0.5, wide) * s + 0.5)); }
      if (shadow && !/slab|flowers|mush/.test(type)) for (const m of pool(levels[Math.min(shadow > 1024 ? 1 : 2, k - 1)], n, null, false, (name) => shade[name] ?? shade.solid)) { mats.forEach((x, i) => m.setMatrixAt(i, x)); m.count = n; m.visible = true; m.castShadow = true; m.layers.mask = SHADOW_ONLY; m.userData.shade = true; }
      sets.push({ type, n, mats, at, ball, spans, pools, key: levels.map(() => -1) });
    }
    g.userData = { sets, cache, shade, glow }; return g;
  }, [lod, view, a2c, shadow]);

  const tools = useRef({ frustum: new Frustum(), m: new Matrix4(), list: new Int32Array(2048) });
  useFrame(() => { // pick what stands in view. The list is sent to the graphics card only when it changes.
    const { frustum, m, list } = tools.current, cx = camera.position.x, cz = camera.position.z; camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const s of group.userData.sets) for (let k = 0; k < s.pools.length; k++) {
      const [from, , , to] = s.spans[k]; let c = 0, key = 17;
      for (let i = 0; i < s.n; i++) { const dx = s.at[i * 2] - cx, dz = s.at[i * 2 + 1] - cz, d = Math.sqrt(dx * dx + dz * dz); if (d < from || d > to || !frustum.intersectsSphere(s.ball[i])) continue; list[c++] = i; key = (Math.imul(key, 31) + i + 1) | 0; }
      if (key === s.key[k]) continue; s.key[k] = key;
      for (const p of s.pools[k]) { const a = p.instanceMatrix; for (let j = 0; j < c; j++) s.mats[list[j]].toArray(a.array, j * 16); p.count = c; p.visible = c > 0; a.clearUpdateRanges(); a.addUpdateRange(0, c * 16); a.needsUpdate = true; }
    }
  }, -0.4);
  useEffect(() => () => { group.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }); for (const x of [...group.userData.cache.values(), ...Object.values(group.userData.shade), group.userData.glow]) x.dispose(); }, [group]);
  return <primitive name="flora" object={group} />;
}
