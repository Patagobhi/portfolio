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
import ReelCinema from './ReelCinema.jsx';
import Doors from './Doors.jsx';
import Scooter from './Scooter.jsx';
import Arrival from './Arrival.jsx';
import Fountain from './Fountain.jsx';
import Lab from '../lab/Lab.jsx';
import Player from '../player/Player.jsx';
import CameraRig from '../player/CameraRig.jsx';
import { assets } from './assets.js';
import { places } from '../world/generated/index.js';
import { indexColliders } from '../systems/collision.js';
import { world } from '../systems/runtime.js';
import { placeAt } from '../systems/travel.js';
import { scooter, park } from '../systems/scooter.js';
import { doors } from '../systems/doors.js';

function Clock() {
  useFrame((_, dt) => { shared.uTime.value += Math.min(dt, 0.1); });
  return null;
}
function Ready({ onReady }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => { let live = true; (async () => { await gl.compileAsync(scene, camera); if (live) requestAnimationFrame(() => requestAnimationFrame(onReady)); })(); return () => { live = false; }; }, [gl, scene, camera, onReady]);
  return null;
}
/** Watches real frame times and trades resolution for smoothness when a machine struggles. */
function Governor({ max }) {
  const setDpr = useThree((s) => s.setDpr), q = useMemo(() => ({ t: 0, n: 0, dpr: Math.min(max, window.devicePixelRatio || 1), skip: 90 }), [max]);
  useFrame((_, dt) => {
    if (q.skip-- > 0 || dt > 0.25) return;
    q.t += dt; if (++q.n < 60) return;
    const fps = q.n / q.t; q.t = q.n = 0;
    const next = fps < 42 ? Math.max(0.6, q.dpr * 0.86) : fps > 57 ? Math.min(max, window.devicePixelRatio || 1, q.dpr * 1.06) : q.dpr;
    if (Math.abs(next - q.dpr) > 0.02) { q.dpr = next; setDpr(next); q.skip = 30; }
  });
  return null;
}
function DevCamera() { // look-dev only: window.__cam([x,y,z],[x,y,z],fov)
  const camera = useThree((s) => s.camera);
  useEffect(() => { window.__cam = (p, t, fov = 45) => { camera.position.set(...p); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...t); }; window.__cam(ENTRY.camera, ENTRY.target, ENTRY.fov); window.__shot = (w, h) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { const c = document.createElement('canvas'), src = document.querySelector('.stage canvas'); c.width = w; c.height = h; requestAnimationFrame(() => { c.getContext('2d').drawImage(src, 0, 0, w, h); c.toBlob(done, 'image/webp', 0.86); }); }))); }, [camera]);
  return null;
}

const LOOK = import.meta.env.DEV && new URLSearchParams(location.search).has('look');

export default function WorldCanvas({ onReady }) {
  const quality = useMemo(detectQuality, []);
  const [assetsReady, setReady] = useState(false);
  const set = useStore((s) => s.set);
  useEffect(() => {
    let live = true;
    if (import.meta.env.DEV) import('../systems/debug.js');
    set({ quality: quality.name, loadError: null });
    makeDetail();
    document.fonts.load('700 40px "Bodoni Moda Variable"'); document.fonts.load('700 40px "Plus Jakarta Sans Variable"');
    Promise.all([loadAssets((p) => live && set({ loadProgress: p })), document.fonts.ready]).then(() => {
      if (!live) return;
      world.ground = assets.ground; world.colliders = [...assets.ground.colliders, ...Object.values(places).flatMap((p) => p.colliders), ...doors.flatMap((d) => d.leaves.map((l) => l.col))]; indexColliders(world.colliders);
      placeAt('plaza'); scooter.follow = false; park(2.5, 7.4, 0.7); setReady(true);
    }).catch((e) => { console.error(e); if (live) set({ loadError: 'The world could not be loaded.' }); });
    return () => { live = false; };
  }, [quality, set]);

  return (
    <Canvas shadows={quality.shadow ? 'soft' : false} dpr={Math.min(quality.dpr, window.devicePixelRatio || 1)} gl={{ antialias: !quality.post, powerPreference: 'high-performance', stencil: false }} camera={{ fov: ENTRY.fov, near: 0.12, far: 900, position: ENTRY.camera }}>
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
          <Doors />
          <Fountain />
          <Scooter />
          <Arrival />
          <ReelCinema />
          <Lab />
          <Player />
          {!LOOK && <CameraRig />}
          <Governor max={quality.dpr} />
          {quality.post ? <PostFX msaa={quality.msaa} /> : <PlainTone />}
          {LOOK && <DevCamera />}
          <Ready onReady={onReady} />
        </>
      )}
    </Canvas>
  );
}
