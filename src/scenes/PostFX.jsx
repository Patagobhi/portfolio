import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { HalfFloatType, NeutralToneMapping, NoToneMapping, Uniform } from 'three';
import { BloomEffect, Effect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { fx } from '../systems/runtime.js';

/** Violet shadows, a touch of saturation, a vignette, and the portal flash used by Quick Travel. */
class Grade extends Effect {
  constructor() {
    super('Grade', /* glsl */ `uniform float uPortal;
      void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
        vec3 c = i.rgb; float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, 1.16); c += vec3(.020, .006, .046) * (1. - smoothstep(0., .35, l));
        c = mix(c, c * c * (3. - 2. * c), .22);
        vec2 q = uv - .5; c *= 1. - dot(q, q) * .55;
        o = vec4(c, i.a);
      }`, { uniforms: new Map([['uPortal', new Uniform(0)]]) });
  }
}

export default function PostFX({ msaa }) {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    gl.toneMapping = NoToneMapping;
    const c = new EffectComposer(gl, { frameBufferType: HalfFloatType, multisampling: msaa });
    c.addPass(new RenderPass(scene, camera));
    const bloom = new BloomEffect({ mipmapBlur: true, intensity: 0.75, luminanceThreshold: 0.95, luminanceSmoothing: 0.35, radius: 0.72 });
    c.addPass(new EffectPass(camera, bloom, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), new Grade()));
    c.bloom = bloom;
    return c;
  }, [gl, scene, camera, msaa]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame((_, dt) => { composer.bloom.intensity = 0.75 + fx.portal * 2.5; composer.render(dt); }, 1);
  return null;
}
export function PlainTone() { const gl = useThree((s) => s.gl); useMemo(() => { gl.toneMapping = NeutralToneMapping; }, [gl]); return null; }
