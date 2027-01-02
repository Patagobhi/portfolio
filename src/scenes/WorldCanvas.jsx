import { useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { DoubleSide, ShaderMaterial, WebGLRenderTarget } from 'three';
import { useStore } from '../systems/store.js';
import { detectQuality, repick } from '../systems/quality.js';
import { ENTRY } from '../data/entry.js';
import { loadAssets, loadRooms } from './assets.js';
import { later, useRooms } from '../systems/later.js';
import Rooms from './Rooms.jsx';
import { look, makeDetail, shared } from './materials.js';
import { loadTextures } from './surface.js';
import Sky from './Sky.jsx';
import { Isles, Range } from './Horizon.jsx';
import Ground from './Ground.jsx';
import Grass from './Grass.jsx';
import Flora from './Flora.jsx';
import Lighting from './Lighting.jsx';
import Place, { Machines } from './Place.jsx';
import PostFX, { PlainTone, post } from './PostFX.jsx';
import ReelCinema from './ReelCinema.jsx';
import Doors from './Doors.jsx';
import Scooter from './Scooter.jsx';
import Arrival from './Arrival.jsx';
import Air from './Air.jsx';
import Fountain from './Fountain.jsx';
import Visibility, { Outdoors } from './visibility.js';
import Climb from '../climb/Climb.jsx';
import Wheel from '../wheel/Wheel.jsx';
import Player from '../player/Player.jsx';
import CameraRig from '../player/CameraRig.jsx';
import { assets } from './assets.js';
import { places } from '../world/generated/index.js';
import { indexColliders } from '../systems/collision.js';
import { world } from '../systems/runtime.js';
import { placeAt } from '../systems/travel.js';
import { scooter, park } from '../systems/scooter.js';
import { doors } from '../systems/doors.js';
import { settings } from '../systems/settings.js';

function Clock() {
  const three = useThree(); if (import.meta.env.DEV) { window.__gl = three.gl; window.__three = three; }
  useFrame((_, dt) => { shared.uTime.value += Math.min(dt, 0.1); });
  return null;
}
/** Draws everything once, seen or not, behind the loading screen: models and textures reach the graphics card here instead of the first time you look at them. */
function warm(gl, scene, camera) {
  const was = []; scene.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  const to = gl.getRenderTarget(); try { gl.setRenderTarget(post.buffer); gl.render(scene, camera); } finally { gl.setRenderTarget(to); for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } }
}
/** Hands every shader of a frame to the driver at once, full-screen effects included, without drawing anything. Resolves when all of them are ready. */
async function compile(gl, scene, camera) {
  const was = gl.getRenderTarget(), draw = gl.render; gl.debug.checkShaderErrors = import.meta.env.DEV; // asking each shader for its errors costs a round trip to the graphics card
  await post.whole; gl.setRenderTarget(post.buffer); gl.compile(scene, camera);
  if (post.frame) { gl.render = (s, c) => { if (s !== scene) gl.compile(s, c); }; try { post.frame(); } finally { gl.render = draw; } }
  gl.setRenderTarget(was); while (!gl.getContext().isContextLost() && !gl.info.programs.every((p) => p.isReady())) await new Promise((r) => setTimeout(r, 16));
}
/** Nothing is drawn until every shader is compiled (in parallel, by the driver), so the opening never freezes. */
function Ready({ onReady }) {
  const { gl, scene, camera, setFrameloop } = useThree();
  useEffect(() => { let live = true; (async () => { performance.mark('w:compile'); await compile(gl, scene, camera); performance.mark('w:compiled'); if (!live) return; warm(gl, scene, camera); performance.mark('w:warm'); setFrameloop('always'); requestAnimationFrame(() => requestAnimationFrame(onReady)); })(); return () => { live = false; }; }, [gl, scene, camera, setFrameloop, onReady]);
  return null;
}
/**
 * Watches real frame times and trades resolution for smoothness. Two reasons to give way: a low frame rate, and frames that keep missing the beat of the screen.
 * The second is what is felt as a stutter on a fast screen, where the frame rate alone still looks fine.
 */
