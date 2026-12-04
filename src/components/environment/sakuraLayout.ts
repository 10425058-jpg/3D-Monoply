import { Vector3, type Object3D } from 'three';
import type { EnvironmentPlacement } from './GltfEnvironmentModel';
import type { SakuraPlacement } from './SakuraTree3D';

// Two garden groves, with smaller trees framing the entrance and rear walks.
const BOARD_SITES = [
  [-6.22, .28, -5.37, .44], [-3.10, .28, .04, .52], [-5.71, .28, 2.03, .41], [-2.35, .28, 5.78, .43],
  [6.26, .28, -5.26, .41], [3.09, .28, .10, .49], [5.65, .28, 1.97, .43], [2.40, .28, 5.90, .39],
] as const;
const FALLBACK_SITES = [
  [4.8, .46, -2.6, .58], [2.8, .46, -1.8, .47], [3.2, .37, 2, .49], [5.4, .34, 5.8, .53],
] as const;

export const BOARD_SAKURA: SakuraPlacement[] = BOARD_SITES.map(([x, y, z, scale], index) => ({
  id: `board-${Math.sign(x)}-${index % 4}`, position: [x, y, z], scale,
}));
export const FALLBACK_SAKURA: SakuraPlacement[] = [-1, 1].flatMap(side => FALLBACK_SITES.map(([x, y, z, scale], index) => ({
  id: `fallback-${side}-${index}`, position: [side * x, y, z], scale,
})));

/** The island GLB supplies root positions only. The Sakura model stays shared. */
export function islandSakura(scene: Object3D, placements: readonly EnvironmentPlacement[], name: string): SakuraPlacement[] {
  const trees: SakuraPlacement[] = [];
  const up = new Vector3(0, 1, 0);
  scene.updateMatrixWorld(true);
  scene.traverse(anchor => {
    if (!anchor.name.startsWith('sakura_root_')) return;
    const point = anchor.getWorldPosition(new Vector3());
    const treeScale = Number(anchor.userData.treeScale);
    placements.forEach(({ position, rotation = 0, scale }, index) => {
      trees.push({
        id: `${name}-${index}-${anchor.name}`,
        position: point.clone().applyAxisAngle(up, rotation).multiplyScalar(scale).add(new Vector3(...position)).toArray(),
        rotation,
        scale: treeScale * scale,
      });
    });
  });
  return trees;
}
