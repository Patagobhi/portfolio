import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group, Matrix4, Mesh, PlaneGeometry, Vector3 } from 'three';
import { solidMaterial, glowMaterial } from './materials.js';
import { signMaterial, screenMaterial } from './screens.js';
import { assets } from './assets.js';
import { byId } from '../data/locations.js';
import { places, machines } from '../world/generated/index.js';

let solid, glow;
export const mats = () => { solid ??= solidMaterial(); glow ??= glowMaterial(); return { solid, glow }; };

/** Give a loaded model our materials. */
export function dress(object, { cast = true } = {}) {
  const m = mats();
  object.traverse((o) => { if (o.isMesh) { const isGlow = o.material.name === 'glow' || o.material === m.glow; o.material = isGlow ? m.glow : m.solid; o.castShadow = cast && !isGlow; o.receiveShadow = !isGlow; } });
  return object;
}

/** Painted signs and live screens attached to a model. */
export function Signs({ list }) {
  const camera = useThree((s) => s.camera), acc = useRef(0);
  const { group, live } = useMemo(() => {
    const g = new Group(), l = [];
    for (const s of list) {
      let material;
      if (s.type === 'screen') { const q = screenMaterial(s); material = q.material; l.push(q); q.mesh = null; } else material = signMaterial(s);
      const mesh = new Mesh(new PlaneGeometry(s.w, s.h), material); mesh.applyMatrix4(new Matrix4().fromArray(s.m)); mesh.renderOrder = 3; g.add(mesh);
      if (s.type === 'screen') l[l.length - 1].mesh = mesh;
    }
    return { group: g, live: l };
  }, [list]);
  const p = useMemo(() => new Vector3(), []);
  useFrame(({ clock }, dt) => {
    acc.current += dt; if (acc.current < 0.09) return; acc.current = 0;
    for (const s of live) if (s.mesh.getWorldPosition(p).distanceToSquared(camera.position) < 20 * 20) s.draw(clock.elapsedTime);
  });
  return <primitive object={group} />;
}

export default function Place({ id }) {
  const l = byId[id];
  const object = useMemo(() => dress(assets[id].getObjectByName(id)), [id]);
  return (
    <group position={[l.x, l.y, l.z]} rotation-y={l.yaw}>
      <primitive object={object} />
      <Signs list={places[id].signs} />
    </group>
  );
}

export function Machines() {
  const items = useMemo(() => Object.keys(machines).map((id) => ({ id, a: places.arcade.anchors[`machine:${id}`], object: dress(assets.machines.getObjectByName(id)) })), []);
  return items.map(({ id, a, object }) => <group key={id} position={a.p} rotation-y={a.yaw}><primitive object={object} /><Signs list={machines[id].signs} /></group>);
}

export function Scenery() {
  const refs = useRef([]);
  const { fixed, islets } = useMemo(() => {
    const s = assets.scenery, pick = (n, cast) => dress(s.getObjectByName(n), { cast });
    return { fixed: [pick('keel', false), pick('mountains', false)], islets: [[pick('isletA', false), [-88, 9, -66], 0.7, 1.35], [pick('isletB', false), [62, 14, -92], 2.1, 1.35], [pick('isletC', false), [98, 5, -44], -0.6, 1.4]] };
  }, []);
  useFrame(({ clock }) => refs.current.forEach((g, i) => { if (g) g.position.y = islets[i][1][1] + Math.sin(clock.elapsedTime * 0.22 + i * 2) * 1.1; }));
  return <>{fixed.map((o) => <primitive key={o.name} object={o} />)}{islets.map(([o, p, ry, s], i) => <group key={o.name} ref={(g) => { refs.current[i] = g; }} position={p} rotation-y={ry} scale={s}><primitive object={o} /></group>)}</>;
}
