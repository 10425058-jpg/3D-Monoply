import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AnimatedToken, type TokenEffectGeometry } from './AnimatedToken';
import { RoyalToken } from './RoyalToken';
import { ArcadePropertyLots } from './ArcadePropertyLots';
import { districtRoofColor } from './royalDistricts';
import type { District } from '../../data/boardData';
import { useMotionPreferences } from '../../presentation/useMotionPreferences';
import { usePresentationEvents } from '../../presentation/PresentationProvider';
import type { PresentationEvent } from '../../presentation/effectEvents';
import * as THREE from 'three';
import { useSceneState as useGameStore, useSceneStore } from '../../presentation/SceneStore';
import { BOARD_SPACES, getSpaceTransform } from '../../data/boardData';
import { royalTokenAsset } from '../../data/royalTokenAssets';
import { TokenType } from '../../types/game';
import { tileActorHeight, TOKEN_RING_OUTER_RADIUS } from '../../presentation/animationMath';
import { useInvalidateBoardShadow } from './BoardShadowLight';

const PopInGroup: React.FC<{
  position: [number, number, number]; reduced: boolean; event?: PresentationEvent; children: React.ReactNode;
}> = ({ position, reduced, event, children }) => {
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
};
const TokenMesh = React.memo(function TokenMesh({ token, color }: { token: TokenType; color: string }) {
  const invalidateShadow = useInvalidateBoardShadow();
  useLayoutEffect(() => {
    invalidateShadow();
    return invalidateShadow;
  }, [invalidateShadow, token]);
  const enamel = { metalness: 0.62, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 };
  const gold = '#e9c36d';

  switch (token) {
    case 'rubber_duck':
      return (
        <group>
          {/* Plump Golden Duck Body */}
          <mesh position={[0, 0.18, 0]} scale={[0.26, 0.22, 0.35]} castShadow>
            <sphereGeometry args={[1, 24, 18]} />
            <meshPhysicalMaterial color="#fbbf24" metalness={0.65} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} />
          </mesh>
          {/* Duck Tail Tip */}
          <mesh position={[0, 0.24, -0.28]} rotation={[0.6, 0, 0]} castShadow>
            <coneGeometry args={[0.09, 0.18, 12]} />
            <meshPhysicalMaterial color="#fbbf24" metalness={0.65} roughness={0.18} clearcoat={1} />
          </mesh>
          {/* Cute Duck Head */}
          <mesh position={[0, 0.38, 0.16]} scale={[0.18, 0.18, 0.18]} castShadow>
            <sphereGeometry args={[1, 24, 18]} />
            <meshPhysicalMaterial color="#fbbf24" metalness={0.65} roughness={0.18} clearcoat={1} />
          </mesh>
          {/* Orange Beak */}
          <mesh position={[0, 0.35, 0.33]} rotation={[0.2, 0, 0]} scale={[1, 1, 0.45]} castShadow>
            <coneGeometry args={[0.09, 0.18, 12]} />
            <meshStandardMaterial color="#f97316" roughness={0.3} />
          </mesh>
          {/* Cute Black Eyes */}
          {[-1, 1].map((side) => (
            <mesh key={`eye-${side}`} position={[side * 0.11, 0.42, 0.24]}>
              <sphereGeometry args={[0.032, 10, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} />
            </mesh>
          ))}
        </group>
      );

    case 'cat':
      return (
        <group>
          {/* Seated Cat Body */}
          <mesh position={[0, 0.2, 0]} scale={[0.22, 0.24, 0.26]} castShadow>
            <sphereGeometry args={[1, 24, 18]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.2} metalness={0.1} clearcoat={0.9} />
          </mesh>
          {/* Cute Round Cat Head */}
          <mesh position={[0, 0.38, 0.08]} scale={[0.18, 0.17, 0.18]} castShadow>
            <sphereGeometry args={[1, 24, 18]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.2} metalness={0.1} clearcoat={0.9} />
          </mesh>
          {/* Pointed Cat Ears */}
          {[-1, 1].map((side) => (
            <mesh key={`ear-${side}`} position={[side * 0.11, 0.51, 0.06]} rotation={[0, 0, side * -0.3]} castShadow>
              <coneGeometry args={[0.07, 0.15, 8]} />
              <meshStandardMaterial color="#fbcfe8" roughness={0.3} />
            </mesh>
          ))}
          {/* Dark Eyes & Pink Nose */}
          {[-1, 1].map((side) => (
            <mesh key={`cat-eye-${side}`} position={[side * 0.08, 0.4, 0.22]}>
              <sphereGeometry args={[0.026, 10, 10]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          ))}
          <mesh position={[0, 0.36, 0.25]}>
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshStandardMaterial color="#f472b6" />
          </mesh>
        </group>
      );

    case 'top_hat':
      return (
        <group>
          <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.39, 0.39, 0.09, 40]} />
            <meshPhysicalMaterial color={gold} metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.115, 0]}>
            <cylinderGeometry args={[0.31, 0.31, 0.035, 40]} />
            <meshStandardMaterial color="#101827" metalness={0.52} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.31, 0]} castShadow>
            <cylinderGeometry args={[0.225, 0.25, 0.38, 40]} />
            <meshPhysicalMaterial color="#101827" {...enamel} />
          </mesh>
          <mesh position={[0, 0.23, 0]}>
            <cylinderGeometry args={[0.253, 0.253, 0.075, 40]} />
            <meshPhysicalMaterial color={color} metalness={0.72} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.505, 0]}>
            <cylinderGeometry args={[0.225, 0.225, 0.045, 40]} />
            <meshStandardMaterial color={gold} metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      );

    case 'racecar':
      return (
        <group>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.39, 0.15, 0.68]} />
            <meshPhysicalMaterial color={color} {...enamel} />
          </mesh>
          <mesh position={[0, 0.255, -0.055]} castShadow>
            <boxGeometry args={[0.29, 0.16, 0.31]} />
            <meshPhysicalMaterial color="#a9d8ef" metalness={0.42} roughness={0.12} clearcoat={1} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0, 0.17, 0.31]}>
            <boxGeometry args={[0.25, 0.055, 0.08]} />
            <meshStandardMaterial color={gold} metalness={0.8} roughness={0.2} />
          </mesh>
          {[-1, 1].map((side) => [-1, 1].map((axle) => (
            <group key={side + ':' + axle} position={[side * 0.21, 0.105, axle * 0.21]} rotation={[0, 0, Math.PI / 2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.105, 0.105, 0.09, 18]} />
                <meshStandardMaterial color="#101722" roughness={0.72} />
              </mesh>
              <mesh position={[0, 0, 0.047]}>
                <cylinderGeometry args={[0.047, 0.047, 0.012, 16]} />
                <meshStandardMaterial color={gold} metalness={0.9} roughness={0.18} />
              </mesh>
            </group>
          )))}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.115, 0.18, 0.355]}>
              <sphereGeometry args={[0.035, 12, 12]} />
              <meshStandardMaterial color="#fff0b4" emissive="#ffc75b" emissiveIntensity={0.8} />
            </mesh>
          ))}
          <mesh position={[0, 0.225, -0.31]} castShadow>
            <boxGeometry args={[0.31, 0.045, 0.07]} />
            <meshStandardMaterial color={gold} metalness={0.82} roughness={0.2} />
          </mesh>
        </group>
      );

    case 'scottie_dog':
      return (
        <group>
          <mesh position={[0, 0.205, -0.02]} scale={[0.19, 0.18, 0.32]} castShadow>
            <sphereGeometry args={[1, 24, 18]} />
            <meshPhysicalMaterial color={color} {...enamel} />
          </mesh>
          <mesh position={[0, 0.34, 0.2]} scale={[0.17, 0.16, 0.18]} castShadow>
            <sphereGeometry args={[1, 24, 18]} />
            <meshPhysicalMaterial color={color} {...enamel} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.105, 0.43, 0.15]} rotation={[0, 0, side * -0.28]} castShadow>
              <coneGeometry args={[0.075, 0.19, 8]} />
              <meshPhysicalMaterial color={color} {...enamel} />
            </mesh>
          ))}
          <mesh position={[0, 0.32, 0.355]} scale={[0.085, 0.07, 0.085]}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial color="#e8d5b8" roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.355, 0.425]}>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshStandardMaterial color="#111827" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.105, 0.095, 0.04]} castShadow>
              <cylinderGeometry args={[0.055, 0.065, 0.18, 10]} />
              <meshPhysicalMaterial color={color} {...enamel} />
            </mesh>
          ))}
          <mesh position={[0, 0.24, -0.34]} rotation={[Math.PI / 3, 0, 0]}>
            <coneGeometry args={[0.055, 0.2, 8]} />
            <meshPhysicalMaterial color={color} {...enamel} />
          </mesh>
          <mesh position={[0, 0.31, 0.19]}>
            <torusGeometry args={[0.16, 0.025, 8, 24]} />
            <meshStandardMaterial color={gold} metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      );

    case 'yacht':
    default:
      return (
        <group>
          <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.18, 0.36, 0.72, 10]} />
            <meshPhysicalMaterial color="#172c45" metalness={0.72} roughness={0.18} clearcoat={1} />
          </mesh>
          <mesh position={[0, 0.19, -0.07]} castShadow>
            <boxGeometry args={[0.22, 0.18, 0.26]} />
            <meshPhysicalMaterial color={color} {...enamel} />
          </mesh>
          <mesh position={[0, 0.31, -0.07]}>
            <boxGeometry args={[0.15, 0.035, 0.17]} />
            <meshStandardMaterial color="#bde7f7" metalness={0.38} roughness={0.12} />
          </mesh>
          <mesh position={[0, 0.44, -0.04]} castShadow>
            <cylinderGeometry args={[0.018, 0.022, 0.72, 10]} />
            <meshStandardMaterial color={gold} metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.56, 0.07]} rotation={[0, 0, -0.08]} castShadow>
            <coneGeometry args={[0.25, 0.48, 3]} />
            <meshPhysicalMaterial color="#f3ead2" roughness={0.38} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.43, -0.13]} rotation={[0, Math.PI, 0]} castShadow>
            <coneGeometry args={[0.16, 0.32, 3]} />
            <meshPhysicalMaterial color={color} roughness={0.28} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.035, 0]}>
            <boxGeometry args={[0.44, 0.025, 0.8]} />
            <meshStandardMaterial color={gold} metalness={0.82} roughness={0.2} />
          </mesh>
        </group>
      );
  }
});

