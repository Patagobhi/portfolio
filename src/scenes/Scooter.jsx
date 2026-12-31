import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { scooter } from '../systems/scooter.js';
import { model } from './assets.js';
import { moving } from './shadows.js';
import { dress } from './Place.jsx';

export default function Scooter() {
  const root = useRef(), parts = useMemo(() => Object.fromEntries(['deck', 'front', 'wheelF', 'wheelR'].map((n) => [n, dress(model('scooter', n))])), []);
  const steer = useRef(), wf = useRef(), wr = useRef();
  useFrame(() => {
    const s = scooter, g = root.current; g.position.set(s.x, s.y + Math.sin(Math.min(1, s.pop) * Math.PI) * 0.1, s.z); g.rotation.set(0, s.yaw, s.riding ? s.lean : 0.16, 'YXZ'); // parked, it leans on its stand
    steer.current.rotation.y = s.steer; wf.current.rotation.x = wr.current.rotation.x = s.spin;
  }, -1.5);
  return (
    <group ref={root} userData={moving}>
      <primitive object={parts.deck} />
      <group ref={wr} position={[0, 0.105, -0.44]}><primitive object={parts.wheelR} /></group>
      <group position={[0, 0.2, 0.36]} rotation-x={-0.14}>
        <group ref={steer}><primitive object={parts.front} /><group position={[0, -0.095, 0.075]}><group ref={wf}><primitive object={parts.wheelF} /></group></group></group>
      </group>
    </group>
  );
}
