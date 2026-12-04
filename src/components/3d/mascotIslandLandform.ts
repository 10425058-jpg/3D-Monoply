import * as THREE from 'three';
import { basinY, islandDeckY, islandShore, outletBench, type MascotIsland } from './mascotIslandPlan';
import type { IslandAdd } from './playerIslandGeometry';

const gold = '#e1a64c', bright = '#ffe1a1', shadowGold = '#aa7137';
const marble = '#faf0de', limestone = '#e6c9a7', shade = '#ba9c8b';
type Point = [number, number];
type Band = [y: number, scale: number, color: string, inset?: number];

const polar = (angle: number, radius: number): Point => [Math.sin(angle) * radius, Math.cos(angle) * radius];

function panel(steps: number, courses: number, point: (step: number, course: number) => [number, number, number, string]) {
  const positions: number[] = [], tones: number[] = [], indices: number[] = [];
  const color = new THREE.Color();
  for (let course = 0; course < courses; course++) for (let step = 0; step <= steps; step++) {
    const [x, y, z, tint] = point(step / steps, course);
    positions.push(x, y, z);
    tones.push(...color.set(tint).toArray());
    if (step && course) {
      const lower = course * (steps + 1) + step - 1, upper = lower - steps - 1;
      indices.push(upper, lower, upper + 1, upper + 1, lower, lower + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function courses(bands: readonly Band[], sample: (angle: number, band: number) => Point, steps: number, caps: boolean) {
  const geometry = panel(steps, bands.length, (t, ring) => {
    const [x, z] = sample(t * Math.PI * 2, ring);
    return [x, bands[ring][0], z, bands[ring][2]];
  });
  if (!caps) return geometry;
  const points = Array.from(geometry.getAttribute('position').array);
  const tones = Array.from(geometry.getAttribute('color').array);
  const indices = Array.from(geometry.getIndex()!.array);
  const tint = new THREE.Color();
  for (const ring of [0, bands.length - 1]) {
    const start = points.length / 3;
    const offset = ring * (steps + 1);
    // Duplicate the perimeters so the floors carry clean vertical normals.
    points.push(...points.slice(offset * 3, (offset + steps) * 3));
    tones.push(...tones.slice(offset * 3, (offset + steps) * 3));
    const [x, z] = sample(0, ring);
    const [otherX, otherZ] = sample(Math.PI, ring);
    points.push((x + otherX) / 2, bands[ring][0], (z + otherZ) / 2);
    tones.push(...tint.set(bands[ring][2]).toArray());
    for (let step = 0; step < steps; step++) {
      const a = start + step, b = start + (step + 1) % steps;
      if (ring === 0) indices.push(start + steps, a, b);
      else indices.push(start + steps, b, a);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  geometry.setIndex(indices);
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
  return geometry;
}

function shoreBand(island: MascotIsland, layers: readonly Band[], caps = true) {
  return courses(layers, (angle, ring) => polar(angle, islandShore(island, angle) * layers[ring][1]), 52, caps);
}

function courtInlays(add: IslandAdd, island: MascotIsland) {
  const garden = island.seat === 1;
  const stoneEdge = garden ? '#ccb691' : '#e8d1af';
  const borders = [[1.701, 1.717, stoneEdge], [1.976, 1.995, '#c5a16a'], [2.035, 2.047, stoneEdge]] as const;
  for (const [inside, outside, color] of borders) {
    add('painted', panel(54, 2, (t, band) => {
      const [x, z] = polar(t * Math.PI * 2, band ? outside : inside);
      return [x, islandDeckY + .003, z * .939, color];
    }));
  }
  // The crescent wraps the moon gate, keeping the forecourt clear for the mint and plaque.
  const edges = garden ? [[.46 * Math.PI, 1.60 * Math.PI]]
    : [[-.82 * Math.PI, -.465 * Math.PI], [.477 * Math.PI, .867 * Math.PI]];
  const widths = garden ? [1.12, .66, .14] : [.69, .40, .18];
  for (const [start, end] of edges) {
    add('painted', panel(21, 3, (t, band) => {
      const angle = THREE.MathUtils.lerp(start, end, t);
      const rim = islandShore(island, angle);
      const span = Math.sin(t * Math.PI) ** .68;
      const [x, z] = polar(angle, rim - .26 + .059 * span - widths[band] * span);
      return [x, islandDeckY + .009, z, [island.turf, island.turf, '#5d8440'][band]];
    }));
  }
}

function cliff(island: MascotIsland) {
  const [rim, side, base] = island.rock;
  const [kx, kz, bottom] = island.keel;
  const rings: Band[] = [
    [-.28, .971, rim], [-.53, .976, side, .9], [-.755, .956, rim, 1],
    [-1.02, .924, side, .4], [-1.16, .898, base, .05], [-1.33, .861, rim],
    [-1.77, .743, side], [-2.12, .665, base], [-2.27, .589, side],
    [-2.77, .407, base], [bottom + .24, .204, side], [bottom, .068, base],
  ];
  const solid = courses(rings, (angle, ring) => {
    const [y, scale, , inset = 0] = rings[ring];
    const r = islandShore(island, angle);
    const cut = island.spillways.reduce((depth, outlet) => {
      const offset = Math.abs(Math.atan2(Math.sin(angle - outlet.angle), Math.cos(angle - outlet.angle)));
      return Math.max(depth, 1 - THREE.MathUtils.smoothstep(offset, outlet.width / r * .71, outlet.width / r + .13));
    }, 0);
    const strata = scale * (.032 * Math.sin(angle * 7 + island.seat) + .030 * Math.cos(angle * 3 - y * .6));
    const [x, z] = polar(angle, r * (scale + strata) - inset * cut * .46);
    const drift = ((-.28 - y) / (-.28 - bottom)) ** 1.21;
    return [x + kx * drift, z + kz * drift];
  }, 32, true);
  // Break the mineral strata into broad, connected facets.
  const facets = solid.toNonIndexed();
  solid.dispose();
  facets.computeVertexNormals();
  return facets;
}

function arcade(add: IslandAdd, island: MascotIsland) {
  const bays = island.seat === 0 ? 8 : 10;
  const sweep = 2 * Math.PI / bays;
  const rise = island.seat === 3 ? .43 : .36;
  for (let bay = 0; bay < bays; bay++) {
    const near = (bay - .5) * sweep;
    const outside = (t: number, scale: number) => polar(near + sweep * t, islandShore(island, near + sweep * t) * scale);
    const archY = (t: number) => -.858 + rise * Math.sin(t * Math.PI);
    add('painted', panel(10, 3, (t, band) => {
      const [x, z] = outside(t, [.998, 1.002, .998][band]);
      return [x, [-.235, archY(t) + .060, archY(t) - .014][band], z, [island.stone, limestone, shade][band]];
    }));
    add('metal', panel(10, 3, (t, band) => {
      const [x, z] = outside(t, [1.002, 1.013, 1.006][band]);
      return [x, archY(t) + [.069, .035, -.015][band], z, [shadowGold, bright, gold][band]];
    }));
    const [x, z] = outside(0, .979);
    add('painted', new THREE.CylinderGeometry(.097, .083, .64, 8), island.stone, [x, -.625, z]);
    add('metal', new THREE.CylinderGeometry(.117, .101, .069, 8), gold, [x, -.938, z]);
    const [footX, footZ] = outside(0, .959);
    add('metal', new THREE.OctahedronGeometry(.106), gold, [footX, -1.052, footZ], [.72, 1.12, .75]);
  }
}

function ellipse(angle: number, center: number, width: number, depth: number, parameter: number): Point {
  const x = width * Math.sin(parameter), z = center + depth * Math.cos(parameter);
  return [x * Math.cos(angle) + z * Math.sin(angle), z * Math.cos(angle) - x * Math.sin(angle)];
}

function ledge(add: IslandAdd, island: MascotIsland, angle: number, center: number, width: number, depth: number, y: number) {
  const layers: Band[] = [
    [y, 1, marble], [y - .048, 1.041, island.stone], [y - .126, 1.039, limestone],
    [y - .223, .938, island.stone], [y - .357, .745, shade], [y - .447, .565, island.rock[1]],
  ];
  const shape = (u: number, ring: number) => ellipse(angle, center, width * layers[ring][1], depth * layers[ring][1], u);
  add('painted', courses(layers, shape, 28, true));
  const bands: Band[] = [[y - .054, 1.045, bright], [y - .087, 1.052, gold], [y - .113, 1.042, shadowGold]];
  add('metal', courses(bands, (u, ring) => ellipse(angle, center, width * bands[ring][1], depth * bands[ring][1], u), 28, false));
}

function pool(add: IslandAdd, island: MascotIsland, outlet: MascotIsland['spillways'][number]) {
  const { angle, center, width, depth, rim } = outletBench(island, outlet);
  ledge(add, island, angle, center, width, depth, basinY - .039);
  const fill: Band[] = [[basinY, .954, '#3aa8c0'], [basinY - .019, .954, '#2285a0']];
  add('light', courses(fill, (u, ring) => ellipse(angle, center, width * fill[ring][1], depth * fill[ring][1], u), 26, true));

  // The end of the coping is open at the edge where the water spills.
  const cut = .59;
  const bank = (t: number, scale: number) => ellipse(angle, center, width * scale, depth * scale, cut + t * (2 * Math.PI - 2 * cut));
  add('painted', panel(24, 4, (t, band) => {
    const [x, z] = bank(t, [1.010, .995, .930, .924][band]);
    return [x, basinY + [-.048, .048, .048, -.006][band], z, [limestone, marble, island.stone, shade][band]];
  }));
  add('metal', panel(24, 2, (t, band) => {
    const [x, z] = bank(t, band === 0 ? 1.014 : .994);
    return [x, basinY + (band ? .043 : .024), z, band ? bright : gold];
  }));

  const [x, z] = polar(angle, rim - .13);
  // A lip and two guide blocks give the water a visible origin in the upper stone apron.
  add('painted', new THREE.BoxGeometry(width * 1.03, .082, .39), marble, [x, -.175, z], undefined, [0, angle, 0]);
  for (const side of [-1, 1]) {
    const span = width * .52 * side;
    const [dx, dz] = [Math.cos(angle) * span, -Math.sin(angle) * span];
    add('painted', new THREE.BoxGeometry(.082, .079, .29), island.stone, [x + dx, -.109, z + dz], undefined, [0, angle, 0]);
    add('metal', new THREE.BoxGeometry(.084, .022, .28), gold, [x + dx, -.066, z + dz], undefined, [0, angle, 0]);
  }
}

export function addMascotLandform(add: IslandAdd, island: MascotIsland) {
  add('painted', cliff(island));
  add('painted', shoreBand(island, [
    [islandDeckY, .988, island.stone], [-.025, 1.004, marble], [-.083, 1.013, limestone],
    [-.136, 1.009, island.stone], [-.245, 1, limestone], [-.363, .982, island.stone], [-.538, .916, shade],
  ]));
  add('metal', shoreBand(island, [[-.041, 1.009, bright], [-.077, 1.017, gold], [-.114, 1.012, shadowGold]], false));
  add('metal', shoreBand(island, [[-.191, 1.011, bright], [-.216, 1.014, gold], [-.240, 1.004, shadowGold]], false));
  courtInlays(add, island);
  arcade(add, island);

  if (island.seat !== 1) ledge(add, island, 0, 2.67, island.seat === 2 ? 1.27 : 1.01, .52, -.36);
  for (const outlet of island.spillways) pool(add, island, outlet);
}
