import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { ORDER, turn } from './order.js';
import { assets, flatten, model } from './assets.js';
import { glowMaterial, leafMaterial, shared, solidMaterial } from './materials.js';
import { disc, grain, skyPack, tiles } from './Sky.jsx';
import { textures } from './surface.js';

/** The mountain range. Its light was computed in Blender (40_mountains.py): one long picture, u = direction, v = distance, three grey tiles: sunlight | open sky | rock layers and snow. */
export function Range() {
  const object = useMemo(() => {
    const mat = new ShaderMaterial({
      uniforms: { uRidge: textures.ridge, uClouds: textures.clouds, uSkin: textures.skin },
      vertexShader: 'varying vec3 vW; varying vec2 vU; void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; vU = uv; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
      fragmentShader: /* glsl */ `varying vec3 vW; varying vec2 vU; uniform mediump sampler2DArray uSkin; ${skyPack} ${tiles('uRidge', 'ridgeTile', 3)} ${grain}
        void main() {
          float lit = ridgeTile(0., vU), open = ridgeTile(1., vU), lay = ridgeTile(2., vU), snow = smoothstep(.50, .74, lay); lit *= lit; vec2 p = vec2(vU.x * 2070., vW.y * 1.6);
          float fine = texture(uSkin, vec3(p * .045, 9.)).g * .6 + texture(uSkin, vec3(p * .013 + .3, 9.)).g * .7;
          vec3 rock = mix(vec3(.066, .058, .135), vec3(.205, .150, .215), smoothstep(.0, .5, lay)) * (.35 + fine), alb = mix(rock, vec3(.84, .78, .90), snow * .92);
          alb = mix(alb, vec3(.030, .150, .145) * (.5 + fine * .8), smoothstep(.56, .76, open) * smoothstep(30., -4., vW.y) * (1. - snow));           // woods on the gentler slopes
          vec3 ray = vW - cameraPosition; float dist = length(ray); vec3 d = ray / dist; float s = dot(d, ${disc}), s0 = max(s, 0.);
          vec3 c = alb * (vec3(2.5, 1.34, .74) * lit + vec3(.42, .42, 1.12) * open * open * 1.3 + vec3(.30, .15, .32) * open);
          vec3 air = mix(skyColor(normalize(vec3(d.x, .10, d.z))), vec3(.235, .195, .60), .62 * (1. - s0)) + sunAir(s0) * .6;
          c = mix(c, air, 1. - exp(-pow(dist / 430., 1.5))); c = mix(c, air, smoothstep(6., -26., vW.y) * .7); c = mix(c, mix(cloudLight(.62 + .2 * fine, .8, .55, s, .6), air, 1. - exp(-pow(dist / 290., 1.7))), smoothstep(-20. + 9. * (fine - .6), -33., vW.y));                      // distance, and the mist that lies between them
          gl_FragColor = vec4(c * (1. + grain(gl_FragCoord.xy) * .018), 1.);
        }`,
    });
    const o = assets.mountains; o.traverse((m) => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = false; } }); return turn(o, ORDER.range);
  }, []);
  return <primitive name="range" object={object} />;
}

/** Where the floating islands hang: model, position, turn, size. They drift up and down very slowly. */
const ISLES = [['isletA', [-92, 6, -62], 1.35, 1.3], ['isletB', [60, 13, -98], 2.5, 1.35], ['isletC', [104, 4, -46], -0.9, 1.3], ['isletD', [-98, 9, 46], 2.35, 1.35]];
/** Bare rocks further out, so the distance has something in it on every side: angle, distance, height, size. */
const ROCKS = [[-112, 150, 30, 1.5], [-104, 172, 12, 2.2], [-60, 158, 34, 1.3], [-32, 196, 8, 2.4], [14, 168, 26, 1.7], [48, 150, 40, 1.1], [74, 182, 14, 2.3], [118, 160, 30, 1.6], [150, 190, 10, 2.5], [-166, 168, 28, 1.6], [-138, 196, 6, 2.2]];

