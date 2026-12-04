import { MathUtils } from 'three';
import { PLAYER_ISLANDS } from './playerIslandLayout';

type Spillway = { angle: number; width: number; depth: number; drop: number; head?: 'court' | 'pond' };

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
    stone: '#f5deba', turf: '#78a040', rock: ['#b09cbb', '#8c769c', '#5e5077'], keel: [.16, .40, -3.83],
    spillways: [{ angle: radians(37), width: .74, depth: .47, drop: 2.40, head: 'court' },
      { angle: radians(-47), width: .49, depth: .37, drop: 2.05 }],
  },
  { // The Qilin garden bends toward the wider banks of its basin.
    seat: 1, shore: [2.93, 2.87, 2.93, 2.98, 2.96, 2.68, 2.65, 2.85, 3.06, 2.91, 3.10, 3.13, 2.96, 2.86, 3.03, 3.05],
    stone: '#f8e7cf', turf: '#78a745', rock: ['#bca2bf', '#947da1', '#68567e'], keel: [-.32, .17, -3.76],
    spillways: [{ angle: radians(-46), width: .67, depth: .48, drop: 2.48 },
      { angle: radians(111), width: .69, depth: .44, drop: 2.26, head: 'pond' }],
  },
  { // Carriage court with a broad arrival apron and rounded side loggias.
    seat: 2, shore: [2.76, 3.01, 2.82, 2.94, 3.00, 2.84, 2.68, 2.74, 2.8, 2.74, 2.69, 2.84, 3.10, 2.97, 2.99, 3.02],
    stone: '#fff0d6', turf: '#81a345', rock: ['#bda3be', '#927c9f', '#65537b'], keel: [.12, .41, -3.78],
    spillways: [{ angle: radians(36), width: .65, depth: .45, drop: 2.49, head: 'court' },
      { angle: radians(-67), width: .55, depth: .38, drop: 2.29 }],
  },
  { // Pegasus uses two lateral wings and a narrower rear shrine court.
    seat: 3, shore: [2.73, 2.73, 2.80, 3.09, 3.11, 2.83, 2.66, 2.78, 2.88, 2.78, 2.66, 2.83, 3.11, 3.13, 2.99, 2.78],
    stone: '#f7e9d3', turf: '#86a950', rock: ['#c2afd1', '#9a84af', '#6f5a8e'], keel: [.09, .48, -3.80],
    spillways: [{ angle: radians(-76), width: .57, depth: .42, drop: 2.42 },
      { angle: radians(77), width: .70, depth: .41, drop: 2.52, head: 'court' }],
  },
];

export const islandDeckY = .018;
export const galleryY = .450;
export const promenadeY = -.465;
export const basinY = -.945;
export function gallerySweep(island: MascotIsland): readonly [number, number] {
  return [island.seat === 1 ? 2.215 : 1.81, 4.385];
}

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
  const forecourt = 1 - MathUtils.smoothstep(angularDistance(angle, forecourtAngle(island)), .36, .73);
  const dock = MathUtils.smoothstep(angularDistance(angle, dockAngle(island)), .13, .39);
  return islandShore(island, angle) - [.74, .51, .75, .68][island.seat] * forecourt * dock;
}

export function promenadeRadius(island: MascotIsland, angle: number) {
  const front = 1 - MathUtils.smoothstep(angularDistance(angle, 0), .09, .48);
  const shore = islandShore(island, angle);
  return island.seat === 1 ? shore : MathUtils.lerp(shore, 3.151, front);
}

export function galleryInner(angle: number) {
  return 1.887 + .13 * Math.sin(angle) ** 2;
}

export function promenadeEdge(island: MascotIsland, angle: number) {
  return promenadeRadius(island, angle) - .41 * Math.max(...island.spillways.map(outlet =>
    1 - MathUtils.smoothstep(angularDistance(angle, outlet.angle), .108, .282)));
}

export function outletBench(island: MascotIsland, outlet: Spillway) {
  const rim = promenadeRadius(island, outlet.angle);
  const source = courtRadius(island, outlet.angle);
  const headY = outlet.head === 'pond' ? .163 : outlet.head === 'court' ? .083 : -.153;
  const headStart = outlet.head === 'pond' ? rim - .680 : Math.max(source - .149, rim - .46);
  return { ...outlet, rim, headY, headStart, center: rim - outlet.depth * .63 };
}
