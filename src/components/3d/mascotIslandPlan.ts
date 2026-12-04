import { MathUtils } from 'three';
import { PLAYER_ISLANDS } from './playerIslandLayout';

type Spillway = { angle: number; width: number; depth: number; drop: number };

export type MascotIsland = {
  seat: number;
  shore: readonly number[];
  stone: string;
  turf: string;
  rock: readonly [string, string, string];
  keel: readonly [number, number, number];
  spillways: readonly Spillway[];
};

const radians = (degrees: number) => degrees * Math.PI / 180;
export const mascotIslands: readonly MascotIsland[] = [
  { // Griffin's shield has broad shoulders and a tapered forward bastion.
    seat: 0, shore: [3.09, 2.87, 2.77, 2.98, 3.02, 3.06, 3.04, 2.82, 2.82, 2.82, 3.08, 2.94, 2.96, 2.91, 2.93, 2.94],
    stone: '#f2dfbe', turf: '#7c9c42', rock: ['#a490a9', '#84738e', '#584c70'], keel: [.19, .28, -3.67],
    spillways: [{ angle: radians(68), width: .62, depth: .44, drop: 2.18 },
      { angle: radians(-47), width: .41, depth: .37, drop: 1.9 }],
  },
  { // The Qilin garden bends toward the wider banks of its basin.
    seat: 1, shore: [2.93, 2.87, 2.93, 2.98, 2.96, 2.68, 2.65, 2.85, 3.06, 2.91, 3.10, 3.13, 2.96, 2.86, 3.03, 3.05],
    stone: '#f6e8cf', turf: '#76a548', rock: ['#b19ab0', '#8e7998', '#62527a'], keel: [-.37, -.11, -3.45],
    spillways: [{ angle: radians(-46), width: .68, depth: .48, drop: 2.40 },
      { angle: radians(111), width: .57, depth: .42, drop: 1.96 }],
  },
  { // Carriage court with a broad arrival apron and rounded side loggias.
    seat: 2, shore: [2.76, 3.01, 2.82, 2.94, 3.00, 2.84, 2.68, 2.74, 2.8, 2.74, 2.69, 2.84, 3.10, 2.97, 2.99, 3.02],
    stone: '#fff0d6', turf: '#84ab4d', rock: ['#b2a0b9', '#8e7c9c', '#615176'], keel: [.12, .23, -3.42],
    spillways: [{ angle: radians(33), width: .54, depth: .44, drop: 2.04 },
      { angle: radians(-67), width: .48, depth: .38, drop: 2.16 }],
  },
  { // Pegasus uses two lateral wings and a narrower rear shrine court.
    seat: 3, shore: [2.73, 2.73, 2.80, 3.09, 3.11, 2.83, 2.66, 2.78, 2.88, 2.78, 2.66, 2.83, 3.11, 3.13, 2.99, 2.78],
    stone: '#f4e9d6', turf: '#8aab57', rock: ['#b8a7c9', '#927fa6', '#6a5885'], keel: [0, .34, -3.57],
    spillways: [{ angle: radians(-76), width: .50, depth: .41, drop: 2.38 },
      { angle: radians(77), width: .50, depth: .41, drop: 2.38 }],
  },
];

export const islandDeckY = .018;
export const galleryY = .386;
export const promenadeY = -.465;
export const basinY = -.945;
export const gallerySweep = [1.81, 4.385] as const;

export function forecourtAngle(island: MascotIsland) {
  return island.seat === 1 ? .45 : 0;
}

export function shorePoint(angle: number, radius: number): [number, number] {
  return [Math.sin(angle) * radius, Math.cos(angle) * radius];
}

export function angularDistance(a: number, b: number) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

export function dockAngle(island: MascotIsland) {
  const [x, z] = PLAYER_ISLANDS[island.seat].direction;
  return Math.atan2(-x, -z);
}

export function islandShore(island: MascotIsland, angle: number) {
  const count = island.shore.length;
  const step = MathUtils.euclideanModulo(angle * count / (2 * Math.PI), count);
  const index = Math.floor(step), t = step - index;
  const a = island.shore[(index + count - 1) % count], b = island.shore[index];
  const c = island.shore[(index + 1) % count], d = island.shore[(index + 2) % count];
  const outline = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) - a + d)));
  // Seat the chain plate in the stone rebate at its fixed position.
  return MathUtils.lerp(2.884, outline, MathUtils.smoothstep(angularDistance(angle, dockAngle(island)), .065, .29));
}

export function courtRadius(island: MascotIsland, angle: number) {
  const forecourt = 1 - MathUtils.smoothstep(angularDistance(angle, forecourtAngle(island)), .20, .67);
  const dock = MathUtils.smoothstep(angularDistance(angle, dockAngle(island)), .13, .39);
  return islandShore(island, angle) - [.60, .46, .62, .57][island.seat] * forecourt * dock;
}

export function promenadeRadius(island: MascotIsland, angle: number) {
  const front = 1 - MathUtils.smoothstep(angularDistance(angle, 0), .09, .48);
  const shore = islandShore(island, angle);
  return island.seat === 1 ? shore : MathUtils.lerp(shore, 3.151, front);
}

export function galleryInner(angle: number) {
  return 1.887 + .13 * Math.sin(angle) ** 2;
}

export function outletBench(island: MascotIsland, outlet: Spillway) {
  const rim = promenadeRadius(island, outlet.angle);
  const source = courtRadius(island, outlet.angle);
  return { ...outlet, rim, source, center: rim - outlet.depth * .56 };
}