export function Isles({ low }) {
  const refs = useRef([]), sails = useRef();
  const { keel, isles, rocks, fall, mats } = useMemo(() => {
    const fall = new ShaderMaterial({
      transparent: true, depthWrite: false, side: 2, uniforms: { uTime: shared.uTime, uClouds: textures.clouds, uDetail: shared.uDetail },
      vertexShader: 'varying vec2 vU; varying vec3 vW; void main() { vU = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vW; uniform float uTime; uniform sampler2D uDetail; ${skyPack} ${grain}
        void main() { // water: long threads that fall faster than the sheet they belong to, and turn to mist at the foot
          float t = vU.y, f = smoothstep(.20, .30, t), x = vU.x, run = t * 26. - uTime * mix(1.1, 9.5, f);
          float a = texture2D(uDetail, vec2(x * .55, run * .035)).g, b = texture2D(uDetail, vec2(x * 1.7 + .3, run * .071)).r, n = a * .6 + b * .5, edge = smoothstep(.0, .22, x) * smoothstep(1., .78, x);
          float foam = smoothstep(.42, .74, n + f * .12), body = mix(.72, .50 + .5 * foam, f) * smoothstep(0., .03, t) * mix(edge, smoothstep(.15, .5, edge * .8 + n - .35), f) * (1. - smoothstep(.55, 1., t));
          vec3 d = normalize(vW - cameraPosition), c = mix(vec3(.10, .42, .55), vec3(1.15, .98, 1.05), foam * mix(.45, 1., f)) + sunAir(max(dot(d, ${disc}), 0.)) * .5; float dist = length(vW - cameraPosition);
          gl_FragColor = vec4(mix(c, skyColor(normalize(vec3(d.x, .06, d.z))), 1. - exp(-dist / 420.)) * (1. + grain(gl_FragCoord.xy) * .015), body);
        }`,
    });
    const mats = { solid: solidMaterial({ rock: true }), leaf: leafMaterial({ sway: 0.35 }), glow: glowMaterial(), fall };
    const wear = (o) => { o.traverse((m) => { if (m.isMesh) { m.material = mats[m.material.name] ?? mats.solid; m.castShadow = false; m.receiveShadow = o.name.startsWith('keel'); m.raycast = () => {}; } }); return turn(o, ORDER.isles); }, part = (n) => wear(model('islands', n)), has = (n) => { try { return model('islands', n); } catch { return null; } };
    const isles = ISLES.map(([n]) => ['_solid', '_leaf', '_glow', '_fall', '_hub'].map((k) => n + k).filter(has).map(part)), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), list = low ? ROCKS.filter((_, i) => i % 2) : ROCKS;
    sails.current = has('isletD_hub');
    const rocks = ['_solid', '_leaf'].map((k) => { const o = part(`isletE${k}`), i = new InstancedMesh(flatten(o), o.material, list.length); list.forEach(([a, d, y, s], n) => { const r = (a * Math.PI) / 180; i.setMatrixAt(n, m.compose(new Vector3(Math.sin(r) * d, y, -Math.cos(r) * d), q.setFromAxisAngle(up, n * 2.4), new Vector3(s, s * (1 + (n % 3) * 0.12), s))); }); i.renderOrder = ORDER.isles; i.raycast = () => {}; i.computeBoundingSphere(); return i; });
    return { keel: ['keel_solid', 'keel_leaf'].map(part), isles, rocks, fall, mats };
  }, [low]);
  useEffect(() => () => { rocks.forEach((r) => { r.geometry.dispose(); r.dispose(); }); Object.values(mats).forEach((m) => m.dispose()); }, [rocks, mats]);
  useFrame(({ clock }, dt) => { const t = clock.elapsedTime; refs.current.forEach((g, i) => { if (g) { g.position.y = ISLES[i][1][1] + Math.sin(t * 0.2 + i * 2) * 0.9; g.rotation.z = Math.sin(t * 0.13 + i) * 0.006; } }); if (sails.current) sails.current.rotateZ(-Math.min(dt, 0.05) * 0.42); });
  return <group name="isles">{keel.map((o) => <primitive key={o.name} object={o} />)}{rocks.map((o, i) => <primitive key={i} object={o} />)}{isles.map((parts, i) => <group key={ISLES[i][0]} ref={(g) => { refs.current[i] = g; }} position={ISLES[i][1]} rotation-y={ISLES[i][2]} scale={ISLES[i][3]}>{parts.map((o) => <primitive key={o.name} object={o} />)}</group>)}</group>;
}
