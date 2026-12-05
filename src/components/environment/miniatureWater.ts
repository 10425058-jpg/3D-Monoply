import { Color, type ColorRepresentation, type IUniform, type MeshBasicMaterial, type MeshStandardMaterial } from 'three';

/** Miniature ponds and spills keep their existing primitives. A pigment mask
 * lets them share the same draw as non-water details in mixed geometry batches. */
export function finishMiniatureWater<T extends MeshBasicMaterial | MeshStandardMaterial>(material: T,
  time: IUniform<number>, pigment?: ColorRepresentation): T {
  material.customProgramCacheKey = () => pigment === undefined ? 'miniature-pool' : 'miniature-water-pigment';
  material.onBeforeCompile = shader => {
    shader.uniforms.miniatureWaterTime = time;
    if (pigment !== undefined) shader.uniforms.miniatureWaterPigment = { value: new Color(pigment) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMiniatureLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMiniatureLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float miniatureWaterTime;
        ${pigment === undefined ? '' : 'uniform vec3 miniatureWaterPigment;'}
        varying vec3 vMiniatureLocal;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${pigment === undefined ? '' : 'if(distance(diffuseColor.rgb,miniatureWaterPigment)<.002){'}
          float shallow=clamp(dot(vMiniatureLocal.xz,vMiniatureLocal.xz)*3.1,0.,1.);
          float phase=dot(vMiniatureLocal,vec3(14.,11.,10.))-miniatureWaterTime*4.;
          phase+=sin(vMiniatureLocal.z*13.+miniatureWaterTime*1.3)*.8;
          float ripple=smoothstep(.56,.99,sin(phase));
          vec3 liquid=mix(vec3(.022,.22,.32),vec3(.090,.55,.58),shallow);
          diffuseColor.rgb=mix(diffuseColor.rgb,liquid,.66)+vec3(.09,.15,.16)*ripple;
        ${pigment === undefined ? '' : '}'}`);
  };
  return material;
}
