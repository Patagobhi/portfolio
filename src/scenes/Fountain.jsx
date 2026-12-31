// The living part of the fountain: three rippling surfaces, two falling curtains, and jets, spray and splashes.
// Every drop is placed by the GPU from a seed and the clock, so the whole thing costs six draw calls and no per-frame work.
import { byId } from '../data/locations.js';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, DoubleSide, LatheGeometry, ShaderMaterial, Vector2 } from 'three';
import { FOUNTAIN as F } from '../data/fountain.js';
import { shared } from './materials.js';
import { ambience } from '../systems/audio.js';
import { player } from '../systems/runtime.js';

const noise = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
const tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const surface = (r, ring, power) => new ShaderMaterial({
  transparent: true, uniforms: { uTime: shared.uTime, uR: { value: r }, uRing: { value: ring }, uP: { value: power } },
  vertexShader: `varying vec3 vW; varying vec2 vL; void main(){ vL=position.xz; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float uTime,uR,uRing,uP; varying vec3 vW; varying vec2 vL; ${noise}
    float H(vec2 p){ float d=length(p), t=uTime; // rings running out from where the water lands, broken up by drifting chop
      float k=abs(d-uRing); float w=sin(k*26.-t*9.)*exp(-k*2.6)*.5+sin(k*41.-t*13.+ns(p*3.)*5.)*exp(-k*3.4)*.3;
      return w*uP + (ns(p*5.+vec2(t*.7,-t*.4))+ns(p*9.-vec2(t*.5,t*.8))*.5-.75)*.55; }
    vec3 sky(vec3 d){ float y=max(d.y,0.); vec3 c=mix(vec3(1.,.46,.24),vec3(.62,.22,.50),smoothstep(0.,.28,y)); c=mix(c,vec3(.16,.14,.46),smoothstep(.2,.85,y)); return c+vec3(1.3,.75,.4)*pow(max(dot(d,normalize(vec3(-.55,.28,-.6))),0.),24.); }
    void main(){ vec2 e=vec2(.02,0.); float h=H(vL); vec3 n=normalize(vec3(h-H(vL+e.xy),.17,h-H(vL+e.yx))); vec3 v=normalize(cameraPosition-vW);
      float fr=.05+.95*pow(1.-max(dot(n,v),0.),4.), d=length(vL)/uR; vec3 deep=mix(vec3(.02,.30,.38),vec3(.08,.58,.62),smoothstep(.95,.35,d)+h*.18);
      vec3 c=mix(deep,sky(reflect(-v,n)),clamp(fr*1.25,0.,.85)); c+=pow(max(dot(n,normalize(v+normalize(vec3(-.55,.5,-.6)))),0.),140.)*vec3(2.4,1.7,1.1);
      float foam=smoothstep(.30,.0,abs(length(vL)-uRing))*smoothstep(.42,.75,ns(vL*11.+uTime*vec2(.9,-1.3))); foam=max(foam,smoothstep(.93,1.,d)*.6*ns(vL*14.+uTime*.4)); c=mix(c,vec3(.86,.98,1.),foam*.8);
      gl_FragColor=vec4(c,.94); ${tail} }`,
});
/** Water leaving a lip at y0 and landing at y1, thrown outwards a little. */
const curtain = (r, y0, y1, out) => new LatheGeometry(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return new Vector2(r + out * Math.sqrt(t), y0 + (y1 - y0) * t * (0.25 + 0.75 * t) - 0.0); }), 64);
const curtainMaterial = new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: shared.uTime },
  vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; varying vec2 vU; ${noise}
    void main(){ float a=vU.x*6.2832, v=1.-vU.y; v=vU.y; vec2 q=vec2(vU.x*96.,0.); float s=ns(vec2(vU.x*70.,v*2.2-uTime*2.6))*.6+ns(vec2(vU.x*150.,v*5.-uTime*4.4))*.4; float strand=smoothstep(.34,.72,ns(vec2(vU.x*34.,3.))*.55+s*.62);
      float al=strand*mix(.85,.5,v)*smoothstep(0.,.05,v+.03); vec3 c=mix(vec3(.30,.72,.80),vec3(.95,1.,1.),smoothstep(.45,.85,s)); c+=vec3(.9,.45,.2)*pow(s,4.)*.8; gl_FragColor=vec4(c,al*.8); ${tail} }`,
});
const KINDS = { crown: 90, arcs: 200, splash: 120 };
function drops() {
  const n = KINDS.crown + KINDS.arcs + KINDS.splash, a = new Float32Array(n * 4), kind = new Float32Array(n);
  for (let i = 0; i < n; i++) { a.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); kind[i] = i < KINDS.crown ? 0 : i < KINDS.crown + KINDS.arcs ? 1 : 2; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aS', new BufferAttribute(a, 4)); g.setAttribute('aK', new BufferAttribute(kind, 1)); return g;
}
const dropMaterial = new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime, uPx: { value: 1 } },
  vertexShader: `attribute vec4 aS; attribute float aK; uniform float uTime,uPx; varying float vA; varying float vW;
    void main(){ vec3 p; float s=1.; float t;
      if(aK<.5){ t=fract(uTime*.95+aS.x); float a=aS.y*6.2832, r=${(F.top.r * 0.75).toFixed(2)}*(.35+aS.z*.65); p=vec3(sin(a)*r*t,${(F.top.y + 0.72).toFixed(2)}+t*(1.55+aS.w*.4)-t*t*2.5,cos(a)*r*t); vA=1.-t*.5; }
      else if(aK<1.5){ t=fract(uTime*.8+aS.x); float j=floor(aS.y*8.), a=(j+.5)/8.*6.2832+(aS.z-.5)*.05; float r=mix(${(F.basin.r - 0.12).toFixed(2)},${(F.mid.r + 0.32).toFixed(2)},t); p=vec3(sin(a)*r,${F.basin.y.toFixed(2)}+t*(3.5+aS.w*.16)*1.0-t*t*3.5,cos(a)*r); vA=.95; s=.9; }
      else { t=fract(uTime*1.7+aS.x); float cyc=floor(uTime*1.7+aS.x), a=fract(aS.y+cyc*.37)*6.2832; bool jet=aS.z>.55; if(jet) a=(floor(fract(aS.y+cyc*.37)*8.)+.5)/8.*6.2832+(aS.w-.5)*.12; float r0=jet?${(F.mid.r + 0.32).toFixed(2)}:${(F.mid.r + 0.2).toFixed(2)}; float r=r0+(aS.w-.35)*.34*t; p=vec3(sin(a)*r,${F.basin.y.toFixed(2)}+t*(.7+aS.w*.7)-t*t*1.3,cos(a)*r); vA=1.-t; s=.7; }
      vW=aS.w; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.034+aS.w*.03)*s*uPx/-m.z,1.,26.); }`,
  fragmentShader: `varying float vA,vW; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d); if(a<.02) discard; gl_FragColor=vec4(mix(vec3(.55,.92,1.),vec3(1.25,.95,.75),step(.82,vW))*a*vA*.75,a*vA*.75); ${tail} }`,
});

export default function Fountain() {
  const gl = useThree((s) => s.gl), acc = useRef(0);
  const m = useMemo(() => ({ disc: (r) => new CircleGeometry(r, 56).rotateX(-Math.PI / 2), a: surface(F.basin.r, F.mid.r + 0.24, 1), b: surface(F.mid.r, F.top.r + 0.16, 0.55), c: surface(F.top.r, 0.12, 0.3), high: curtain(F.top.r + 0.03, F.top.y + 0.04, F.mid.y, 0.13), low: curtain(F.mid.r + 0.08, F.mid.y + 0.05, F.basin.y, 0.17), drops: drops() }), []);
  const discs = useMemo(() => [[m.disc(F.basin.r - 0.02), m.a, F.basin.y], [m.disc(F.mid.r - 0.02), m.b, F.mid.y + 0.035], [m.disc(F.top.r - 0.01), m.c, F.top.y + 0.03]], [m]);
  useFrame(({ camera, size }, dt) => {
    dropMaterial.uniforms.uPx.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    if ((acc.current += dt) > 0.15) { acc.current = 0; ambience(Math.hypot(player.x, player.z), !!player.room, Math.hypot(player.x - byId.wheel.x, player.z - byId.wheel.z), player.y - 2); }
  });
  return (
    <>
      {discs.map(([g, mat, y]) => <mesh key={y} geometry={g} material={mat} position-y={y} />)}
      <mesh geometry={m.high} material={curtainMaterial} renderOrder={2} /><mesh geometry={m.low} material={curtainMaterial} renderOrder={2} />
      <points geometry={m.drops} material={dropMaterial} frustumCulled={false} renderOrder={3} />
    </>
  );
}