function Governor({ max, name }) {
  const setDpr = useThree((s) => s.setDpr), q = useMemo(() => ({ list: [], dpr: Math.min(max, window.devicePixelRatio || 1), skip: 90, slow: 0, uneven: 0, good: 0, wait: 5, beat: 1, before: null, steady: false }), [max]);
  useFrame((_, dt) => {
    if (q.skip-- > 0 || dt > 0.25 || (import.meta.env.DEV && window.__hold)) return;
    q.list.push(dt); if (q.list.length < 60) return;
    const list = q.list.sort((a, b) => a - b), time = list.reduce((a, b) => a + b, 0), fps = 60 / time; q.list = [];
    q.beat = Math.max(1 / 240, Math.min(q.beat, list[12])); const late = list.filter((t) => t > q.beat * 1.5).length / 60;
    if (fps < 26 && q.dpr <= 0.61 && name !== 'low' && settings().quality === 'auto' && ++q.slow === 4) { settings().change({ fit: name === 'high' ? 'medium' : 'low' }); useStore.getState().set({ toast: { text: 'Lighter graphics will be used next time. You can change this in Settings' } }); }
    if (q.before !== null) { q.steady = late > q.before * 0.7; q.before = null; } // fewer pixels did not help, so the pixels were not the reason: keep them
    q.uneven = late > 0.1 && !q.steady ? q.uneven + time : 0;
    // Every change rebuilds the screen buffers, which costs a stutter: go up only after a long good spell, and wait longer after each drop.
    q.good = fps > 57 && late < 0.03 ? q.good + time : 0;
    const top = Math.min(max, window.devicePixelRatio || 1), soft = top * 0.85, even = q.uneven > 2.5 && q.dpr > soft + 0.02; // for an even beat the picture may lose a little sharpness, never more
    const next = fps < 48 ? Math.max(0.6, q.dpr * 0.86) : even ? Math.max(soft, q.dpr * 0.9) : q.good >= q.wait ? Math.min(top, q.dpr * 1.12) : q.dpr;
    if (Math.abs(next - q.dpr) > 0.02) { if (next < q.dpr) { q.wait = Math.min(120, q.wait * 2); if (even && fps >= 48) q.before = late; } q.good = q.uneven = 0; q.dpr = next; setDpr(next); q.skip = 30; }
  });
  return null;
}
function DevCamera() { // look-dev only: window.__cam([x,y,z],[x,y,z],fov)
  const { camera, scene, gl } = useThree();
  useEffect(() => {
    window.__depth = (w, h, far = 60) => { // nearness as a grey picture, for the parallax on the entry screen
      const m = new ShaderMaterial({ side: DoubleSide, uniforms: { f: { value: far } }, vertexShader: 'varying float z; void main(){ vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelViewMatrix*p; z=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float z; uniform float f; void main(){ gl_FragColor=vec4(vec3(clamp(10./(z+1.),0.,1.)),1.); }' });
      const rt = new WebGLRenderTarget(w, h), hidden = []; scene.traverse((o) => { if (o.visible && (o.geometry?.isInstancedBufferGeometry || o.isPoints || o.isSkinnedMesh || o.material?.transparent)) { o.visible = false; hidden.push(o); } });
      const bg = scene.background, fog = scene.fog; scene.overrideMaterial = m; gl.setRenderTarget(rt); gl.setClearColor(0, 1); gl.clear(); gl.render(scene, camera); const px = new Uint8Array(w * h * 4); gl.readRenderTargetPixels(rt, 0, 0, w, h, px); gl.setRenderTarget(null); scene.overrideMaterial = null; scene.background = bg; scene.fog = fog; hidden.forEach((o) => { o.visible = true; });
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) im.data[y * w * 4 + x] = px[(h - 1 - y) * w * 4 + x]; g.putImageData(im, 0, 0); g.filter = 'blur(2px)'; g.drawImage(c, 0, 0); return new Promise((r) => c.toBlob(r, 'image/webp', 0.85));
    };
    window.__gl = gl; window.__cam = (p, t, fov = 45) => { camera.position.set(...p); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...t); }; window.__cam(ENTRY.camera, ENTRY.target, ENTRY.fov); window.__shot = (w, h) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { const c = document.createElement('canvas'), src = document.querySelector('.stage canvas'); c.width = w; c.height = h; requestAnimationFrame(() => { c.getContext('2d').drawImage(src, 0, 0, w, h); c.toBlob(done, 'image/webp', 0.86); }); }))); }, [camera, scene, gl]);
  return null;
}

