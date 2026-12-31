export const vertex = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

// Everything is in CSS pixels, origin top-left. Output is premultiplied.
export const fragment = `
precision highp float;
uniform vec2 uRes, uMouse, uTail, uFigure;
uniform float uRadius, uTime, uScale, uReveal, uMotion;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+19.)*.15; }

// Three falloff regions: a clear core, a long penumbra, a faint outer halo.
float pool(vec2 px, vec2 c, float r, float wob){
  float d = length(px - c) * (1. + (wob - .5) * .34);
  float core = 1. - smoothstep(r*.30, r*.86, d);
  float pen  = 1. - smoothstep(r*.45, r*1.35, d);
  float halo = exp(-pow(d / (r*1.55), 2.));
  return core*.58 + pen*.30 + halo*.12;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uScale - gl_FragCoord.y) / uScale;
  float t = uTime * uMotion;
  float wob = fbm(px/uRadius*1.7 + vec2(t*.10, -t*.07));

  float r = uRadius;
  float a = pool(px, uMouse, r, wob);
  float b = pool(px, uTail, r*.72, wob) * .7;
  float light = clamp(max(a, b), 0., 1.);
  light = max(light, clamp(a + b*.35, 0., 1.) * step(.001, a));

  // The figure keeps a little light of its own so the composition always has a centre.
  float fig = exp(-pow(length((px - uFigure) / vec2(uRes.y*.34, uRes.y*.46)), 2.));

  vec2 uv = px / uRes;
  float dark = mix(.90, .80, smoothstep(.1, .75, uv.y)) - fig*.24;
  dark += (length(uv - .5) - .4) * .12;
  dark = clamp(dark, 0., .95) * (1. - light);
  dark *= 1. - smoothstep(.55, 1., uReveal);

  vec3 veil = mix(vec3(.055,.050,.155), vec3(.020,.060,.110), uv.y);
  veil += vec3(.05,.01,.07) * fbm(px/420. + t*.02);

  // Warm rim where light meets dark.
  float rim = light * (1. - light) * 4.;
  vec3 glow = vec3(1., .50, .22) * rim * .085 * (1. - uReveal);

  // Drifting motes, visible mostly in the penumbra.
  float motes = 0.;
  for (int i = 0; i < 3; i++) {
    float f = float(i), s = 90. + f*62.;
    vec2 q = px + vec2(sin(t*.23+f*2.)*24. + t*(5.+f*4.), t*(9.+f*5.));
    vec2 id = floor(q/s); vec2 c = (vec2(hash(id+f*17.), hash(id+f*31.+3.))*.7+.15)*s;
    float d = length(fract(q/s)*s - c);
    float tw = .5 + .5*sin(t*1.6 + hash(id)*40.);
    motes += (smoothstep(2.1+f*.6, 0., d) + smoothstep(9., 0., d)*.18) * tw * step(.45, hash(id+9.));
  }
  glow += vec3(1., .80, .50) * motes * (.10 + rim*.75 + light*.35) * (1. - uReveal);

  dark += (hash(px + fract(uTime)) - .5) * .012; // dither, no banding
  dark = clamp(dark, 0., 1.);
  gl_FragColor = vec4(veil*dark + glow, dark);
}`;
