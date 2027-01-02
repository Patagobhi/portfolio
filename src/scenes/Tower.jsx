// Inside the contact tower. Everything that repeats (wall bays, pillars, floor, portholes, lanterns, pigeonholes, letters, stars, stairs) is one model drawn many times.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CylinderGeometry, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { assets } from './assets.js';
import { depthFirst } from './first.js';
import { shared } from './materials.js';
import { tintOf, towerMaterial } from './towerMaterial.js';
import { byId } from '../data/locations.js';
import { LATER } from '../systems/later.js';
import { player } from '../systems/runtime.js';
import { calm } from '../systems/settings.js';
import { damp, dampAngle } from '../world/math.js';
import { places } from '../world/generated/index.js';

const ROOM = places.tower.anchors.room.p, centre = [ROOM[0] - byId.tower.x, ROOM[1] - byId.tower.y, ROOM[2] - byId.tower.z]; // the tower stands square to the world
const LETTERS = 34, TOP = 10.6, q = new Quaternion(), e = new Euler(), P = new Vector3(), S = new Vector3(), M = new Matrix4();
/** [x, y, z, turn x, turn y, turn z, size] or a size for each axis. */
const placed = (a) => new Matrix4().compose(new Vector3(a[0], a[1], a[2]), new Quaternion().setFromEuler(new Euler(a[3], a[4], a[5], 'YXZ')), new Vector3(a[6], a[7] ?? a[6], a[8] ?? a[6]));

/** The light that goes up to the lamp: soft at its edges, with a little dust in it. */
const beam = () => {
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: shared.uTime, uLamp: shared.uLamp },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -v.xyz; vY = uv.y; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; varying float vY; uniform float uTime; uniform float uLamp; void main() { float f = pow(abs(dot(normalize(vN), normalize(vV))), 3.); float d = .85 + .15 * sin(vY * 46. - uTime * 1.7) * sin(vY * 17. + uTime * .6); gl_FragColor = vec4(mix(vec3(.30, .95, 1.), vec3(1., .80, .48), vY) * f * d * .42 * smoothstep(0., .06, vY) * uLamp, 1.); }' });
  const mesh = new Mesh(new CylinderGeometry(0.62, 0.26, TOP - 1.9, 28, 1, true), m); mesh.position.y = (TOP + 1.9) / 2; mesh.renderOrder = 4; return mesh;
};

function build() {
  const scene = assets[LATER.tower], root = new Group(), apps = [], orbits = []; let letters = null; scene.updateMatrixWorld(true);
  for (const node of scene.children) {
    const { at, tint, moves } = node.userData, parts = []; node.traverse((o) => { if (o.isMesh) parts.push(o); });
    const dress = (mesh, glow) => { mesh.receiveShadow = !glow; mesh.castShadow = false; return mesh; }; // the walls of the building throw the shadow of all this
    if (!at) for (const o of parts) { const glow = o.material.name === 'glow', m = dress(new Mesh(o.geometry, towerMaterial('single', glow)), glow); m.applyMatrix4(o.matrixWorld); root.add(m); }
    else if (moves) for (const a of at) {
      const g = new Group(); g.position.set(a[0], a[1], a[2]); g.rotation.set(a[3], a[4], a[5], 'YXZ'); g.scale.setScalar(a[6]); root.add(g);
      for (const o of parts) { const glow = o.material.name === 'glow', m = dress(new Mesh(o.geometry, towerMaterial('single', glow)), glow); m.applyMatrix4(o.matrixWorld); g.add(m); }
      if (node.name.startsWith('in_app_')) { const p = places.tower.anchors[node.name.slice(7)], w = [a[0] - centre[0] + ROOM[0], a[2] - centre[2] + ROOM[2]]; apps.push({ g, y: a[1], ry: a[4], near: 0, turn: 0, from: p.p, reach: p.r, at: w }); } else orbits.push({ g, ry: a[4], rz: a[5] });
    } else for (const o of parts) {
      const glow = o.material.name === 'glow', m = dress(new InstancedMesh(o.geometry, towerMaterial(tint ? 'tinted' : 'many', glow), at.length), glow); at.forEach((a, i) => { m.setMatrixAt(i, placed(a).multiply(o.matrixWorld)); if (tint) m.setColorAt(i, tintOf(tint[i])); }); m.computeBoundingSphere(); m.name = node.name; root.add(m);
      if (node.name === 'in_letter') { // the same letter once more, for the ones on their way up
        const lit = o.geometry.clone(), l = lit.attributes._light, c = lit.attributes.color; for (let j = 0; j < l.count; j++) { l.setXYZ(j, 0.62, 0.56, 0.5); c.setW(j, 1); } letters = dress(new InstancedMesh(lit, m.material, LETTERS), false); letters.instanceMatrix.setUsage(DynamicDrawUsage); letters.frustumCulled = false; for (let i = 0; i < LETTERS; i++) letters.setColorAt(i, tintOf(['#fff3dc', '#ffe3bd', '#cfe7ea', '#f6d6c9'][i % 4])); letters.userData.own = o.matrixWorld.clone(); root.add(letters);
      }
    }
  }
  return { root: depthFirst('tower', root), apps, orbits, letters };
}

