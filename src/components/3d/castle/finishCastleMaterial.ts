import * as THREE from 'three';
import { ROYAL_SUN_DIRECTION } from '../../environment/royalDaylight';
import { finishMineralSurface, finishReflectiveSurface } from '../../environment/royalSurfaceFinish';
import { waterLighting } from '../../environment/waterShading';

/** Finish the existing baked district without copying its shared atlas or
 * altering cached GLTF materials. Matte stone, satin slate and warm glazing
 * remain distinct under the same daylight used by the playing surface. */
export function finishCastleMaterial(source: THREE.Material, time?: THREE.IUniform<number>, low = false): THREE.Material {
  const material = source.clone();
  if (!(material instanceof THREE.MeshStandardMaterial)) return material;

  switch (source.name) {
    case 'Ivory limestone':
    case 'Royal district cream.001':
      material.roughness = 0.82;
      material.metalness = 0;
      return low ? material : finishMineralSurface(material, 'limestone');
    case 'Carved sandstone':
      material.roughness = 0.9;
      material.metalness = 0;
      return low ? material : finishMineralSurface(material, 'limestone');
    case 'Royal district paving':
      material.roughness = .76;
      return low ? material : finishMineralSurface(material, 'marble');
    case 'Lavender layered cliff':
      material.roughness = .91;
      return low ? material : finishMineralSurface(material, 'rock');
    case 'Royal blue glazed slate':
      return finishReflectiveSurface(material, 'glaze', low);
    case 'Brushed antique gold':
      material.emissive.set('#a9570f');
      material.emissiveIntensity = 0.043;
      return finishReflectiveSurface(material, 'gold', low);
    case 'Meadow and moss':
    case 'Deep evergreen foliage':
      material.roughness = .91;
      material.metalness = 0;
      break;
    case 'Warm lit glass':
      // The authored 1.65 emission flattened the small window mullions.
      // Keep warm interior light while retaining their baked detail in daylight.
      material.emissiveIntensity = 0.8;
      material.roughness = 0.3;
      break;
    case 'Royal district water':
      if (time) addWaterRipples(material, time, low);
      break;
  }
  return material;
}

/** The opaque ponds and rills share a material, the city atlas and the fountain's clock. */
function addWaterRipples(material: THREE.MeshStandardMaterial, time: THREE.IUniform<number>, low: boolean) {
  material.roughness = .29;
  material.metalness = .02;
  material.customProgramCacheKey = () => low ? 'royal-garden-water-low' : 'royal-garden-water';
  material.onBeforeCompile = shader => {
    shader.uniforms.capitalWaterTime = time;
    shader.uniforms.uWaterSun = { value: ROYAL_SUN_DIRECTION };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCapitalWater;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vCapitalWater = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${low ? '#define ROYAL_WATER_SIMPLE 1' : ''}
        varying vec3 vCapitalWater;
        uniform float capitalWaterTime;
        ${waterLighting}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 waterView = normalize(cameraPosition - vCapitalWater);
        float shallows = .18 + .64 * smoothstep(.21, .52, diffuseColor.g);
        vec3 liquid = poolColor(vCapitalWater.xz, capitalWaterTime, shallows, waterView);
        diffuseColor.rgb = mix(diffuseColor.rgb, liquid * .82, .74);`);
  };
}