const PlayerTokens = React.memo(function PlayerTokens({ quality, reducedMotion, visible }: {
  quality: string; reducedMotion: boolean; visible: boolean;
}) {
  const players = useGameStore((s) => s.players);
  const events = usePresentationEvents();
  const geometry = useMemo<TokenEffectGeometry>(() => ({
    identity: new THREE.RingGeometry(.27, TOKEN_RING_OUTER_RADIUS, 32),
    ripple: new THREE.RingGeometry(.88, 1, 24),
    trail: new THREE.OctahedronGeometry(1, 0),
  }), []);
  useEffect(() => () => Object.values(geometry).forEach(shape => shape.dispose()), [geometry]);
  return (
    <>
      {/* Player Tokens */}
      {players.map((player, index) => {
        const elimination = player.isBankrupt && !reducedMotion
          ? events.find(event => event.kind === 'bankrupt' && event.playerId === player.id)
          : undefined;
        if (player.isBankrupt && !elimination) return null;
        const asset = royalTokenAsset(player.token);
        const fallback = <TokenMesh token={player.token} color={player.color} />;
        return (
          <AnimatedToken key={player.id} player={player} index={index} reduced={reducedMotion} visible={visible}
            trails={quality !== 'low' && !reducedMotion} eliminatedAt={elimination?.createdAt} geometry={geometry}>
            {asset ? <RoyalToken asset={asset} fallback={fallback} shadows={quality !== 'low'} /> : fallback}
          </AnimatedToken>
        );
      })}
    </>
  );
});

