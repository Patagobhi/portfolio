// Shafts of sunlight past trees, roofs and cloud edges. The open sky round the sun is drawn into a quarter-size picture and smeared away from the sun twice.
// Needs the depth picture to know what is sky; costs nothing while he looks away from the sun.
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Uniform, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { DISC } from './atmosphere.js';

const vertexShader = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader, fragmentShader: `varying vec2 u; uniform sampler2D a; uniform vec2 sun; ${fragmentShader}`, uniforms: { a: { value: null }, sun: { value: new Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false });
const at = new Vector3(), look = new Vector3();

export class Shafts extends Effect {
  constructor(camera) {
    super('Shafts', 'uniform sampler2D uShafts; uniform float uAmount; void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) { float s = uAmount > .001 ? texture2D(uShafts, uv).r * uAmount : 0.; o = vec4(i.rgb * (1. - s * .25) + s * vec3(1.05, .50, .20), i.a); }', { blendFunction: BlendFunction.SET, attributes: EffectAttribute.DEPTH, uniforms: new Map([['uShafts', new Uniform(null)], ['uAmount', new Uniform(0)]]) });
    this.camera = camera; this.strength = 1; const make = () => new WebGLRenderTarget(1, 1, { depthBuffer: false }); this.one = make(); this.two = make();
    this.pick = pass('uniform sampler2D depth; uniform float wide; void main(){ vec2 d = (u - sun) * vec2(wide, 1.); float open = step(.99999, texture2D(depth, u).r), l = dot(texture2D(a, u).rgb, vec3(.3, .5, .2)); gl_FragColor = vec4(open * exp(-dot(d, d) * 5.5) * clamp(l * .7, 0., 1.)); }', { depth: { value: null }, wide: { value: 1.7 } });
    this.smear = pass('uniform float reach; void main(){ float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0., w = 0., k = 1.; vec2 v = (sun - u) * reach / 20.; for (int i = 0; i < 20; i++) { vec2 p = u + v * (float(i) + n); s += texture2D(a, p).r * k * step(abs(p.x - .5), .5) * step(abs(p.y - .5), .5); w += k; k *= .955; } gl_FragColor = vec4(s / w); }', { reach: { value: 0.9 } });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.pick); this.quad.frustumCulled = false; this.stage = new Scene(); this.stage.add(this.quad); this.lens = new OrthographicCamera(-1, 1, 1, -1, 0, 1); this.uniforms.get('uShafts').value = this.two.texture;
  }
  setDepthTexture(t) { this.pick.uniforms.depth.value = t; }
  setSize(w, h) { const x = Math.max(1, Math.round(w / 4)), y = Math.max(1, Math.round(h / 4)); this.one.setSize(x, y); this.two.setSize(x, y); this.pick.uniforms.wide.value = w / h; }
  update(gl, input) {
    const c = this.camera, toward = c.getWorldDirection(look).dot(DISC), amount = this.strength * Math.min(1, Math.max(0, (toward - 0.3) / 0.4)); this.uniforms.get('uAmount').value = amount; if (amount < 0.001) return;
    at.copy(c.position).addScaledVector(DISC, 100).project(c); const sun = [at.x * 0.5 + 0.5, at.y * 0.5 + 0.5], go = (m, from, to) => { m.uniforms.a.value = from; m.uniforms.sun.value.set(...sun); this.quad.material = m; gl.setRenderTarget(to); gl.render(this.stage, this.lens); };
    go(this.pick, input.texture, this.one); this.smear.uniforms.reach.value = 0.92; go(this.smear, this.one.texture, this.two); this.smear.uniforms.reach.value = 0.16; go(this.smear, this.two.texture, this.one); this.uniforms.get('uShafts').value = this.one.texture;
  }
  dispose() { super.dispose(); this.one.dispose(); this.two.dispose(); this.pick.dispose(); this.smear.dispose(); this.quad.geometry.dispose(); }
}
