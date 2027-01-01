// What does not need drawing. Three.js already skips objects outside the view; this adds the two things it cannot know:
//  1. rooms: an interior is drawn only from inside or through an open door, and from inside a closed room the island is not drawn at all;
//  2. occlusion: the graphics card is asked whether any pixel of a distant building's box passed the depth test (WebGL occlusion queries).
import { createElement, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Box3, BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { doors } from '../systems/doors.js';
import { player } from '../systems/runtime.js';

const items = new Map(); let outdoors = null;
export const cull = { hidden: [], indoors: false, queries: 0, off: false }; // read by the development tools
/** Register a place. `outer` may be hidden when something stands in front of it, `inside` when nobody can see in. */
export function watch(id, outer, inside, room = id) { items.set(id, { id, outer, inside, door: doors.find((d) => d.id === room), room }); return () => items.delete(id); }
export function Outdoors({ children }) { const ref = useRef(); useEffect(() => { outdoors = ref.current; return () => { outdoors = null; }; }, []); return createElement('group', { ref }, children); }

/** Runs `fn` with every building standing, seen or not: a hidden one still keeps the sun out. */
export function withAllStanding(fn) {
  const back = []; for (const o of [outdoors, ...[...items.values()].map((i) => i.outer)]) if (o && !o.visible) { o.visible = true; back.push(o); }
  try { fn(); } finally { for (const o of back) o.visible = false; }
}

export const GLASS = { arcade: 34, studio: 26 }; // buildings with open windows: seen into from this many metres, and seen out of
const SHADOW = 42; // a building nearer than this may be out of sight and still throw a shadow you can see
class Probe {
  constructor(it, gl, mat) {
    this.it = it; this.gl = gl; this.query = gl.createQuery(); this.state = 'idle'; this.misses = 0; this.hidden = false; it.outer.updateWorldMatrix(true, true);
    this.box = new Box3().setFromObject(it.outer).expandByScalar(0.8); const s = this.box.getSize(new Vector3()); this.mesh = new Mesh(new BoxGeometry(s.x, s.y, s.z), mat); this.box.getCenter(this.mesh.position); this.mesh.renderOrder = 900;
    this.mesh.onBeforeRender = () => { if (this.state !== 'ask') return; gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, this.query); this.state = 'asking'; };
    this.mesh.onAfterRender = () => { if (this.state !== 'asking') return; gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); this.state = 'wait'; };
  }
  step(cam, me) {
    const gl = this.gl; if (this.state === 'wait' && gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) { const seen = gl.getQueryParameter(this.query, gl.QUERY_RESULT); this.misses = seen ? 0 : this.misses + 1; this.hidden = this.misses > 2; this.state = 'idle'; } // three misses in a row before hiding, one hit to show
    const able = this.box.distanceToPoint(me) > SHADOW && this.box.distanceToPoint(cam) > 3; this.mesh.visible = able; if (!able) { this.hidden = false; this.misses = 0; } else if (this.state !== 'wait') this.state = 'ask';
    return this.hidden;
  }
  dispose() { this.gl.deleteQuery(this.query); this.mesh.geometry.dispose(); }
}

export default function Visibility() {
  const { gl, scene, camera } = useThree(), probes = useRef([]), me = useMemo(() => new Vector3(), []);
  useEffect(() => {
    const ctx = gl.getContext(); if (!ctx.beginQuery) return; const mat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, fog: false });
    probes.current = [...items.values()].filter((i) => i.outer).map((i) => new Probe(i, ctx, mat)); probes.current.forEach((p) => scene.add(p.mesh)); cull.queries = probes.current.length;
    return () => { probes.current.forEach((p) => { scene.remove(p.mesh); p.dispose(); }); probes.current = []; mat.dispose(); };
  }, [gl, scene]);
  useFrame(() => {
    me.set(player.x, player.y, player.z); const here = player.room && items.get(player.room), shut = !cull.off && !!here && !GLASS[player.room] && Math.abs(here.door?.angle ?? 1) < 0.01; cull.indoors = shut; cull.hidden.length = 0; if (outdoors) outdoors.visible = !shut;
    for (const i of items.values()) { const d = i.door; if (i.inside) i.inside.visible = cull.off || player.room === i.room || !!d && (Math.abs(d.angle) > 0.01 || cam(d) < -0.2 || Math.hypot(camera.position.x - d.x, camera.position.z - d.z) < (GLASS[d.id] ?? 0)); if (i.outer) i.outer.visible = !shut || i.room === player.room; if (i.outer && !i.outer.visible) cull.hidden.push(i.id); }
    for (const p of probes.current) { const h = p.step(camera.position, me); if (shut) p.mesh.visible = false; else if (h && !cull.off) { p.it.outer.visible = false; cull.hidden.push(p.it.id); } }
  }, -0.5);
  /** How far the camera stands in front of a door; negative once it is behind the doorway, close enough to be indoors. */
  const cam = (d) => { const dx = camera.position.x - d.x, dz = camera.position.z - d.z; return Math.hypot(dx, dz) > 14 ? 1 : dx * d.s + dz * d.c; };
  return null;
}
