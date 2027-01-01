import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group, Matrix4, Mesh, PlaneGeometry, Vector3 } from 'three';
import { solidMaterial, glowMaterial } from './materials.js';
import { signMaterial, screenMaterial } from './screens.js';
import { model } from './assets.js';
import { byId } from '../data/locations.js';
import { roomAt } from '../systems/rooms.js';
import { GLASS, watch } from './visibility.js';
import Workshop, { WorkshopPanes } from './Workshop.jsx';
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

export default function Place({ id, small }) {
  const l = byId[id], c = Math.cos(l.yaw), s = Math.sin(l.yaw), inside = useRef(), outer = useRef(), indoor = !!places[id].anchors.room;
  const { object, room, out, within } = useMemo(() => { const hit = (q) => indoor && roomAt(l.x + q.m[12] * c + q.m[14] * s, l.z - q.m[12] * s + q.m[14] * c, l.y + q.m[13] - 0.5) === id; return { object: dress(model(id, id)), room: indoor ? dress(model(id, `${id}In`)) : null, out: places[id].signs.filter((q) => !hit(q)), within: places[id].signs.filter(hit) }; }, [id, indoor, l, c, s]);
  useEffect(() => watch(id, outer.current, inside.current), [id]);
  return (
    <group name={`place-${id}`} ref={outer} position={[l.x, l.y, l.z]} rotation-y={l.yaw}>
      <primitive object={object} />
      <Signs list={out} />
      {room && <group ref={inside}><primitive object={room} /><Signs list={within} />{id === 'studio' && <Workshop small={small} />}</group>}
      {id === 'studio' && <WorkshopPanes far={GLASS.studio} small={small} />}
    </group>
  );
}

export function Machines() {
  const items = useMemo(() => Object.keys(machines).map((id) => ({ id, a: places.arcade.anchors[`machine:${id}`], object: dress(model('machines', id)) })), []);
  const ref = useRef(); useEffect(() => watch('machines', null, ref.current, 'arcade'), []);
  return <group ref={ref}>{items.map(({ id, a, object }) => <group key={id} position={a.p} rotation-y={a.yaw}><primitive object={object} /><Signs list={machines[id].signs} /></group>)}</group>;
}

export function Scenery() {
  const refs = useRef([]);
  const { fixed, islets } = useMemo(() => {
    const pick = (n, cast) => dress(model('scenery', n), { cast });
    return { fixed: [pick('keel', false), pick('mountains', false)], islets: [[pick('isletA', false), [-88, 9, -66], 0.7, 1.35], [pick('isletB', false), [62, 14, -92], 2.1, 1.35], [pick('isletC', false), [98, 5, -44], -0.6, 1.4]] };
  }, []);
  useFrame(({ clock }) => refs.current.forEach((g, i) => { if (g) g.position.y = islets[i][1][1] + Math.sin(clock.elapsedTime * 0.22 + i * 2) * 1.1; }));
  return <group name="scenery">{fixed.map((o) => <primitive key={o.name} object={o} />)}{islets.map(([o, p, ry, s], i) => <group key={o.name} ref={(g) => { refs.current[i] = g; }} position={p} rotation-y={ry} scale={s}><primitive object={o} /></group>)}</group>;
}
