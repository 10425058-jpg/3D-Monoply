import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOARD_SPACES, getSpaceTransform, type District } from '../../data/boardData';
import { useSceneState, useSceneStore } from '../../presentation/SceneStore';
import { usePresentationEvents } from '../../presentation/PresentationProvider';
import { tileActorHeight } from '../../presentation/animationMath';
import type { PresentationEvent } from '../../presentation/effectEvents';
import { useInvalidateBoardShadow } from './BoardShadowLight';
import { createClassicDevelopmentGeometry } from './classicDevelopmentGeometry';
import { classicBuildingPositions, unassignedDevelopmentColor } from './propertyDevelopments';
import { finishReflectiveSurface } from '../environment/royalSurfaceFinish';
import { useEnvironmentTime } from '../environment/useEnvironmentTime';
import { finishMiniatureWater } from '../environment/miniatureWater';
import { royalStone } from './royalBoardKit';

function PopInGroup({ position, reduced, event, children }: {
  position: [number, number, number]; reduced: boolean; event?: PresentationEvent; children: ReactNode;
}) {
  const store = useSceneStore();
  const groupRef = useRef<THREE.Group>(null);
  const finished = useRef<string>();
  const duration = 440 / store.getState().gameSpeed;
  useFrame(({ gl }) => {
    const group = groupRef.current;
    if (!group || !event || finished.current === event.id || document.hidden) return;
    const progress = reduced ? 1 : Math.min(1, (performance.now() - event.createdAt) / duration);
    const build = Math.max(0, (progress - .12) / .88);
    const eased = 1 - (1 - build) ** 3;
    group.scale.set(.18 + eased * .82, .12 + eased * .88 + Math.sin(build * Math.PI) * .12, .18 + eased * .82);
    group.position.y = position[1] * eased;
    gl.shadowMap.needsUpdate = true;
    if (progress === 1) finished.current = event.id;
  });
  useLayoutEffect(() => {
    if (!event && groupRef.current) {
      groupRef.current.scale.setScalar(1);
      groupRef.current.position.y = position[1];
    }
  }, [event, position]);
  return <group ref={groupRef} position={position}>{children}</group>;
}

const streets = BOARD_SPACES.filter(space => space.type === 'property');

export function ClassicBuildings({ reduced }: { reduced: boolean }) {
  const properties = useSceneState(s => s.properties);
  const colors = useSceneState(s => s.players.map(player => `${player.id}:${player.color}`).join('|'));
  const hovered = useSceneState(s => s.hoveredSpaceId);
  const selected = useSceneState(s => s.selectedSpaceId);
  const events = usePresentationEvents();
  const invalidateShadow = useInvalidateBoardShadow();
  const geometry = useMemo(createClassicDevelopmentGeometry, []);
  const time = useEnvironmentTime();
  const stone = useMemo(() => finishMiniatureWater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .66 }), time, royalStone.water), [time]);
  const fallback = useMemo(() => finishReflectiveSurface(new THREE.MeshStandardMaterial({ color: unassignedDevelopmentColor }), 'porcelain'), []);
  const owners = useMemo(() => new Map(colors.split('|').filter(Boolean).map(entry => {
    const [id, color] = entry.split(':');
    return [Number(id), finishReflectiveSurface(new THREE.MeshStandardMaterial({ color }), 'porcelain')] as const;
  })), [colors]);

  useLayoutEffect(() => {
    invalidateShadow();
    return invalidateShadow;
  }, [properties, hovered, selected, invalidateShadow]);
  useEffect(() => () => { geometry.dispose(); stone.dispose(); fallback.dispose(); }, [geometry, stone, fallback]);
  useEffect(() => () => { for (const material of owners.values()) material.dispose(); }, [owners]);

  return <>
    {streets.map(space => {
      const property = properties[space.id];
      if (!property || property.houses <= 0) return null;
      const transform = getSpaceTransform(space.id);
      const hotel = property.houses === 5;
      const construction = events.find(event => event.kind === 'build' && event.spaceId === space.id &&
        event.buildingCount === property.houses && (event.amount ?? 0) > 0 && events.some(receipt =>
          receipt.spaceId === space.id && receipt.createdAt === event.createdAt && receipt.cash?.category === 'construction'));
      const model = geometry.get(space.colorGroup as District, hotel ? 'hotel' : 'cottage');
      const owner = property.ownerId === null ? fallback : owners.get(property.ownerId) ?? fallback;

      return <group key={space.id} name={`buildings-${space.id}`}
        position={[transform.position[0], tileActorHeight(space.id, hovered, selected) + .025, transform.position[2]]}
        rotation={[0, transform.rotationY, 0]}>
        {classicBuildingPositions(property.houses, transform.depth).map((position, index) => (
          <PopInGroup key={hotel ? 'hotel' : index} position={position} reduced={reduced}
            event={hotel || index >= property.houses - (construction?.amount ?? 0) ? construction : undefined}>
            <group position-y={-position[1]} dispose={null}>
              <mesh geometry={model.body} material={stone} castShadow receiveShadow />
              <mesh geometry={model.heraldry} material={owner} />
            </group>
          </PopInGroup>
        ))}
      </group>;
    })}
  </>;
}
