import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { doors, updateDoors } from '../systems/doors.js';
import { model } from './assets.js';
import { moving } from './shadows.js';
import { dress } from './Place.jsx';
import { Vector4 } from 'three';
import { glowMaterial, kept, solidMaterial } from './materials.js';

const own = kept(() => ({ solid: solidMaterial({ fade: new Vector4(-2, -1, 1e5, 1e6) }), glow: glowMaterial({ near: true }) }));
/** An open leaf swings through the place where the camera stands, so like the plants it dissolves between the camera and him. */
const soft = (o) => { o.traverse((m) => { if (m.isMesh) m.material = m.castShadow ? own().solid : own().glow; }); return o; };

/** Two leaves per building. The collision system owns the angle; these meshes only copy it. */
export default function Doors() {
  const refs = useRef([]), leaves = useMemo(() => doors.flatMap((d) => { const a = soft(dress(model(d.id, 'leaf'))); return d.leaves.map((l, i) => ({ l, y: d.y, key: `${d.id}${i}`, object: i ? a.clone() : a })); }), []);
  useFrame((_, dt) => { updateDoors(Math.min(dt, 0.05)); leaves.forEach(({ l }, i) => { if (refs.current[i]) refs.current[i].rotation.y = l.yaw; }); }, -3);
  return leaves.map(({ l, y, key, object }, i) => <group userData={moving} key={key} ref={(g) => { refs.current[i] = g; }} position={[l.hx, y, l.hz]} rotation-y={l.yaw}><primitive object={object} /></group>);
}
