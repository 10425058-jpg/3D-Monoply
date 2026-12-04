import * as THREE from 'three';

/** Finish the existing baked district without copying its shared atlas or
 * altering cached GLTF materials. Matte stone, satin slate and warm glazing
 * remain distinct under the same daylight used by the playing surface. */
export function finishCastleMaterial(source: THREE.Material, time?: THREE.IUniform<number>): THREE.Material {
  const material = source.clone();
  if (!(material instanceof THREE.MeshStandardMaterial)) return material;

  switch (source.name) {
    case 'Ivory limestone':
    case 'Royal district cream.001':
      material.roughness = 0.82;
      material.metalness = 0;
      break;
    case 'Carved sandstone':
      material.roughness = 0.9;
      material.metalness = 0;
      break;
    case 'Royal blue glazed slate':
      material.roughness = 0.44;
      material.metalness = 0.04;
      break;
    case 'Brushed antique gold':
      material.roughness = 0.35;
      material.metalness = 0.55;
      material.emissive.set('#a9570f');
      material.emissiveIntensity = 0.14;
      break;
    case 'Warm lit glass':
      // The authored 1.65 emission flattened the small window mullions.
      // Keep warm interior light while retaining their baked detail in daylight.
      material.emissiveIntensity = 0.8;
      material.roughness = 0.3;
      break;
    case 'Royal district water':
      if (time) addWaterRipples(material, time);
      break;
  }
  return material;
}

/** The opaque ponds and rills share a material, the city atlas and the fountain's clock. */
function addWaterRipples(material: THREE.MeshStandardMaterial, time: THREE.IUniform<number>) {
  material.onBeforeCompile = shader => {
    shader.uniforms.capitalWaterTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCapitalWater;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vCapitalWater = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vCapitalWater;
        uniform float capitalWaterTime;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 p = vCapitalWater;
        float t = capitalWaterTime;
        float ripple = sin(dot(p, vec2(11.0, 15.0)) - t * 1.8 + sin(p.x * 16.0 + t * 0.9) * 0.9);
        float crossWave = sin(dot(p, vec2(-15.0, 9.0)) + t * 1.3);
        float crest = smoothstep(0.82, 0.99, ripple * crossWave);
        diffuseColor.rgb *= 0.93 + 0.09 * ripple;
        diffuseColor.rgb += vec3(0.16, 0.54, 0.57) * crest * 0.26;`);
  };
}
