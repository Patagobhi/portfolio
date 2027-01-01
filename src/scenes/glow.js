// Bloom that costs little: the bright parts are picked out straight into a quarter-size picture, then blurred down and back up a short chain.
// Eleven-bit floats hold the same highlights as half floats in half the memory, which is what small graphics chips run out of first.
import { BlendFunction, Effect } from 'postprocessing';
import { HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RGBFormat, RGBAFormat, Scene, ShaderMaterial, Uniform, UnsignedInt101111Type, Vector2, WebGLRenderTarget } from 'three';

/** Colour buffers for the picture before it is graded: small where the hardware allows it. */
export const hdr = (gl) => (gl.getContext().getExtension('EXT_color_buffer_float') ? { type: UnsignedInt101111Type, format: RGBFormat } : { type: HalfFloatType, format: RGBAFormat });

const vertexShader = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', LEVELS = 6;
const pass = (body, uniforms) => new ShaderMaterial({ vertexShader, fragmentShader: `varying vec2 u; uniform sampler2D a, b; uniform vec2 px; ${body}`, uniforms: { a: { value: null }, b: { value: null }, px: { value: new Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false });

export class Glow extends Effect {
  constructor(gl, { threshold = 0.95, soft = 0.35, spread = 0.72, intensity = 0.75 } = {}) {
    super('Glow', 'uniform sampler2D uGlow; uniform float uAmount; void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) { vec3 g = texture2D(uGlow, uv).rgb * uAmount; o = vec4(i.rgb + g / (1. + i.rgb + g * .5), i.a); }', { blendFunction: BlendFunction.SET, uniforms: new Map([['uGlow', new Uniform(null)], ['uAmount', new Uniform(intensity)]]) });
    const make = () => new WebGLRenderTarget(1, 1, { ...hdr(gl), minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.down = Array.from({ length: LEVELS }, make); this.up = Array.from({ length: LEVELS - 1 }, make);
    this.pick = pass(`void main(){ vec3 s = vec3(0.); float w = 0.; for (int k = 0; k < 4; k++) { vec3 c = min(texture2D(a, u + px * (vec2(k & 1, k >> 1) * 2. - 1.)).rgb, vec3(24.)); float l = dot(c, vec3(.2126, .7152, .0722)), q = 1. / (1. + l * .25); s += c * smoothstep(${threshold.toFixed(3)}, ${(threshold + soft).toFixed(3)}, l) * q; w += q; } gl_FragColor = vec4(s / w, 1.); }`);
    this.shrink = pass('void main(){ vec3 s = texture2D(a, u).rgb * 4.; s += texture2D(a, u + px).rgb + texture2D(a, u - px).rgb + texture2D(a, u + vec2(px.x, -px.y)).rgb + texture2D(a, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(s / 8., 1.); }');
    this.grow = pass(`void main(){ vec3 s = texture2D(a, u + vec2(px.x, 0.)).rgb + texture2D(a, u - vec2(px.x, 0.)).rgb + texture2D(a, u + vec2(0., px.y)).rgb + texture2D(a, u - vec2(0., px.y)).rgb; s = s * 2. + texture2D(a, u + px).rgb + texture2D(a, u - px).rgb + texture2D(a, u + vec2(px.x, -px.y)).rgb + texture2D(a, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(mix(texture2D(b, u).rgb, s / 12., ${spread.toFixed(3)}), 1.); }`);
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.pick); this.quad.frustumCulled = false; this.stage = new Scene(); this.stage.add(this.quad); this.lens = new OrthographicCamera(-1, 1, 1, -1, 0, 1); this.uniforms.get('uGlow').value = this.up[0].texture;
  }
  set intensity(v) { this.uniforms.get('uAmount').value = v; }
  setSize(w, h) { for (let i = 0, k = 4; i < LEVELS; i++, k *= 2) { const x = Math.max(1, Math.round(w / k)), y = Math.max(1, Math.round(h / k)); this.down[i].setSize(x, y); this.up[i]?.setSize(x, y); } }
  update(gl, input) {
    const go = (m, a, b, to) => { m.uniforms.a.value = a.texture; m.uniforms.b.value = b?.texture ?? null; m.uniforms.px.value.set(1 / a.width, 1 / a.height); this.quad.material = m; gl.setRenderTarget(to); gl.render(this.stage, this.lens); };
    go(this.pick, input, null, this.down[0]); for (let i = 1; i < LEVELS; i++) go(this.shrink, this.down[i - 1], null, this.down[i]);
    for (let i = LEVELS - 2, from = this.down[LEVELS - 1]; i >= 0; from = this.up[i--]) go(this.grow, from, this.down[i], this.up[i]);
  }
  dispose() { super.dispose(); for (const t of [...this.down, ...this.up]) t.dispose(); for (const m of [this.pick, this.shrink, this.grow]) m.dispose(); this.quad.geometry.dispose(); }
}