const LOOK = import.meta.env.DEV && new URLSearchParams(location.search).has('look');

export default function WorldCanvas({ onReady }) {
  const quality = useMemo(() => { repick(); return detectQuality(); }, []);
  const [assetsReady, setReady] = useState(false);
  const set = useStore((s) => s.set);
  useEffect(() => {
    let live = true;
    if (import.meta.env.DEV) import('../systems/debug.js');
    set({ quality: quality.name, loadError: null, worldReady: false });
    makeDetail(); look.pbr = quality.pbr;
    document.fonts.load('700 40px "Outfit Variable"'); document.fonts.load('700 40px "Archivo Variable"');
    const world_ = loadAssets((p) => live && set({ loadProgress: p })), rooms = loadRooms(quality.name === 'low').catch(() => {});
    Promise.all([world_, loadTextures(quality.name === 'low'), document.fonts.ready]).then(() => later.cached && rooms).then(() => {
      if (!live) return; performance.mark('w:assets');
      useRooms.setState((r) => Object.fromEntries(Object.entries(r).map(([id, s]) => [id, s === 'here' || s === 'in' ? 'ready' : s]))); // a room that is here already is prepared with the rest
      world.ground = assets.ground; world.colliders = [...assets.ground.colliders, ...Object.values(places).flatMap((p) => p.colliders), ...doors.flatMap((d) => d.leaves.map((l) => l.col))]; indexColliders(world.colliders);
      const { skip, phase } = useStore.getState(); if (phase === 'entering') placeAt(skip ? 'arcade' : 'plaza'); if (phase === 'entering' && !skip) { scooter.follow = false; park(2.5, 7.4, 0.7); } setReady(true);
    }).catch((e) => { console.error(e); if (live) set({ loadError: 'The world could not be loaded.' }); });
    return () => { live = false; };
  }, [quality, set]);

  return (
    <Canvas frameloop="never" shadows={quality.shadow ? 'percentage' : false} dpr={Math.min(quality.dpr, window.devicePixelRatio || 1)} gl={{ antialias: !quality.post, powerPreference: 'high-performance', stencil: false }} camera={{ fov: ENTRY.fov, near: 0.12, far: 900, position: ENTRY.camera }}>
      {assetsReady && (
        <>
          <fog attach="fog" args={['#8a6fc0', 14, 175]} />
          <Clock />
          <Lighting shadow={quality.shadow} />
          <Sky clouds={quality.clouds} pbr={quality.pbr} /><Range />
          <Ground />
          <Outdoors>
            <Grass count={quality.grass} patch={quality.patch} />
            <Flora lod={quality.treeLod} view={quality.view} a2c={quality.msaa > 0} shadow={quality.shadow} />
            <Isles low={quality.name === 'low'} />
            <Fountain />
            <Air amount={quality.particles} />
            <ReelCinema />
            <Climb />
            <Wheel />
          </Outdoors>
          {['plaza', 'studio', 'arcade', 'lab', 'hall', 'tower', 'wheel'].map((id) => <Place key={id} id={id} small={quality.name === 'low'} />)}
          <Machines />
          <Doors />
          <Scooter />
          <Arrival />
          <Player />
          {!LOOK && <CameraRig />}
          <Visibility />
          <Governor max={quality.dpr} name={quality.name} />
          {quality.post ? <PostFX msaa={quality.msaa} ao={quality.ao} lens={quality.lens} fxaa={quality.fxaa} /> : <PlainTone />}
          {LOOK && <DevCamera />}
          <Rooms />
          <Ready onReady={onReady} />
        </>
      )}
    </Canvas>
  );
}
