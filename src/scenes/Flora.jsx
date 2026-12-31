import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { solidMaterial, glowMaterial } from './materials.js';
import { assets, flatten, model } from './assets.js';

const LOW = { pineA: 'pineLo', pineB: 'pineLo', pineC: 'pineLo', crimson: 'crimsonLo', magenta: 'magentaLo', ember: 'emberLo' };
const REACH = { flowersA: 48, flowersB: 48, flowersC: 48, mushrooms: 40, slabA: 70, slabB: 70, bushTeal: 90, bushRed: 90 };
const UP = new Vector3(0, 1, 0);

/** Instanced planting. Near trees use the full mesh, distant ones a light version; small plants drop out entirely. */
export default function Flora({ lod, view = 1 }) {
  const camera = useThree((s) => s.camera);
  const group = useMemo(() => {
    const g = new Group(), solid = solidMaterial({ sway: 1, doubleSide: true, rim: 0.35 }), still = solidMaterial({ doubleSide: true, rim: 0.4 }), glow = glowMaterial({ boost: 1.5 });
    const sets = [], q = new Quaternion(), byName = (n) => model('flora', n);
    const pool = (name, cap) => {
      const list = []; byName(name).traverse((o) => {
        if (!o.isMesh) return;
        const m = new InstancedMesh(flatten(o), o.material.name === 'glow' ? glow : /rock|slab/.test(name) ? still : solid, cap);
        m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = !/slab|flowers|mush/.test(name); m.receiveShadow = true; g.add(m); list.push(m);
      }); return list;
    };
    const lowCap = {};
    for (const [type, data] of Object.entries(assets.ground.instances)) {
      const n = data.length / 5, mats = [], pts = [];
      for (let i = 0; i < n; i++) { const [x, y, z, yaw, s] = data.subarray(i * 5, i * 5 + 5); mats.push(new Matrix4().compose(new Vector3(x, y, z), q.setFromAxisAngle(UP, yaw), new Vector3(s, s * (LOW[type] ? 0.94 + (i % 5) * 0.03 : 1), s))); pts.push(x, z); }
      sets.push({ type, n, mats, pts, hi: pool(type, n), low: LOW[type] }); if (LOW[type]) lowCap[LOW[type]] = (lowCap[LOW[type]] ?? 0) + n;
    }
    const lows = Object.fromEntries(Object.entries(lowCap).map(([k, n]) => [k, pool(k, n)]));
    g.userData = { sets, lows };
    return g;
  }, []);

  const last = useRef({ t: 1e9, x: 1e9, z: 1e9 });
  const update = () => {
    const { sets, lows } = group.userData, cx = camera.position.x, cz = camera.position.z, used = {};
    for (const s of sets) {
      let h = 0; const reach = (REACH[s.type] ?? 1e9) * view;
      for (let i = 0; i < s.n; i++) {
        const d = Math.hypot(s.pts[i * 2] - cx, s.pts[i * 2 + 1] - cz);
        if (d > reach) continue;
        if (s.low && d > lod) { const k = (used[s.low] = (used[s.low] ?? 0) + 1) - 1; for (const m of lows[s.low]) m.setMatrixAt(k, s.mats[i]); } else { for (const m of s.hi) m.setMatrixAt(h, s.mats[i]); h++; }
      }
      for (const m of s.hi) { m.count = h; m.visible = h > 0; m.instanceMatrix.needsUpdate = true; }
    }
    for (const [k, list] of Object.entries(lows)) for (const m of list) { m.count = used[k] ?? 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  };
  useEffect(() => () => group.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }), [group]);
  useFrame((_, dt) => {
    const l = last.current; l.t += dt;
    if (l.t < 0.25 || Math.hypot(camera.position.x - l.x, camera.position.z - l.z) < 2) return;
    l.t = 0; l.x = camera.position.x; l.z = camera.position.z; update();
  });
  return <primitive name="flora" object={group} />;
}
