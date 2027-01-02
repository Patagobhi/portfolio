import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { LATER, reached, useRooms } from '../systems/later.js';
import { useStore } from '../systems/store.js';
import { fx } from '../systems/runtime.js';
import { post } from './PostFX.jsx';
import { textures } from './surface.js';
import { drawHidden, insideOf } from './visibility.js';
import { PICTURES } from './Workshop.jsx';

const frame = () => new Promise((r) => requestAnimationFrame(r));
/** Brings the late rooms into the running world, one at a time and in small steps, so no frame has to wait: pictures, shaders, then the models, drawn where nobody sees them. */
export default function Rooms() {
  const { gl, scene, camera } = useThree(), running = useStore((s) => s.worldReady);
  useEffect(() => {
    if (!running) return; let live = true, queue = Promise.resolve();
    const bring = async (id) => { performance.mark(`w:${id}`);
      while (live && fx.intro < 1) await frame();
      for (const make of { studio: [...PICTURES, () => textures.roomLight.value, () => textures.roomSun.value], tower: [() => textures.towerSkin.value, () => textures.towerLean.value] }[id] ?? []) { await frame(); if (live) gl.initTexture(make(useStore.getState().quality === 'low')); }
      if (!live) return; useRooms.setState({ [id]: 'in' }); await frame(); await frame(); if (!live) return;
      const looks = new Map(); insideOf(id).traverse((o) => { if (o.material) looks.set(o.material, o); });
      for (const o of looks.values()) { const was = gl.getRenderTarget(); gl.setRenderTarget(post.buffer); gl.compile(o, camera, scene); gl.setRenderTarget(was); await frame(); if (!live) return; }
      while (live && !gl.getContext().isContextLost() && !gl.info.programs.every((p) => p.isReady())) await frame();
      if (live) await drawHidden(id); if (live) useRooms.setState({ [id]: 'ready' }); performance.mark(`w:${id} in`);
    };
    for (const id of Object.keys(LATER)) if (useRooms.getState()[id] !== 'ready') reached(id, 'here').then(() => { queue = queue.then(() => live && bring(id)); });
    return () => { live = false; };
  }, [running, gl, scene, camera]);
  return null;
}
