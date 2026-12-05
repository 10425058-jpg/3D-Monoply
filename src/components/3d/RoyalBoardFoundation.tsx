import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial } from 'three';
import { useEnvironmentTime } from '../environment/useEnvironmentTime';
import { finishMineralSurface, finishReflectiveSurface } from '../environment/royalSurfaceFinish';
import { TerraceWater } from '../environment/TerraceWater';
import { createFoundationBedrock, createFoundationMasonry } from './royalFoundationGeometry';
import { createFoundationWater } from './royalFoundationWater';

const noPicking = () => {};

export function RoyalBoardFoundation({ low }: { low: boolean }) {
  const solids = useMemo(createFoundationMasonry, []);
  const bedrock = useMemo(createFoundationBedrock, []);
  const water = useMemo(createFoundationWater, []);
  const time = useEnvironmentTime();
  const materials = useMemo(() => ({
    rock: finishMineralSurface(new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .91,
      emissive: '#5a486f', emissiveIntensity: .26 }), 'rock'),
    stone: finishMineralSurface(new MeshStandardMaterial({ vertexColors: true, roughness: .79 }), 'limestone'),
    gilding: finishReflectiveSurface(new MeshStandardMaterial({ vertexColors: true }), 'gold'),
  }), []);

  useEffect(() => () => {
    solids.masonry.dispose();
    solids.gilding.dispose();
    bedrock.dispose();
    water.dispose();
    Object.values(materials).forEach(material => material.dispose());
  }, [solids, bedrock, water, materials]);

  return <group name="royal-board-foundation">
    <mesh name="royal-carved-bedrock" geometry={bedrock} material={materials.rock} raycast={noPicking} />
    <mesh name="royal-underlying-masonry" geometry={solids.masonry} material={materials.stone} raycast={noPicking} />
    <mesh name="royal-terrace-gilding" geometry={solids.gilding} material={materials.gilding} raycast={noPicking} />
    <mesh name="royal-aqueducts" geometry={water} raycast={noPicking}>
      <TerraceWater time={time} low={low} />
    </mesh>
  </group>;
}
