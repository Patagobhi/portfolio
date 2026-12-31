import { useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../systems/store.js';
import { detectQuality } from '../systems/quality.js';
import { ENTRY } from '../data/entry.js';
import { loadAssets } from './assets.js';
import { makeDetail, shared } from './materials.js';
import Sky from './Sky.jsx';
import Ground from './Ground.jsx';
import Grass from './Grass.jsx';
import Flora from './Flora.jsx';
import Lighting from './Lighting.jsx';
import Place, { Machines, Scenery } from './Place.jsx';
import PostFX, { PlainTone } from './PostFX.jsx';

function Clock() {
  useFrame((_, dt) => { shared.uTime.value += Math.min(dt, 0.1); });
  return null;
}
function Ready({ onReady }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => { let live = true; (async () => { await gl.compileAsync(scene, camera); if (live) requestAnimationFrame(() => requestAnimationFrame(onReady)); })(); return () => { live = false; }; }, [gl, scene, camera, onReady]);
  return null;
}
function DevCamera() { // look-dev only: window.__cam([x,y,z],[x,y,z],fov)
  const camera = useThree((s) => s.camera);
  useEffect(() => { window.__cam = (p, t, fov = 45) => { camera.position.set(...p); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...t); }; window.__cam(ENTRY.camera, ENTRY.target, ENTRY.fov); }, [camera]);
  return null;
}

export default function WorldCanvas({ onReady }) {
  const quality = useMemo(detectQuality, []);
  const [assetsReady, setReady] = useState(false);
  const set = useStore((s) => s.set);
  useEffect(() => {
    let live = true;
    set({ quality: quality.name, loadError: null });
    makeDetail();
    document.fonts.load('40px Gloock'); document.fonts.load('700 40px "Albert Sans Variable"');
    Promise.all([loadAssets((p) => live && set({ loadProgress: p })), document.fonts.ready]).then(() => live && setReady(true)).catch((e) => { console.error(e); if (live) set({ loadError: 'The world could not be loaded.' }); });
    return () => { live = false; };
  }, [quality, set]);

  return (
    <Canvas shadows={quality.shadow ? 'soft' : false} dpr={[1, quality.dpr]} gl={{ antialias: !quality.post, powerPreference: 'high-performance', stencil: false }} camera={{ fov: ENTRY.fov, near: 0.12, far: 900, position: ENTRY.camera }}>
      {assetsReady && (
        <>
          <fog attach="fog" args={['#8a6fc0', 14, 175]} />
          <Clock />
          <Lighting shadow={quality.shadow} />
          <Sky clouds={quality.clouds} />
          <Ground />
          <Grass count={quality.grass} patch={quality.patch} />
          <Flora lod={quality.treeLod} />
          <Scenery />
          {['plaza', 'studio', 'arcade', 'lab', 'hall', 'tower'].map((id) => <Place key={id} id={id} />)}
          <Machines />
          {quality.post ? <PostFX msaa={quality.msaa} /> : <PlainTone />}
          {import.meta.env.DEV && <DevCamera />}
          <Ready onReady={onReady} />
        </>
      )}
    </Canvas>
  );
}
