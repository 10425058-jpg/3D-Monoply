import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {BoardTileDetails} from './BoardTileDetails';
import { BOARD_SPACES, getSpaceTransform } from '../../data/boardData';
import { useSceneState as useGameStore } from '../../presentation/SceneStore';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three-stdlib';
import { RoyalBoardDiorama } from './RoyalBoardDiorama';
import { royalStone } from './royalBoardKit';
import { finishReflectiveSurface } from '../environment/royalSurfaceFinish';

const tileTransforms = BOARD_SPACES.map(space => getSpaceTransform(space.id));

export const Board3D: React.FC<{ low?: boolean }> = ({ low = false }) => {
  const selectSpace = useGameStore((s) => s.selectSpace);
  const setHoveredSpace = useGameStore((s) => s.setHoveredSpace);
  const selectedSpaceId = useGameStore((s) => s.selectedSpaceId);
  const hoveredSpaceId = useGameStore((s) => s.hoveredSpaceId);
  const properties = useGameStore((s) => s.properties);

  const cornerSpaces = useMemo(() => BOARD_SPACES.filter(space => tileTransforms[space.id].isCorner), []);
  const edgeSpaces = useMemo(() => BOARD_SPACES.filter(space => !tileTransforms[space.id].isCorner), []);
  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  const tileScratch = useMemo(() => ({ dummy: new THREE.Object3D(), color: new THREE.Color() }), []);

  const cornerBaseGeometry = useMemo(() => new RoundedBoxGeometry(2.875, 0.14, 2.875, 1, 0.036), []);
  const edgeBaseGeometry = useMemo(() => new RoundedBoxGeometry(1.775, 0.14, 2.875, 1, 0.036), []);
  const cornerTopGeometry = useMemo(() => new RoundedBoxGeometry(2.81, 0.09, 2.81, 1, 0.030), []);
  const edgeTopGeometry = useMemo(() => new RoundedBoxGeometry(1.71, 0.09, 2.81, 1, 0.030), []);

  const baseMaterial = useMemo(() => finishReflectiveSurface(new THREE.MeshStandardMaterial({ color: royalStone.gold }), 'gold'), []);

  const topMaterial = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: royalStone.ivory, roughness: 0.62, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.42,
  }), []);
  useEffect(() => () => {
    [cornerBaseGeometry, edgeBaseGeometry, cornerTopGeometry, edgeTopGeometry, baseMaterial, topMaterial]
      .forEach(resource => resource.dispose());
  }, [cornerBaseGeometry, edgeBaseGeometry, cornerTopGeometry, edgeTopGeometry, baseMaterial, topMaterial]);

  const cornerBase = useRef<THREE.InstancedMesh>(null);
  const edgeBase = useRef<THREE.InstancedMesh>(null);
  const cornerTop = useRef<THREE.InstancedMesh>(null);
  const edgeTop = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const { dummy, color } = tileScratch;
    const updateBatch = (
      mesh: React.RefObject<THREE.InstancedMesh>,
      spaces: typeof BOARD_SPACES,
      yOffset: number,
      withColor = false
    ) => {
      if (!mesh.current) return;
      spaces.forEach((space, index) => {
        const transform = tileTransforms[space.id];
        const isHovered = hoveredSpaceId === space.id;
        const isSelected = selectedSpaceId === space.id;
        const baseY = isHovered ? 0.38 : isSelected ? 0.34 : 0.26;
        dummy.position.set(transform.position[0], baseY + yOffset, transform.position[2]);
        dummy.rotation.set(0, transform.rotationY, 0);
        dummy.updateMatrix();
        mesh.current!.setMatrixAt(index, dummy.matrix);
        if (withColor) {
          const property = properties[space.id];
          const tint = isHovered
            ? '#fffceb'
            : isSelected
              ? '#fff8d6'
              : property?.isMortgaged
                ? '#cbd5e1'
                : '#ffffff';
          mesh.current!.setColorAt(index, color.set(tint));
        }
      });
      mesh.current.instanceMatrix.needsUpdate = true;
      if (withColor && mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    };

    updateBatch(cornerBase, cornerSpaces, -0.05);
    updateBatch(edgeBase, edgeSpaces, -0.05);
    updateBatch(cornerTop, cornerSpaces, 0.015, true);
    updateBatch(edgeTop, edgeSpaces, 0.015, true);
  }, [cornerSpaces, edgeSpaces, hoveredSpaceId, selectedSpaceId, properties, tileScratch]);

  const handleTileClick = (event: any, spaces: typeof BOARD_SPACES) => {
    event.stopPropagation();
    const index = event.instanceId;
    const space = typeof index === 'number' ? spaces[index] : undefined;
    if (space) selectSpace(space.id);
  };
  const handleTileOver = (event: any, spaces: typeof BOARD_SPACES) => {
    event.stopPropagation();
    const index = event.instanceId;
    const space = typeof index === 'number' ? spaces[index] : undefined;
    if (space) {
      setHoveredSpace(space.id);
      document.body.style.cursor = 'pointer';
    }
  };
  const handleTileOut = () => {
    setHoveredSpace(null);
    document.body.style.cursor = 'auto';
  };

  return (
    <group name="game-board">
      <RoyalBoardDiorama low={low} />
      <instancedMesh ref={cornerBase} args={[cornerBaseGeometry, baseMaterial, cornerSpaces.length]} />
      <instancedMesh ref={edgeBase} args={[edgeBaseGeometry, baseMaterial, edgeSpaces.length]} />
      <instancedMesh
        name="corner-tile-top"
        ref={cornerTop}
        args={[cornerTopGeometry, topMaterial, cornerSpaces.length]}
        onClick={(event) => handleTileClick(event, cornerSpaces)}
        onPointerOver={(event) => handleTileOver(event, cornerSpaces)}
        onPointerOut={handleTileOut}
      />
      <instancedMesh
        name="edge-tile-top"
        ref={edgeTop}
        args={[edgeTopGeometry, topMaterial, edgeSpaces.length]}
        onClick={(event) => handleTileClick(event, edgeSpaces)}
        onPointerOver={(event) => handleTileOver(event, edgeSpaces)}
        onPointerOut={handleTileOut}
      />

      <BoardTileDetails />
    </group>
  );
};

export default Board3D;
