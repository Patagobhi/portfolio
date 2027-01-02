import { useMemo } from 'react';
import { Color, MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { pal } from '../world/palette.js';
import { groundGLSL } from './groundGLSL.js';
import { look, shared } from './materials.js';
import { assets } from './assets.js';
import { textures } from './surface.js';
import { ORDER } from './order.js';

const v = (hex) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

/** Turf, trodden path and cliff, each a painted material with its own colour, slopes and roughness (34_world_surfaces.py). A pixel only reads the ones it shows. */
export default function Ground() {
  const material = useMemo(() => {
    const pbr = look.pbr, m = pbr ? new MeshStandardMaterial({ roughness: 1, metalness: 0 }) : new MeshLambertMaterial();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uSurf: { value: assets.ground.surfaceTex }, uLampMap: { value: assets.ground.lightTex }, uDetail: shared.uDetail, uLamp: shared.uLamp, uSkin: textures.skin, uLean: textures.lean });
      s.vertexShader = 'varying vec3 vP; varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vN2 = normal;');
      s.fragmentShader = `varying vec3 vP; varying vec3 vN2; uniform sampler2D uDetail; uniform float uLamp; uniform mediump sampler2DArray uSkin; uniform mediump sampler2DArray uLean;\n${groundGLSL}\n` + s.fragmentShader
        .replace('#include <color_fragment>', `
          vec4 sf = texture2D(uSurf, mapUV(vP.xz)); vec3 n1 = texture2D(uDetail, vP.xz * .045).rgb, n2 = texture2D(uDetail, vP.xz * .23).rgb, px = dFdx(vP), py = dFdy(vP), flank = normalize(vN2);
          vec2 uv = vP.xz * .5; vec4 t0 = texture(uSkin, vec3(uv, 7.)); ${pbr ? 'vec2 l0 = texture(uLean, vec3(uv, 7.)).rg - .5;' : ''} vec3 f0 = t0.rgb * t0.rgb * 4.; float rough = t0.a;
          vec3 c = turf(vP.xz, sf.a, n1.g * .6 + n2.b * .4) * (.62 + .5 * n2.g) * mix(vec3(1.), f0, .75), tilt = ${pbr ? 'vec3(l0.x, 0., l0.y) * .9' : 'vec3(0.)'};
          float pm = smoothstep(.34, .62, sf.r + (n2.g - .5) * .5 + (f0.g - 1.) * .10), cliff = smoothstep(.72, .58, flank.y + (n2.g - .5) * .12);
          vec3 loam = mix(${v(pal.soil)}, ${v(pal.wood)}, .42 + .3 * n1.g);
          if (pm > .004) { // trodden earth and pebbles: one picture at two scales, turned against each other, so its repeat cannot be seen
            mat2 rot = mat2(.82, .57, -.57, .82) * .41; vec2 u2 = rot * uv, gx = px.xz * .5, gy = py.xz * .5; vec4 t1 = textureGrad(uSkin, vec3(uv, 10.), gx, gy), t2 = textureGrad(uSkin, vec3(u2, 10.), rot * gx, rot * gy);
            vec3 f1 = t1.rgb * t1.rgb * 4., f2 = t2.rgb * t2.rgb * 4., dust = mix(${v(pal.path)}, ${v(pal.pathLight)}, .55); float dry = smoothstep(.30, .72, n2.g * .5 + f2.g * .22 + n1.b * .25);
            vec3 stone = mix(loam * .62, dust * .74, dry * .75) * f1 * mix(vec3(1.), f2, .55); ${pbr ? 'vec2 l1 = textureGrad(uLean, vec3(uv, 10.), gx, gy).rg - .5; tilt = mix(tilt, vec3(l1.x, 0., l1.y) * 1.9, pm); rough = mix(rough, t1.a, pm);' : ''}
            c = mix(c, stone, pm); c = mix(c, loam * .30, smoothstep(.0, .5, pm) * smoothstep(1., .5, pm) * .6); // damp edge
          }
          if (cliff > .004) { // beds of rock, laid on from the two sides
            float w = flank.x * flank.x * flank.x * flank.x, z4 = flank.z * flank.z * flank.z * flank.z; w /= w + z4 + 1e-5; vec3 q = vP * .3, qx = px * .3, qy = py * .3; vec4 rx = textureGrad(uSkin, vec3(q.zy, 9.), qx.zy, qy.zy), rz = textureGrad(uSkin, vec3(q.xy, 9.), qx.xy, qy.xy), rt = mix(rz, rx, w);
            vec3 fr = rt.rgb * rt.rgb * 4., rk = mix(${v(pal.rockDark)}, mix(${v(pal.rock)}, ${v(pal.rockLight)}, n1.g), smoothstep(.25, .75, n2.g * .5 + fr.g * .28)) * mix(vec3(1.), fr, .82); c = mix(c, rk, cliff);
            ${pbr ? 'vec2 lx = textureGrad(uLean, vec3(q.zy, 9.), qx.zy, qy.zy).rg - .5, lz = textureGrad(uLean, vec3(q.xy, 9.), qx.xy, qy.xy).rg - .5; tilt = mix(tilt, vec3(lz.x * (1. - w), lx.y * w + lz.y * (1. - w), lx.x * w) * 2., cliff); rough = mix(rough, rt.a, cliff);' : ''}
          }
          diffuseColor.rgb = c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .3, 1.);')
        .replace('#include <normal_fragment_maps>', `normal = normalize((viewMatrix * vec4(normalize(flank + tilt), 0.)).xyz);`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += lampAt(vP.xz) * diffuseColor.rgb * uLamp * 1.1 * clamp(1. + .9 * dot(tilt, vec3(.5, .5, .5)), .5, 1.6);`)
        .replace('#include <aomap_fragment>', 'float ao = sf.g * sf.g; reflectedLight.indirectDiffuse *= mix(vec3(.22, .16, .36), vec3(1.), ao); reflectedLight.directDiffuse *= mix(.5, 1., ao);');
    };
    m.customProgramCacheKey = () => `ground-${pbr}`; return m;
  }, []);
  return <mesh name="ground" geometry={assets.ground.geometry} material={material} renderOrder={ORDER.ground} receiveShadow />;
}
