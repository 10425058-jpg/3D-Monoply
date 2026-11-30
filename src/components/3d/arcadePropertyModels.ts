import { GLTFLoader } from 'three-stdlib';
import * as THREE from 'three';
import { isArcadeOwnerTintMaterial, prepareArcadeRoofForOwnerTint } from './arcadeOwnerRoofMaterial';
import { arcadePropertyAsset, type ArcadeStage } from './arcadePropertyAssets';

export type ArcadeModelPart = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrix: THREE.Matrix4;
  roof: boolean;
};
type StageModel = { parts: ArcadeModelPart[] | null; request: Promise<ArcadeModelPart[] | null> };

/** The Blender stages export one palette and atlas. Share the first loaded copies. */
const palette = new Map<string, THREE.Material>();
let paletteAtlas: THREE.Texture | undefined;
function sharedMaterial(source: THREE.Material) {
  const cached = palette.get(source.name);
  if (cached) return cached;
  const material = prepareArcadeRoofForOwnerTint(source);
  if (material instanceof THREE.MeshStandardMaterial && material.map) {
    paletteAtlas ??= material.map;
    material.map = paletteAtlas;
  }
  palette.set(source.name, material);
  return material;
}

const models = new Map<ArcadeStage, StageModel>();
export const arcadeStageUrl = (stage: ArcadeStage) => new URL(arcadePropertyAsset(stage, 'glb'), document.baseURI).href;
export const cachedArcadeStage = (stage: ArcadeStage) => models.get(stage)?.parts;
export const clearArcadeStage = (stage: ArcadeStage) => models.delete(stage);

export function loadArcadeStage(stage: ArcadeStage) {
  const cached = models.get(stage);
  if (cached) return cached;
  const entry: StageModel = {
    parts: null,
    request: new GLTFLoader().loadAsync(arcadeStageUrl(stage)).then(({ scene }) => {
      const parts: ArcadeModelPart[] = [];
      scene.updateMatrixWorld(true);
      scene.traverse(node => {
        if (node instanceof THREE.Mesh && !Array.isArray(node.material)) {
          parts.push({ geometry: node.geometry, material: sharedMaterial(node.material), matrix: node.matrixWorld.clone(),
            roof: isArcadeOwnerTintMaterial(node.material.name) });
        }
      });
      if (!parts.length) throw new Error(`Missing Arcade geometry for ${stage}`);
      entry.parts = parts;
      return parts;
    }).catch(() => null),
  };
  models.set(stage, entry);
  return entry;
}
