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
    spillways: [{ angle: radians(66), width: .58, depth: .45, drop: 2.33 }],
  },
  { // The Qilin garden bends toward the wider banks of its basin.
    seat: 1, shore: [2.93, 2.87, 2.93, 2.98, 2.96, 2.68, 2.65, 2.85, 3.06, 2.91, 3.10, 3.13, 2.96, 2.86, 3.03, 3.05],
    stone: '#f6e8cf', turf: '#76a548', rock: ['#b19ab0', '#8e7998', '#62527a'], keel: [-.37, -.11, -3.45],
    spillways: [{ angle: radians(-46), width: .72, depth: .51, drop: 2.47 }],
  },
  { // Carriage court with a broad arrival apron and rounded side loggias.
    seat: 2, shore: [2.76, 3.01, 2.82, 2.94, 3.00, 2.84, 2.68, 2.74, 2.8, 2.74, 2.69, 2.84, 3.10, 2.97, 2.99, 3.02],
    stone: '#fff0d6', turf: '#84ab4d', rock: ['#b2a0b9', '#8e7c9c', '#615176'], keel: [.12, .23, -3.42],
    spillways: [{ angle: radians(31), width: .53, depth: .48, drop: 2.13 }],
  },
  { // Pegasus uses two lateral wings and a narrower rear shrine court.
    seat: 3, shore: [2.73, 2.73, 2.80, 3.09, 3.11, 2.83, 2.66, 2.78, 2.88, 2.78, 2.66, 2.83, 3.11, 3.13, 2.99, 2.78],
    stone: '#f4e9d6', turf: '#8aab57', rock: ['#b8a7c9', '#927fa6', '#6a5885'], keel: [0, .34, -3.57],
    spillways: [{ angle: radians(-76), width: .50, depth: .41, drop: 2.38 },
      { angle: radians(77), width: .50, depth: .41, drop: 2.38 }],
  },
];

export const islandDeckY = .018;
export const basinY = -.635;

export function islandShore(island: MascotIsland, angle: number) {
  const count = island.shore.length;
  const step = MathUtils.euclideanModulo(angle * count / (2 * Math.PI), count);
  const index = Math.floor(step), t = step - index;
  const a = island.shore[(index + count - 1) % count], b = island.shore[index];
  const c = island.shore[(index + 1) % count], d = island.shore[(index + 2) % count];
  const outline = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) - a + d)));
  const [x, z] = PLAYER_ISLANDS[island.seat].direction;
  const towardBoard = Math.atan2(-x, -z);
  const gap = Math.abs(MathUtils.euclideanModulo(angle - towardBoard + Math.PI, 2 * Math.PI) - Math.PI);
  // Seat the chain plate in the stone rebate at its fixed position.
  return MathUtils.lerp(2.884, outline, MathUtils.smoothstep(gap, .065, .29));
}

export function outletBench(island: MascotIsland, outlet: Spillway) {
  const rim = islandShore(island, outlet.angle);
  return { ...outlet, rim, center: rim - outlet.depth * .56 };
}
