import { useMemo } from 'react';
import { MeshLambertMaterial } from 'three';
import { Color } from 'three';
import { pal } from '../world/palette.js';
import { groundGLSL } from './groundGLSL.js';
import { shared } from './materials.js';
import { assets } from './assets.js';
import { textures } from './surface.js';
import { ORDER } from './order.js';

const v = (hex) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

export default function Ground() {
  const material = useMemo(() => {
    const m = new MeshLambertMaterial();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uSurf: { value: assets.ground.surfaceTex }, uLampMap: { value: assets.ground.lightTex }, uDetail: shared.uDetail, uLamp: shared.uLamp, uTiles: textures.surfaces });
      s.vertexShader = 'varying vec3 vP; varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vN2 = normal;');
      s.fragmentShader = `varying vec3 vP; varying vec3 vN2; uniform sampler2D uDetail; uniform float uLamp; uniform mediump sampler2DArray uTiles;\n${groundGLSL}\n` + s.fragmentShader
        .replace('#include <color_fragment>', `
          vec4 sf = texture2D(uSurf, mapUV(vP.xz));
          vec3 n1 = texture2D(uDetail, vP.xz * .045).rgb, n2 = texture2D(uDetail, vP.xz * .23).rgb, n3 = texture2D(uDetail, vP.xz * .9).rgb;
          vec3 g = turf(vP.xz, sf.a, n1.g * .6 + n2.b * .4) * (.62 + .5 * n2.g);
          float pm = smoothstep(.34, .62, sf.r + (n2.g - .5) * .5 + (n3.g - .5) * .22);
          // trodden earth with gravel: one picture at two scales, turned against each other, so its repeat cannot be seen
          vec2 e1 = vP.xz * .5, e2 = mat2(.82, .57, -.57, .82) * vP.xz * .19; vec4 t1 = texture(uTiles, vec3(e1, 7.)), t2 = texture(uTiles, vec3(e2, 7.));
          vec3 loam = mix(${v(pal.soil)}, ${v(pal.wood)}, .42 + .3 * n1.g), dust = mix(${v(pal.path)}, ${v(pal.pathLight)}, .55); float dry = smoothstep(.30, .72, n2.g * .5 + n3.g * .25 + t2.b * .35);
          vec3 stone = mix(loam * .62, dust * .74, dry * .75) * (.35 + 1.3 * t1.b) * (.72 + .56 * t2.b);
          vec3 c = mix(g * mix(1., .55 + .9 * t1.b, .6), stone, pm);
          c = mix(c, loam * .30, smoothstep(.0, .5, pm) * smoothstep(1., .5, pm) * .6); // damp edge
          float cliff = smoothstep(.72, .58, vN2.y + (n2.g - .5) * .12);
          vec3 cw = pow(abs(vN2), vec3(4.)); cw /= cw.x + cw.y + cw.z; vec4 rx = texture(uTiles, vec3(vP.zy * .3, 0.)), ry = texture(uTiles, vec3(vP.xz * .3, 0.)), rz = texture(uTiles, vec3(vP.xy * .3, 0.)), rt = rx * cw.x + ry * cw.y + rz * cw.z;
          vec3 rk = mix(${v(pal.rockDark)}, mix(${v(pal.rock)}, ${v(pal.rockLight)}, n1.g), smoothstep(.25, .75, n2.g * .5 + rt.b * .6)) * (.4 + 1.1 * rt.b);
          c = mix(c, rk, cliff);
          vec2 lean = (t1.rg - .5) * 1.5 * mix(.35, 1., pm) + (t2.rg - .5) * .7 * pm; vec3 tilt = mix(vec3(lean.x, 0., lean.y), vec3(0., (rx.g - .5) * cw.x + (rz.g - .5) * cw.z, 0.) * 2. + vec3((rz.r - .5) * cw.z, 0., (rx.r - .5) * cw.x) * 2., cliff);
          diffuseColor.rgb = c;`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vN2 + tilt), 0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lampAt(vP.xz) * diffuseColor.rgb * uLamp * 1.1;')
        .replace('#include <aomap_fragment>', 'float ao = sf.g * sf.g; reflectedLight.indirectDiffuse *= mix(vec3(.22, .16, .36), vec3(1.), ao); reflectedLight.directDiffuse *= mix(.5, 1., ao);');
    };
    return m;
  }, []);
  return <mesh name="ground" geometry={assets.ground.geometry} material={material} renderOrder={ORDER.ground} receiveShadow />;
}
