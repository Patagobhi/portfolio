import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, HalfFloatType, Matrix4, NeutralToneMapping, NoToneMapping, Uniform, Vector3 } from 'three';
import { Effect, EffectAttribute, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { Glow, hdr } from './glow.js';
import { Shafts } from './shafts.js';
import { fx, player } from '../systems/runtime.js';
import { scooter } from '../systems/scooter.js';
import { useStore } from '../systems/store.js';
import { calm, settings } from '../systems/settings.js';
import { ride } from '../wheel/ride.js';
import { clamp, damp } from '../world/math.js';

/**
 * Smooths stair-stepped edges where there is no multisampling. It works the way FXAA does, but inside the last pass: no picture of its own to write and read again.
 * It measures on brightness as it will look after tone mapping, leaves at once where there is no edge, and blends with the neighbour across the edge.
 */
class Smooth extends Effect {
  constructor() {
    super('Smooth', /* glsl */ `
      vec3 squash(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); }
      float bright(vec3 c) { return sqrt(dot(squash(c), vec3(.299, .587, .114))); }
      float at(vec2 p) { return bright(textureLod(inputBuffer, p, 0.).rgb); }
      void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
        o = i; vec2 t = texelSize; float m = bright(i.rgb), n = at(uv + vec2(0., t.y)), s = at(uv - vec2(0., t.y)), e = at(uv + vec2(t.x, 0.)), w = at(uv - vec2(t.x, 0.));
        float hi = max(m, max(max(n, s), max(e, w))), lo = min(m, min(min(n, s), min(e, w))), range = hi - lo; if (range < max(.035, hi * .125)) return;
        float ne = at(uv + t), sw = at(uv - t), nw = at(uv + vec2(-t.x, t.y)), se = at(uv + vec2(t.x, -t.y));
        bool flat_ = abs(nw + sw - 2. * w) + 2. * abs(n + s - 2. * m) + abs(ne + se - 2. * e) >= abs(nw + ne - 2. * n) + 2. * abs(w + e - 2. * m) + abs(sw + se - 2. * s);
        float a = flat_ ? s : w, b = flat_ ? n : e, ga = abs(a - m), gb = abs(b - m), side = ga >= gb ? -1. : 1., mid = .5 * (m + (ga >= gb ? a : b)), stop = .25 * max(ga, gb);
        vec2 across = flat_ ? vec2(0., t.y * side) : vec2(t.x * side, 0.), along = flat_ ? vec2(t.x, 0.) : vec2(0., t.y), p = uv + across * .5; // walk along the edge both ways until it ends
        float da = 0., db = 0., ea = 0., eb = 0.; bool fa = false, fb = false;
        for (int k = 0; k < 8; k++) { float q = k < 1 ? 1. : k < 5 ? 2. : 4.; if (!fa) { da += q; ea = at(p - along * da) - mid; fa = abs(ea) >= stop; } if (!fb) { db += q; eb = at(p + along * db) - mid; fb = abs(eb) >= stop; } if (fa && fb) break; }
        float f = ((da < db ? ea : eb) < 0.) != (m < mid) ? .5 - min(da, db) / (da + db) : 0.;
        float sub = clamp(abs((2. * (n + s + e + w) + ne + nw + se + sw) / 12. - m) / range, 0., 1.); sub = (3. - 2. * sub) * sub * sub; f = max(f, sub * sub * .75);
        vec3 c = mix(squash(i.rgb), squash(textureLod(inputBuffer, uv + across, 0.).rgb), f); o.rgb = c / max(1e-3, 1. - max(c.r, max(c.g, c.b)));
      }`, { attributes: EffectAttribute.CONVOLUTION });
  }
}

/** Violet shadows, a touch of saturation, a vignette, and the portal flash used by Quick Travel. */
class Grade extends Effect {
  constructor() {
    super('Grade', /* glsl */ `uniform float uPortal;
      void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
        vec3 c = i.rgb; float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, 1.14); c += vec3(.012, .012, .046) * (1. - smoothstep(0., .35, l));
        c = mix(c, c * c * (3. - 2. * c), .20);
        vec2 q = uv - .5; c *= 1. - dot(q, q) * .5;
        // Quick Travel: a warm iris closes over the frame and opens on the new place
        float edge = 1.05 - uPortal * 1.15, r = length(q * vec2(1.35, 1.)), shut = smoothstep(edge - .22, edge, r + .02), ring = smoothstep(.16, .0, abs(r - edge + .1)) * step(.001, uPortal);
        c = mix(c, vec3(.022, .024, .085), shut) + ring * vec3(1., .52, .2) * .8 * uPortal;
        o = vec4(c, 1.); // opaque: leaf edges leave holes in the alpha, and the page would show through them
      }`, { uniforms: new Map([['uPortal', new Uniform(0)]]) });
  }
}

/**
 * Motion blur and depth of field in one pass, switched off entirely whenever neither is wanted.
 * Blur follows the camera's movement since the last frame, worked out per pixel from depth. Anything as near as the character stays sharp and is never smeared.
 */
class Lens extends Effect {
  constructor() {
    super('Lens', /* glsl */ `uniform mat4 uBack; uniform float uBlur, uKeep, uDof, uFocus;
      float far(vec2 p) { return -getViewZ(readDepth(p)); }
      void mainImage(const in vec4 i, const in vec2 uv, const in float depth, out vec4 o) {
        float d = -getViewZ(depth), n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 c = i.rgb;
        if (uBlur > .001) {
          vec4 was = uBack * vec4(vec3(uv, depth) * 2. - 1., 1.); vec2 v = (uv - (was.xy / was.w * .5 + .5)) * uBlur; float l = length(v); v *= min(1., .032 / max(l, 1e-5)) * smoothstep(uKeep, uKeep + 3., d);
          if (dot(v, v) > 1e-7) { float w = 1.; for (int k = 0; k < 8; k++) { vec2 p = uv + v * ((float(k) + n) / 8. - .5); float ok = step(uKeep, far(p)); c += texture2D(inputBuffer, p).rgb * ok; w += ok; } c /= w; }
        }
        if (uDof > .001) {
          float coc = uDof * smoothstep(uFocus + 2.5, uFocus + 34., d) * .0062; vec3 s = c; float w = 1.;
          if (coc > .0004) { for (int k = 0; k < 14; k++) { float a = (float(k) + n) * 2.39996, r = sqrt((float(k) + .5) / 14.) * coc; vec2 p = uv + vec2(cos(a) / aspect, sin(a)) * r; float ok = step(uFocus + 1.5, far(p)); vec3 t = min(texture2D(inputBuffer, p).rgb, vec3(6.)); s += t * ok; w += ok; } c = s / w; }
        }
        o = vec4(c, 1.); // opaque: leaf edges leave holes in the alpha, and the page would show through them
      }`, { attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION, uniforms: new Map([['uBack', new Uniform(new Matrix4())], ['uBlur', new Uniform(0)], ['uKeep', new Uniform(6)], ['uDof', new Uniform(0)], ['uFocus', new Uniform(5)]]) });
  }
}

export const post = { buffer: null, frame: null, whole: null }; // where the scene is drawn before it is graded; one pass through all effects; settles when the last of them has arrived
/** The composer with lighter colour buffers. */
class Composer extends EffectComposer {
  createBuffer(depth, stencil, type, samples) { const t = super.createBuffer(depth, stencil, type, samples); if (this.renderer) Object.assign(t.texture, hdr(this.renderer)); return t; }
}

export default function PostFX({ msaa, ao, lens, fxaa }) {
  const { gl, scene, camera, size, viewport: { dpr } } = useThree();
  const fxs = useMemo(() => {
    gl.toneMapping = NoToneMapping;
    const c = new Composer(gl, { frameBufferType: HalfFloatType, multisampling: msaa });
    c.addPass(new RenderPass(scene, camera)); let glass = null, pass = null;
    if (lens) { glass = new Lens(); pass = new EffectPass(camera, glass); pass.enabled = false; c.addPass(pass); }
    const bloom = new Glow(gl), grade = new Grade(), shafts = new Shafts(camera);
    const final = new EffectPass(camera, ...(fxaa ? [new Smooth()] : []), shafts, bloom, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade); c.addPass(final); let plain = null; if (import.meta.env.DEV) { plain = new EffectPass(camera, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })); plain.renderToScreen = true; plain.enabled = false; c.addPass(plain); const last = c.passes[c.passes.length - 2]; last.renderToScreen = true; }
    return { c, final, plain, bloom, grade, shafts, shade: null, glass, pass, was: new Matrix4(), now: new Matrix4(), at: new Vector3(), blur: 0, dof: 0 };
  }, [gl, scene, camera, msaa, lens, fxaa]);
  useEffect(() => { // contact shading where things meet. The baked shading in the models does the broad work, so this stays small and light. Fetched only where it is used.
    if (!ao) return; let live = true; post.whole = import('n8ao').then(({ N8AOPostPass }) => {
      if (!live) return; const s = new N8AOPostPass(scene, camera, size.width, size.height); s.autoDetectTransparency = false; Object.assign(s.configuration, { aoRadius: 0.75, distanceFalloff: 0.7, intensity: 1.7, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false, aoSamples: 12, denoiseSamples: 6, denoiseRadius: 8, transparencyAware: false, color: new Color('#160c38') }); fxs.c.addPass(s, 1); fxs.shade = s;
    }).catch(() => { /* the world is complete without it */ });
    return () => { live = false; if (fxs.shade) { fxs.c.removePass(fxs.shade); fxs.shade.dispose?.(); fxs.shade = null; } };
  }, [ao, fxs, scene, camera]);
  useEffect(() => { fxs.c.setSize(size.width, size.height); }, [fxs, size, dpr]); // the resolution too: the world is drawn into these buffers, so only they make a slow computer faster
  useLayoutEffect(() => { post.buffer = fxs.c.inputBuffer; post.frame = () => { const off = fxs.c.passes.filter((p) => !p.enabled && p !== fxs.plain); off.forEach((p) => { p.enabled = true; }); try { fxs.c.render(0); } finally { off.forEach((p) => { p.enabled = false; }); } }; return () => { post.buffer = post.frame = post.whole = null; fxs.c.dispose(); }; }, [fxs]);
  const still = useRef(0);
  useFrame((_, dt) => {
    const { panel, menu } = useStore.getState(); if ((panel || menu) && still.current++ % 4) return; // behind an open window the last picture stays up, and the graphics card is left to the window
    const { c, bloom, grade, shade, glass, pass, was, now, at } = fxs, { lean, blur } = settings();
    bloom.intensity = (lean ? 0.25 : 0.75) + fx.portal; grade.uniforms.get('uPortal').value = fx.portal; if (shade) shade.enabled = !lean; fxs.shafts.strength = lean || player.room === 'studio' ? 0 : 0.8;
    if (glass) {
      camera.updateMatrixWorld(); now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const cut = at.distanceTo(camera.position) > 4, u = glass.uniforms, flying = fx.intro > 0 && fx.intro < 1, d = Math.hypot(camera.position.x - player.x, camera.position.y - player.y - 1, camera.position.z - player.z);
      const quick = flying ? 1 : Math.max(clamp((player.speed - 5) / 5) * (scooter.riding ? 1 : 0.6), player.grounded || player.seat ? 0 : clamp((Math.abs(player.vy) - 5) / 9) * 0.8); fxs.blur = damp(fxs.blur, blur && !lean && !calm() ? quick : 0, 6, dt);
      fxs.dof = damp(fxs.dof, lean ? 0 : flying ? 0.8 * (1 - fx.intro) : ride.mode === 'on' || ride.mode === 'home' || ride.mode === 'board' ? 0.55 : 0, 2, dt);
      u.get('uBack').value.copy(now).invert().premultiply(was); u.get('uBlur').value = cut ? 0 : fxs.blur * 0.55 * Math.min(2, 1 / 60 / Math.max(dt, 0.002)); u.get('uKeep').value = d + 0.9; u.get('uDof').value = fxs.dof; u.get('uFocus').value = d; pass.enabled = (fxs.blur > 0.02 && !cut) || fxs.dof > 0.02; was.copy(now); at.copy(camera.position);
    }
    if (import.meta.env.DEV) { window.__post = fxs; if (fxs.skip) { gl.setRenderTarget(null); gl.render(scene, camera); return; } }
    c.render(dt);
  }, 1);
  return null;
}
export function PlainTone() { const gl = useThree((s) => s.gl); useMemo(() => { gl.toneMapping = NeutralToneMapping; }, [gl]); return null; }