export default function Tower() {
  const ref = useRef(), { root, apps, orbits, letters } = useMemo(build, []), shaft = useMemo(beam, []), still = useRef(false);
  useFrame(({ clock }, dt) => {
    if (!ref.current.parent.visible) return; const quiet = calm(), t = quiet ? 0 : clock.elapsedTime, k = Math.min(dt, 0.1);
    apps.forEach((a, i) => { // an icon hovers over its pedestal; the one he stands in front of rises a little and turns to him
      const close = player.room === 'tower' && Math.hypot(player.x - a.from[0], player.z - a.from[2]) < a.reach, want = close ? Math.atan2(player.x - a.at[0], player.z - a.at[1]) - a.ry : 0, lim = Math.atan2(Math.sin(want), Math.cos(want));
      a.near = damp(a.near, close ? 1 : 0, 6, k); a.turn = dampAngle(a.turn, Math.max(-0.7, Math.min(0.7, lim)), 5, k); a.g.position.y = a.y + a.near * 0.05 + Math.sin(t * 1.15 + i * 1.7) * 0.022; a.g.rotation.y = a.ry + a.turn + Math.sin(t * 0.55 + i * 2.1) * 0.15 * (1 - a.near); a.g.scale.setScalar(1 + a.near * 0.05);
    });
    orbits.forEach((o, i) => { o.g.rotation.set(0, o.ry + t * (i ? -0.16 : 0.22), o.rz, 'YXZ'); });
    if (letters && !(quiet && still.current)) { still.current = quiet;
      for (let i = 0; i < LETTERS; i++) { const f = (i / LETTERS + t * 0.022 + (i % 5) * 0.013) % 1, y = centre[1] + 2.5 + f * (TOP - 2.9), turn = i * 2.4 + f * 9 + t * 0.06, r = 0.34 + 0.95 * Math.sin(Math.min(1, f * 1.6) * 1.5708) * (1 - 0.35 * f) + (i % 3) * 0.07, s = Math.min(1, f * 9, (1 - f) * 7); P.set(centre[0] + Math.sin(turn) * r, y, centre[2] + Math.cos(turn) * r); e.set(0.5 * Math.sin(t * 0.9 + i), turn + 1.2 + Math.sin(t * 0.7 + i * 1.3) * 0.5, 0.45 * Math.sin(t * 0.8 + i * 2), 'YXZ'); letters.setMatrixAt(i, M.compose(P, q.setFromEuler(e), S.setScalar(Math.max(0.001, s * 0.9))).multiply(letters.userData.own)); }
      letters.instanceMatrix.needsUpdate = true;
    }
  });
  return <group ref={ref}><primitive object={root} /><group position={centre}><primitive object={shaft} /></group></group>;
}
