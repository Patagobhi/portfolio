import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, ShaderMaterial } from 'three';
import { ENTRY } from '../data/entry.js';
import { fx, world } from '../systems/runtime.js';

/** The light he falls out of, and the ring that runs across the plaza when he lands. Gone two seconds later. */
export default function Arrival() {
  const g = useRef(), m = useMemo(() => {
    const make = (f) => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float t; varying vec2 u; void main(){ ${f} gl_FragColor=vec4(c*a,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    return { beam: make('vec3 c=vec3(1.5,1.2,1.9); float a=pow(max(u.y,0.),1.4)*.55*(1.-t)*(.75+.25*sin(u.x*50.));'), ring: make('float d=length(u-.5)*2.; vec3 c=mix(vec3(2.4,1.3,.6),vec3(.7,1.6,2.),t); float a=smoothstep(.16,.0,abs(d-t))*(1.-t)*1.2;') };
  }, []);
  useFrame(() => {
    const on = fx.intro < 1 && fx.intro > 0; g.current.visible = on; if (!on) return;
    m.beam.uniforms.t.value = Math.min(1, fx.intro * 2.1); m.ring.uniforms.t.value = fx.landed < 0 ? 1 : Math.min(1, (world.time - fx.landed) / 0.9);
  });
  const [x, , z] = ENTRY.drop;
  return <group ref={g} position={[x, 0.1, z]} visible={false}><mesh material={m.beam} position-y={6}><cylinderGeometry args={[1.5, 0.75, 12, 32, 1, true]} /></mesh><mesh material={m.ring} rotation-x={-Math.PI / 2}><planeGeometry args={[11, 11]} /></mesh></group>;
}