const HOUSE_WINDOWS = [-.085, .085].map(x => new THREE.Matrix4().makeTranslation(x, .055, .15));
const HOTEL_WINDOWS = [-.19, .19].map(x => new THREE.Matrix4().makeTranslation(x, .04, .218));

function BuildingWindows({ geometry, material, matrices }: {
  geometry: THREE.BoxGeometry; material: THREE.MeshStandardMaterial; matrices: readonly THREE.Matrix4[];
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const windows = mesh.current!;
    matrices.forEach((matrix, index) => windows.setMatrixAt(index, matrix));
    windows.instanceMatrix.needsUpdate = true;
    windows.computeBoundingSphere();
  }, [matrices]);
  return <instancedMesh ref={mesh} args={[geometry, material, matrices.length]} matrixAutoUpdate={false} />;
}

function ClassicBuildings({ reduced }: { reduced: boolean }) {
  const properties = useGameStore(s => s.properties);
  const events = usePresentationEvents();
  const hovered = useGameStore(s => s.hoveredSpaceId);
  const selected = useGameStore(s => s.selectedSpaceId);
  const invalidateShadow = useInvalidateBoardShadow();
  useLayoutEffect(() => {
    invalidateShadow();
    return invalidateShadow;
  }, [properties, hovered, selected, invalidateShadow]);
  const windows = useMemo(() => ({
    house: { geometry: new THREE.BoxGeometry(.055, .07, .018),
      material: new THREE.MeshStandardMaterial({ color: '#9bd7ea', emissive: '#5ab5dd', emissiveIntensity: .45 }) },
    hotel: { geometry: new THREE.BoxGeometry(.09, .12, .018),
      material: new THREE.MeshStandardMaterial({ color: '#bce8f5', emissive: '#7fc9e8', emissiveIntensity: .55 }) },
  }), []);
  useEffect(() => () => {
    for (const { geometry, material } of Object.values(windows)) {
      geometry.dispose();
      material.dispose();
    }
  }, [windows]);

  return (
    <>
      {BOARD_SPACES.map((space) => {
        const prop = properties[space.id];
        if (!prop || prop.houses <= 0) return null;
        const tf = getSpaceTransform(space.id);
        const roof = districtRoofColor(space.colorGroup as District);
        const construction = events.find(event => event.kind === 'build' && event.spaceId === space.id &&
          event.buildingCount === prop.houses && (event.amount ?? 0) > 0 && events.some(receipt =>
            receipt.spaceId === space.id && receipt.createdAt === event.createdAt && receipt.cash?.category === 'construction'));

        return (
          <group
            key={`bld-${space.id}`}
            name={`buildings-${space.id}`}
            position={[tf.position[0], tileActorHeight(space.id,hovered,selected)+.025, tf.position[2]]}
            rotation={[0, tf.rotationY, 0]}
          >
            {prop.houses === 5 ? (
              <PopInGroup reduced={reduced} event={construction} position={[0, 0.19, -tf.depth / 2 + 0.34]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[0.58, 0.38, 0.42]} />
                  <meshPhysicalMaterial color="#f1dbb8" metalness={0.1} roughness={0.46} clearcoat={0.4} />
                </mesh>
                <mesh position={[0, -0.065, 0.214]}>
                  <boxGeometry args={[0.18, 0.23, 0.025]} />
                  <meshStandardMaterial color="#f1d89b" emissive="#c28b45" emissiveIntensity={0.22} />
                </mesh>
                <mesh position={[0, -0.085, 0.235]}>
                  <boxGeometry args={[0.065, 0.19, 0.012]} />
                  <meshStandardMaterial color="#5c2432" roughness={0.35} />
                </mesh>
                <BuildingWindows {...windows.hotel} matrices={HOTEL_WINDOWS} />
                <mesh position={[0, 0.205, 0]}>
                  <boxGeometry args={[0.64, 0.045, 0.48]} />
                  <meshStandardMaterial color="#e9c36d" metalness={0.86} roughness={0.2} />
                </mesh>
                <mesh position={[0, 0.325, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                  <coneGeometry args={[0.42, 0.2, 4]} />
                  <meshPhysicalMaterial color={roof} metalness={0.26} roughness={0.37} />
                </mesh>
                <mesh position={[0, .43, 0]} rotation={[0, Math.PI / 4, 0]}>
                  <octahedronGeometry args={[.069]} /><meshStandardMaterial color="#efc16c" />
                </mesh>
              </PopInGroup>
            ) : (
              Array.from({ length: prop.houses }).map((_, hIdx) => {
                const spacing = 0.38;
                const startX = -((prop.houses - 1) * spacing) / 2;
                return (
                  <PopInGroup reduced={reduced}
                    event={hIdx >= prop.houses - (construction?.amount ?? 0) ? construction : undefined}
                    key={hIdx}
                    position={[startX + hIdx * spacing, 0.13, -tf.depth / 2 + 0.34]}
                  >
                    <mesh castShadow receiveShadow>
                      <boxGeometry args={[0.28, 0.25, 0.28]} />
                      <meshPhysicalMaterial color="#e9dfc6" roughness={0.3} metalness={0.08} clearcoat={0.7} />
                    </mesh>
                    <mesh position={[0, 0.035, 0.145]}>
                      <boxGeometry args={[0.065, 0.15, 0.018]} />
                      <meshStandardMaterial color="#64452f" roughness={0.48} />
                    </mesh>
                    <BuildingWindows {...windows.house} matrices={HOUSE_WINDOWS} />
                    <mesh position={[0, 0.19, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                      <coneGeometry args={[0.23, 0.2, 4]} />
                      <meshPhysicalMaterial color={roof} metalness={0.22} roughness={0.42} clearcoat={0.4} />
                    </mesh>
                    <mesh position={[0, 0.085, 0.16]}>
                      <boxGeometry args={[0.31, 0.035, 0.025]} />
                      <meshStandardMaterial color="#e9c36d" metalness={0.75} roughness={0.24} />
                    </mesh>
                  </PopInGroup>
                );
              })
            )}
          </group>
        );
      })}
    </>
  );
}

export const TokensAndBuildings: React.FC<{ quality?: string }> = ({ quality = 'balanced' }) => {
  const arcade = useGameStore(s => s.ruleset === 'arcade');
  const { reducedMotion, visible } = useMotionPreferences();
  return <group>
    <PlayerTokens quality={quality} reducedMotion={reducedMotion} visible={visible} />
    {arcade ? <ArcadePropertyLots quality={quality} reduced={reducedMotion} visible={visible} />
      : <ClassicBuildings reduced={reducedMotion} />}
  </group>;
};
