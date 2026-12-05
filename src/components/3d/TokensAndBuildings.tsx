import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AnimatedToken, type TokenEffectGeometry } from './AnimatedToken';
import { RoyalToken } from './RoyalToken';
import { ArcadePropertyLots } from './ArcadePropertyLots';
import { ClassicBuildings } from './ClassicBuildings';
import { useMotionPreferences } from '../../presentation/useMotionPreferences';
import { usePresentationEvents } from '../../presentation/PresentationProvider';
import * as THREE from 'three';
import { useSceneState as useGameStore } from '../../presentation/SceneStore';
import { royalTokenAsset } from '../../data/royalTokenAssets';
import { TokenType } from '../../types/game';
import { TOKEN_RING_OUTER_RADIUS } from '../../presentation/animationMath';
import { useInvalidateBoardShadow } from './BoardShadowLight';
import { ContactOcclusion, type Contact } from './ContactOcclusion';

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
  const contacts = useRef<THREE.InstancedMesh>(null);
  const contactSlots = useMemo(() => Array.from({ length: players.length }, (): Contact => [0, 0, 0, 0, 0]), [players.length]);
  const geometry = useMemo<TokenEffectGeometry>(() => ({
    identity: new THREE.RingGeometry(.27, TOKEN_RING_OUTER_RADIUS, 32),
    ripple: new THREE.RingGeometry(.88, 1, 24),
    trail: new THREE.OctahedronGeometry(1, 0),
  }), []);
  useEffect(() => () => Object.values(geometry).forEach(shape => shape.dispose()), [geometry]);
  return (
    <>
      {contactSlots.length > 0 && <ContactOcclusion contacts={contactSlots} dynamic={contacts} />}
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
            trails={quality !== 'low' && !reducedMotion} eliminatedAt={elimination?.createdAt} geometry={geometry} contacts={contacts}>
            {asset ? <RoyalToken asset={asset} fallback={fallback} shadows={quality !== 'low'} /> : fallback}
          </AnimatedToken>
        );
      })}
    </>
  );
});

export const TokensAndBuildings: React.FC<{ quality?: string }> = ({ quality = 'balanced' }) => {
  const arcade = useGameStore(s => s.ruleset === 'arcade');
  const { reducedMotion, visible } = useMotionPreferences();
  return <group>
    <PlayerTokens quality={quality} reducedMotion={reducedMotion} visible={visible} />
    {arcade ? <ArcadePropertyLots quality={quality} reduced={reducedMotion} visible={visible} />
      : <ClassicBuildings reduced={reducedMotion} />}
  </group>;
};
