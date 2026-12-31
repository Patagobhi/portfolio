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
        // Quick Travel: a warm iris closes over the frame and opens on the new place
        float edge = 1.05 - uPortal * 1.15, r = length(q * vec2(1.35, 1.)), shut = smoothstep(edge - .22, edge, r + .02), ring = smoothstep(.16, .0, abs(r - edge + .1)) * step(.001, uPortal);
        c = mix(c, vec3(.022, .024, .085), shut) + ring * vec3(1., .52, .2) * .8 * uPortal;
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
    const grade = new Grade();
    c.addPass(new EffectPass(camera, bloom, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade));
    c.bloom = bloom; c.grade = grade;
    return c;
  }, [gl, scene, camera, msaa]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame((_, dt) => { composer.bloom.intensity = 0.75 + fx.portal; composer.grade.uniforms.get('uPortal').value = fx.portal; composer.render(dt); }, 1);
  return null;
}
export function PlainTone() { const gl = useThree((s) => s.gl); useMemo(() => { gl.toneMapping = NeutralToneMapping; }, [gl]); return null; }
