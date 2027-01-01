// The sun's shadow map, drawn in two layers. Everything that stands still is drawn once into a map of its own and kept until the sun's
// frame moves with the player; each frame that map is copied and only what moves (him, the scooter, doors, platforms, the wheel) is drawn on top.
import { withAllStanding } from './visibility.js';
import { player } from '../systems/runtime.js';

const MOVES = 2, STILL = 3;
/** Layer mask for things that only throw shadows and are never drawn themselves. */
export const SHADOW_ONLY = 1 << STILL;
/** Mark a group whose meshes move: <group userData={moving}>. */
export const moving = { moves: true };
export const shadowStats = { still: 0 };

const sort = (o, moves) => { moves ||= !!o.userData.moves; if (o.isMesh && o.castShadow) { o.layers.disable(moves ? STILL : MOVES); o.layers.enable(moves ? MOVES : STILL); } for (const c of o.children) sort(c, moves); };

/** Wraps the renderer's own shadow pass. Returns a function that restores it. */
export function layeredShadows(gl) {
  const pass = gl.shadowMap, draw = pass.render, ctx = gl.getContext(); let still = null, live = null, key = '';
  const frame = (t) => gl.properties.get(t).__webglFramebuffer;
  pass.render = function (lights, scene, camera) {
    const light = lights[0], s = light?.shadow; if (!s) return draw.call(pass, lights, scene, camera);
    const p = light.target.position, k = `${p.x},${p.y},${p.z},${player.room}`;
    if (!still || k !== key) { key = k; sort(scene, false); s.map = still; s.camera.layers.mask = 1 << STILL; withAllStanding(() => draw.call(pass, lights, scene, camera)); still = s.map; shadowStats.still++; }
    s.map = live; s.camera.layers.mask = 1 << MOVES; const clear = gl.clear, w = s.mapSize.x, h = s.mapSize.y;
    gl.clear = () => { ctx.bindFramebuffer(ctx.READ_FRAMEBUFFER, frame(still)); ctx.blitFramebuffer(0, 0, w, h, 0, 0, w, h, ctx.DEPTH_BUFFER_BIT, ctx.NEAREST); ctx.bindFramebuffer(ctx.READ_FRAMEBUFFER, frame(live ?? s.map)); };
    try { draw.call(pass, lights, scene, camera); } finally { gl.clear = clear; } live = s.map;
  };
  return () => { pass.render = draw; for (const m of [still, live]) { m?.depthTexture?.dispose(); m?.dispose(); } };
}
