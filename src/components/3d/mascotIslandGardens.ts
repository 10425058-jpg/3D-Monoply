import * as THREE from 'three';
import { detail, gilt, greens, ivory, lantern, moulding, profile, rail, type Court } from './mascotIslandCraft';
import type { IslandVector } from './mascotIslandDetails';
import {
  angularDistance, courtRadius, forecourtAngle, galleryY, promenadeEdge, promenadeY, shorePoint, type MascotIsland,
} from './mascotIslandPlan';
import { ISLAND_SCALE, islandPosition, PLAYER_ISLANDS } from './playerIslandLayout';
import type { SakuraPlacement } from '../environment/SakuraTree3D';

const colors = [
  ['#fff4d2', '#a5b8f1', '#f4a6ca'],
  ['#ffbee5', '#ead2ff', '#fff3d9'],
  ['#fcaed8', '#fff4e5', '#aabdff'],
  ['#beb9ff', '#ebf4ff', '#f8c8e5'],
] as const;

const trees = [
  [-1.894, -1.333, .306],
  [1.375, -1.899, .292],
  [-1.530, -1.605, .323],
  [-1.719, -1.525, .306],
] as const;
export const mascotBlossomTrees: SakuraPlacement[] = PLAYER_ISLANDS.map(site => {
  const [x, y, z] = islandPosition(site);
  const [dx, dz, scale] = trees[site.seat];
  return {
    id: 'mascot-cherry-' + site.edge,
    position: [x + dx * ISLAND_SCALE, y + galleryY - .013, z + dz * ISLAND_SCALE],
    scale,
  };
});

export function flowerMound(court: Court, at: IslandVector, size: number, palette: readonly string[], seed: number) {
  const [x, y, z] = at;
  const span = size * (1 + .12 * Math.sin(seed));
  court.model.add('round', greens[Math.abs(Math.floor(seed)) % greens.length], [x, y + span * .266, z],
    [span * 1.47, span * .91, span * 1.26]);
  for (let bush = 0; bush < 5; bush++) {
    const theta = seed + bush * 2.399963, distance = span * (.098 + .071 * bush);
    const px = x + distance * Math.cos(theta), pz = z + distance * Math.sin(theta);
    const flower = span * (.46 + .12 * Math.sin(seed * 3 + bush));
    detail(court, 'leaf', greens[bush % greens.length], [px, y + span * .52, pz],
      [span * .57, span * .78, span * .65], [.78, theta, .21]);
    if (bush < 4) detail(court, 'bloom', palette[bush % palette.length], [px, y + span * (.65 - bush * .026), pz],
      [flower, flower * 1.08, flower], [.32, theta, .24 * Math.sin(theta)]);
  }
}

function flowerUrn(court: Court, at: IslandVector, palette: readonly string[], seed: number) {
  const [x, y, z] = at;
  court.model.add('plinth', ivory, [x, y + .059, z], [.233, .135, .221]);
  profile(court, 'metal', gilt, [x, y, z], [[.081, .106], [.093, .126], [.059, .149], [.079, .175],
    [.123, .209], [.137, .273], [.148, .279], [.148, .303], [.111, .311]], undefined, 18);
  flowerMound(court, [x, y + .27, z], .245, palette, seed);
}

function promenadeGarden(court: Court, island: MascotIsland, direction: number) {
  const angle = forecourtAngle(island), palette = colors[island.seat];
  const edge = (t: number, across: number, lift: number): IslandVector => {
    const theta = angle + direction * (.268 + .445 * t);
    const outer = promenadeEdge(island, theta) - .094;
    const span = THREE.MathUtils.clamp(outer - courtRadius(island, theta) - .016, .118, .671);
    const width = span * Math.sin(Math.PI * t) ** .57;
    const [x, z] = shorePoint(theta, outer - width * across);
    return [x, promenadeY + lift, z];
  };
  const outer = Array.from({ length: 14 }, (_, index) => edge(index / 13, 0, .107));
  const inner = Array.from({ length: 14 }, (_, index) => edge(index / 13, 1, .107)).reverse();
  const shape = new THREE.Shape([...outer, ...inner].map(([x, , z]) => new THREE.Vector2(x, -z)));
  court.add('painted', new THREE.ExtrudeGeometry(shape, { depth: .102, bevelEnabled: false, steps: 1 }),
    '#e5c8a7', [0, promenadeY - .006, 0], undefined, [-Math.PI / 2, 0, 0]);
  court.add('painted', new THREE.ShapeGeometry(shape), island.turf,
    [0, promenadeY + .100, 0], undefined, [-Math.PI / 2, 0, 0]);
  moulding(court, 'metal', gilt, outer, .019);
  for (let clump = 0; clump < 11; clump++) {
    const t = (.5 + clump) / 11, across = clump % 2 ? .72 : .37;
    flowerMound(court, edge(t, across, .105), .209 + .038 * Math.sin(clump * 2.61 + direction),
      palette, clump + direction * 2);
  }
  // Separate the steps from the planted end of the promenade without closing the waterfall opening.
  const stops = Array.from({ length: 6 }, (_, index) => edge(.04 + index * .073, -.16, .024));
  const startAngle = angle + direction * .275;
  if (island.spillways.every(spill => angularDistance(startAngle, spill.angle) > .24)) rail(court, stops, .236);
  flowerUrn(court, edge(.151, .72, .020), palette, island.seat + direction);
  const [x, y, z] = edge(.58, .51, .066);
  if (island.spillways.every(spill => angularDistance(angle + direction * .526, spill.angle) > .24)) {
    lantern(court, x, y, z, .58);
  }
}

export function royalGardens(court: Court, island: MascotIsland) {
  for (const direction of [-1, 1]) promenadeGarden(court, island, direction);
  for (const [index, outlet] of island.spillways.entries()) {
    for (const side of [-1, 1]) {
      const theta = outlet.angle + side * (.273 + .024 * index);
      const rim = promenadeEdge(island, theta);
      const path = Array.from({ length: 8 }, (_, step) => {
        const t = step / 7, a = theta + .045 * Math.sin(t * 4 + side * .5);
        const [x, z] = shorePoint(a, rim - .108 + Math.min(t * .55, .173));
        return [x, promenadeY + .040 - t * (side > 0 ? 1.385 : .962), z] as IslandVector;
      });
      const [x, y, z] = path[0];
      flowerMound(court, [x, y - .14, z], .169, colors[island.seat], index * 1.79 + side);
      moulding(court, 'painted', '#537f39', path, .015);
      for (const [step, [x, y, z]] of path.entries()) {
        const tip = 1 - step * .058;
        for (const spread of [-1, 1]) detail(court, 'leaf', greens[(step + index + (spread > 0 ? 1 : 0)) % greens.length],
          [x + spread * .061 * Math.cos(theta), y + .04, z - spread * .061 * Math.sin(theta)],
          [.177 * tip, .227 * tip, .127], [.36, theta, spread * .77]);
      }
    }
  }
}
