import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useReducedMotion } from '../../presentation/useMotionPreferences';
import { createFoundationBedrock, createFoundationMasonry } from './royalFoundationGeometry';
import { createCascadeTexture, createFoundationWater } from './royalFoundationWater';

const noPicking = () => {};

export function RoyalBoardFoundation() {
  const reducedMotion = useReducedMotion();
  const solids = useMemo(createFoundationMasonry, []);
  const bedrock = useMemo(createFoundationBedrock, []);
  const water = useMemo(createFoundationWater, []);
  const flow = useMemo(createCascadeTexture, []);

  useEffect(() => () => {
    solids.masonry.dispose();
    solids.gilding.dispose();
    bedrock.dispose();
    water.dispose();
    flow.dispose();
  }, [solids, bedrock, water, flow]);
  useFrame((_, delta) => {
    if (!reducedMotion) flow.offset.y = (flow.offset.y - delta * .39) % 1;
  });

  return <group name="royal-board-foundation">
    <mesh name="royal-carved-bedrock" geometry={bedrock} raycast={noPicking}>
      <meshStandardMaterial vertexColors flatShading roughness={.90} emissive="#5a486f" emissiveIntensity={.40} />
    </mesh>
    <mesh name="royal-underlying-masonry" geometry={solids.masonry} raycast={noPicking}>
      <meshStandardMaterial vertexColors roughness={.78} />
    </mesh>
    <mesh name="royal-terrace-gilding" geometry={solids.gilding} raycast={noPicking}>
      <meshStandardMaterial vertexColors metalness={.25} roughness={.32} emissive="#b4772a" emissiveIntensity={.16} />
    </mesh>
    <mesh name="royal-aqueducts" geometry={water} raycast={noPicking}>
      <meshBasicMaterial map={flow} vertexColors transparent alphaTest={.035} depthWrite={false} toneMapped={false}
        side={THREE.DoubleSide} forceSinglePass />
    </mesh>
  </group>;
}
