import { useMemo } from 'react';
import { MeshLambertMaterial } from 'three';
import { Color } from 'three';
import { pal } from '../world/palette.js';
import { groundGLSL } from './groundGLSL.js';
import { shared } from './materials.js';
import { assets } from './assets.js';

const v = (hex) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

export default function Ground() {
  const material = useMemo(() => {
    const m = new MeshLambertMaterial();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uSurf: { value: assets.ground.surfaceTex }, uLampMap: { value: assets.ground.lightTex }, uDetail: shared.uDetail, uLamp: shared.uLamp });
      s.vertexShader = 'varying vec3 vP; varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vN2 = normal;');
      s.fragmentShader = `varying vec3 vP; varying vec3 vN2; uniform sampler2D uDetail; uniform float uLamp;\n${groundGLSL}\n` + s.fragmentShader
        .replace('#include <color_fragment>', `
          vec4 sf = texture2D(uSurf, mapUV(vP.xz));
          vec3 n1 = texture2D(uDetail, vP.xz * .045).rgb, n2 = texture2D(uDetail, vP.xz * .23).rgb, n3 = texture2D(uDetail, vP.xz * .9).rgb;
          vec3 g = turf(vP.xz, sf.a, n1.g * .6 + n2.b * .4) * (.62 + .5 * n2.g);
          float pm = smoothstep(.34, .62, sf.r + (n2.g - .5) * .5 + (n3.g - .5) * .22);
          vec3 stone = mix(${v(pal.soil)}, ${v(pal.path)}, .35 + .65 * smoothstep(.3, .7, n2.g * .6 + n3.g * .4)) * (.72 + .5 * n3.g);
          vec3 c = mix(g, stone, pm);
          c = mix(c, ${v(pal.soil)} * .55, smoothstep(.0, .5, pm) * smoothstep(1., .5, pm) * .5); // damp edge
          float cliff = smoothstep(.80, .64, vN2.y + (n2.g - .5) * .12);
          vec3 rk = mix(${v(pal.rockDark)}, ${v(pal.rockLight)}, smoothstep(.25, .8, texture2D(uDetail, vec2(vP.x * .05 + vP.z * .05, vP.y * .32)).g * .7 + n3.g * .3));
          c = mix(c, rk, cliff);
          diffuseColor.rgb = c;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lampAt(vP.xz) * diffuseColor.rgb * uLamp * 1.1;')
        .replace('#include <aomap_fragment>', 'float ao = sf.g * sf.g; reflectedLight.indirectDiffuse *= mix(vec3(.22, .16, .36), vec3(1.), ao); reflectedLight.directDiffuse *= mix(.5, 1., ao);');
    };
    return m;
  }, []);
  return <mesh name="ground" geometry={assets.ground.geometry} material={material} receiveShadow />;
}
