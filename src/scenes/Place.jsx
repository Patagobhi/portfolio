import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group, Matrix4, Mesh, PlaneGeometry, Vector3 } from 'three';
import { glowMaterial, kept, solidMaterial } from './materials.js';
import { ORDER } from './order.js';
import { signMaterial, screenMaterial } from './screens.js';
import { model } from './assets.js';
import { copies } from './copies.js';
import { depthFirst } from './first.js';
import { byId } from '../data/locations.js';
import { roomAt } from '../systems/rooms.js';
import { LATER, useRooms } from '../systems/later.js';
import { GLASS, watch } from './visibility.js';
import Tower from './Tower.jsx';
import Workshop, { WorkshopPanes } from './Workshop.jsx';
import { places, machines } from '../world/generated/index.js';

export const mats = kept(() => ({ solid: solidMaterial(), room: solidMaterial({ indoor: true }), many: solidMaterial({ copies: true }), roomMany: solidMaterial({ indoor: true, copies: true }), glow: glowMaterial() }));

/** Give a loaded model our materials. indoor: it stands in a room. */
export function dress(object, { cast = true, indoor = false } = {}) {
  const m = mats();
  object.traverse((o) => { if (o.isMesh && o.renderOrder !== ORDER.depth) { const isGlow = o.material.name === 'glow' || o.material === m.glow; o.material = isGlow ? m.glow : indoor ? m.room : m.solid; o.castShadow = cast && !isGlow; o.receiveShadow = !isGlow; } });
  return object;
}

/** A node of a model together with the pieces it has several of. */
export function whole(file, name, o = {}) {
  const m = mats(), g = new Group(); g.add(dress(model(file, name), o)); g.add(copies(file, name, { solid: o.indoor ? m.roomMany : m.many, glow: m.glow }, o)); return g;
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
  const l = byId[id], c = Math.cos(l.yaw), s = Math.sin(l.yaw), inside = useRef(), outer = useRef(), indoor = !!places[id].anchors.room, state = useRooms((r) => r[id]), here = !(id in LATER) || state === 'in' || state === 'ready', own = id === 'studio'; // the shell of the studio has its walls inside; what comes late is the furniture
  const { object, out, within } = useMemo(() => { const hit = (q) => indoor && roomAt(l.x + q.m[12] * c + q.m[14] * s, l.z - q.m[12] * s + q.m[14] * c, l.y + q.m[13] - 0.5) === id; return { object: depthFirst(id, whole(id, id)), out: places[id].signs.filter((q) => !hit(q)), within: places[id].signs.filter(hit) }; }, [id, indoor, l, c, s]);
  const room = useMemo(() => (indoor && (here || own) && id !== 'tower' ? depthFirst(id, whole(own ? id : LATER[id] ?? id, `${id}In`, { indoor: true })) : null), [id, indoor, here, own]);
  useEffect(() => watch(id, outer.current, inside.current), [id]);
  return (
    <group name={`place-${id}`} ref={outer} position={[l.x, l.y, l.z]} rotation-y={l.yaw}>
      <primitive object={object} />
      <Signs list={out} />
      {indoor && <group ref={inside}>{room && <primitive object={room} />}<Signs list={within} />{own && here && <Workshop small={small} />}{id === 'tower' && here && <Tower />}</group>}
      {own && <WorkshopPanes far={GLASS.studio} />}
    </group>
  );
}

export function Machines() {
  const items = useMemo(() => Object.keys(machines).map((id) => ({ id, a: places.arcade.anchors[`machine:${id}`], object: depthFirst('arcade', dress(model('machines', id), { indoor: true })) })), []);
  const ref = useRef(); useEffect(() => watch('machines', null, ref.current, 'arcade'), []);
  return <group ref={ref}>{items.map(({ id, a, object }) => <group key={id} position={a.p} rotation-y={a.yaw}><primitive object={object} /><Signs list={machines[id].signs} /></group>)}</group>;
}
