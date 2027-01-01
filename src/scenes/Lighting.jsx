import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Object3D } from 'three';
import { SUN } from './atmosphere.js';
import { shared } from './materials.js';
import { layeredShadows } from './shadows.js';
import { roomPresence } from './Workshop.jsx';
import { player } from '../systems/runtime.js';

/** One sun with one shadow map that follows the player in whole-texel steps, plus a violet/teal sky fill. */
export default function Lighting({ shadow }) {
  const gl = useThree((s) => s.gl); useEffect(() => (shadow ? layeredShadows(gl) : undefined), [gl, shadow]);
  const ref = useRef(), target = useMemo(() => new Object3D(), []), R = 36, texel = (R * 2) / (shadow || 1024);
  useFrame((_, dt) => {
    roomPresence(dt); const step = texel * Math.round(2.25 / texel), s = (v) => Math.round(v / step) * step; // whole texels, so the edges never crawl
    target.position.set(s(player.x), Math.max(0, Math.round((player.y - 6) / 4) * 4), s(player.z - 5)); // follows him up the climb and round the wheel
    target.updateMatrixWorld();
    ref.current.intensity = 4.1 + 0.34 * Math.sin(shared.uTime.value * 0.11) + 0.16 * Math.sin(shared.uTime.value * 0.047 + 2); // thin cloud passing over the sun
    ref.current.position.copy(target.position).addScaledVector(SUN, 80);
  });
  return (
    <>
      <hemisphereLight args={['#8f7dff', '#1f6f86', 1.75]} />
      <directionalLight color="#ff8fb0" intensity={0.5} position={[30, 22, -60]} />
      <directionalLight ref={ref} target={target} color="#ffad68" intensity={4.1} castShadow={shadow > 0} shadow-mapSize={[shadow || 1, shadow || 1]} shadow-bias={-0.0009} shadow-normalBias={0.085} shadow-radius={1.6}
        shadow-camera-left={-R} shadow-camera-right={R} shadow-camera-top={R} shadow-camera-bottom={-R} shadow-camera-near={10} shadow-camera-far={170} />
      <primitive object={target} />
    </>
  );
}
