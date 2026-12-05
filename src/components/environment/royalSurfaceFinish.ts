import { Mesh, MeshStandardMaterial, Vector3, type Material, type Object3D } from 'three';

const reflectiveFinishes = {
  gold: { roughness: .31, metalness: .65, reflection: .72 },
  glaze: { roughness: .34, metalness: .045, reflection: 1.05 },
  porcelain: { roughness: .39, metalness: .035, reflection: .79 },
} as const;

/** A broad sky reflection for small PBR surfaces. The
 * pigment, textures and standard direct-light/shadow response stay authored. */
export function finishReflectiveSurface<T extends MeshStandardMaterial>(material: T, finish: keyof typeof reflectiveFinishes,
  low = false): T {
  const { roughness, metalness, reflection } = reflectiveFinishes[finish];
  material.roughness = roughness;
  material.metalness = metalness;
  if (low) {
    if (finish === 'gold') material.metalness = .48;
    return material;
  }
  material.customProgramCacheKey = () => 'royal-surface-reflection';
  material.onBeforeCompile = shader => {
    shader.uniforms.royalReflection = { value: reflection };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float royalReflection;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float pigment = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
        roughnessFactor *= 1.11 - .22 * clamp(pigment, 0., 1.);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float aboveHorizon = dot(reflect(-geometryViewDir, geometryNormal), viewMatrix[1].xyz);
        float sky = smoothstep(-.44, .62, aboveHorizon);
        vec3 bounce = mix(vec3(.16, .12, .099), vec3(.65, .73, .90), sky);
        reflectedLight.indirectSpecular += bounce * material.specularColor * royalReflection;`);
  };
  return material;
}

const minerals = {
  limestone: new Vector3(1.6, .056, .085),
  marble: new Vector3(.82, .095, .096),
  rock: new Vector3(1.0, .18, .115),
};

/** Mineral bands modulate the existing finish, with a screen-space fade that
 * keeps the board legible and the veining stable at play distance. */
export function finishMineralSurface<T extends MeshStandardMaterial>(material: T, finish: keyof typeof minerals): T {
  const mapped = !!material.map;
  material.customProgramCacheKey = () => mapped ? 'royal-mineral-atlas' : 'royal-mineral-surface';
  material.onBeforeCompile = shader => {
    shader.uniforms.royalMineral = { value: minerals[finish] };
    if (mapped) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 royalMineral;')
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          // Read the masonry grain and baked cavities from the existing atlas.
          float detail = .7 - clamp(diffuseColor.g,0.,1.);
          diffuseColor.rgb *= 1. - royalMineral.y * detail;
          roughnessFactor += detail * royalMineral.z;`);
      return;
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vMineralPhase;\nuniform vec3 royalMineral;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 p = position * royalMineral.x;
        vMineralPhase = dot(p,vec3(1.35,7.7,2.1)) + 1.26 * sin(dot(p,vec3(2.8,1.6,-2.4)));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vMineralPhase;\nuniform vec3 royalMineral;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float band = .5 + .5 * sin(vMineralPhase);
        float visibility = 1. - smoothstep(.28, 1.25, fwidth(vMineralPhase));
        float detail = (smoothstep(.70, .98, band) - .40) * visibility;
        diffuseColor.rgb *= 1. - vec3(.89, 1.0, .93) * detail * royalMineral.y;
        roughnessFactor += detail * royalMineral.z;`);
  };
  return material;
}

const sculptureFinishes: Partial<Record<string, keyof typeof reflectiveFinishes>> = {
  'Gilded brass': 'gold',
  'Satin gilding': 'gold',
  'Ivory porcelain': 'porcelain',
  'Glazed porcelain and enamel': 'porcelain',
  'Satin enamel': 'glaze',
  Sapphire: 'glaze',
};

/** The token and statue loaders clone scene nodes but still share the glTF
 * materials. Upgrade only the instance's finishes and return its owned copies. */
export function finishSculptureMaterials(instance: Object3D, low = false) {
  const materials = new Map<Material, Material>();
  const prepare = (source: Material) => {
    const finish = sculptureFinishes[source.name];
    if (!finish || !(source instanceof MeshStandardMaterial)) return source;
    const shared = materials.get(source);
    if (shared) return shared;
    const material = finishReflectiveSurface(source.clone(), finish, low);
    materials.set(source, material);
    return material;
  };
  instance.traverse(object => {
    if (object instanceof Mesh) object.material = Array.isArray(object.material) ? object.material.map(prepare) : prepare(object.material);
  });
  return [...materials.values()];
}
