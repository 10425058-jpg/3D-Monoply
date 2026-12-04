import * as THREE from 'three';
import {
  angularDistance, basinY, courtRadius, galleryInner, gallerySweep, galleryY, islandDeckY, islandShore,
  outletBench, promenadeRadius, promenadeY, shorePoint, type MascotIsland,
} from './mascotIslandPlan';
import type { IslandAdd } from './playerIslandGeometry';

const ivory = '#fff0d9', limestone = '#e6c8a7', shade = '#ad8e83';
const gold = '#d89c48', highlight = '#ffe4ab';
type Point = [number, number];
type Sample = [x: number, y: number, z: number, color: string];
type Band = [y: number, scale: number, color: string];

function panel(steps: number, rows: number, point: (t: number, row: number) => Sample) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new THREE.Color();
  for (let row = 0; row < rows; row++) for (let step = 0; step <= steps; step++) {
    const [x, y, z, color] = point(step / steps, row);
    positions.push(x, y, z);
    colors.push(...tint.set(color).toArray());
    if (row && step) {
      const lower = row * (steps + 1) + step - 1, upper = lower - steps - 1;
      indices.push(upper, lower, upper + 1, upper + 1, lower, lower + 1);
    }
  }
  return mesh(positions, colors, indices);
}

function mesh(positions: number[], colors: number[], indices: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function courses(bands: readonly Band[], sample: (angle: number, row: number) => Point, steps = 56, caps = true) {
  const side = panel(steps, bands.length, (t, row) => {
    const [x, z] = sample(t * Math.PI * 2, row);
    return [x, bands[row][0], z, bands[row][2]];
  });
  if (!caps) return side;
  const positions = [...side.getAttribute('position').array], colors = [...side.getAttribute('color').array];
  const indices = [...side.getIndex()!.array];
  const tint = new THREE.Color();
  for (const row of [0, bands.length - 1]) {
    const offset = row * (steps + 1), first = positions.length / 3;
    positions.push(...positions.slice(offset * 3, (offset + steps) * 3));
    colors.push(...colors.slice(offset * 3, (offset + steps) * 3));
    const [ax, az] = sample(0, row), [bx, bz] = sample(Math.PI, row);
    positions.push((ax + bx) / 2, bands[row][0], (az + bz) / 2);
    colors.push(...tint.set(bands[row][2]).toArray());
    for (let step = 0; step < steps; step++) {
      const a = first + step, b = first + (step + 1) % steps;
      if (row === 0) indices.push(first + steps, a, b);
      else indices.push(first + steps, b, a);
    }
  }
  side.dispose();
  return mesh(positions, colors, indices);
}

function strata(island: MascotIsland) {
  const [upper, middle, bottom] = island.rock;
  const [dx, dz, keel] = island.keel;
  const rings: Band[] = [
    [-.54, .91, upper], [-.942, .86, middle], [-1.23, .84, upper],
    [-1.49, .884, middle], [-1.69, .849, upper], [-1.99, .801, middle],
    [-2.23, .681, bottom], [-2.38, .604, middle], [-2.71, .460, middle],
    [-2.94, .294, bottom], [keel + .28, .162, middle], [keel, .047, bottom],
  ];
  const geometry = courses(rings, (theta, ring) => {
    const [y, scale] = rings[ring];
    const pitch = theta + .035 * Math.sin(ring * 1.16 + theta * 6);
    const folded = .051 * Math.cos(theta * 5 + island.seat) + .036 * Math.sin(theta * 8 - ring * .64);
    const [x, z] = shorePoint(pitch, islandShore(island, theta) * (scale + folded * scale));
    const drift = ((-.54 - y) / (-.54 - keel)) ** 1.25;
    return [x + dx * drift, z + dz * drift];
  }, 32);
  const facets = geometry.toNonIndexed();
  geometry.dispose();
  facets.computeVertexNormals();
  return facets;
}

function arcade(add: IslandAdd, island: MascotIsland, radius: (theta: number) => number) {
  const bays = [10, 11, 10, 12][island.seat], sweep = 2 * Math.PI / bays;
  for (let bay = 0; bay < bays; bay++) {
    const start = (bay - .5) * sweep;
    const outline = (t: number, inset: number) => {
      const theta = start + t * sweep;
      return shorePoint(theta, radius(theta) + inset);
    };
    const arch = (t: number) => -1.392 + .609 * Math.sin(t * Math.PI) ** .81;
    add('painted', panel(11, 4, (t, row) => {
      const [x, z] = outline(t, [-.036, -.007, -.009, -.179][row]);
      return [x, [-.535, arch(t) + .070, arch(t), arch(t) - .008][row], z,
        [ivory, island.stone, limestone, shade][row]];
    }));
    add('metal', panel(11, 3, (t, row) => {
      const [x, z] = outline(t, [-.011, .008, -.008][row]);
      return [x, arch(t) + [.086, .056, .016][row], z, [gold, highlight, gold][row]];
    }));
    for (const t of [.18, .34, .66, .82]) {
      const theta = start + t * sweep;
      const [x, z] = outline(t, -.004);
      add('painted', new THREE.BoxGeometry(.011, .132, .023), '#bc9b82', [x, arch(t) + .135, z],
        undefined, [0, theta, (t - .5) * -1.28]);
    }
    const [x, z] = outline(0, -.094);
    add('painted', new THREE.CylinderGeometry(.096, .101, .814, 8), island.stone, [x, -.965, z]);
    for (const y of [-.589, -1.325]) {
      add('painted', new THREE.BoxGeometry(.222, .085, .192), ivory, [x, y, z], undefined, [0, start, 0]);
      add('metal', new THREE.BoxGeometry(.202, .020, .176), gold, [x, y - .046, z], undefined, [0, start, 0]);
    }
    add('painted', new THREE.BoxGeometry(.096, .568, .027), '#e7caaa', [x + .088 * Math.sin(start), -.955,
      z + .088 * Math.cos(start)], undefined, [0, start, 0]);
    const [footX, footZ] = outline(0, -.173);
    add('painted', new THREE.CylinderGeometry(.159, .032, .224, 6), limestone, [footX, -1.468, footZ], undefined, [0, start, 0]);
    const [keyX, keyZ] = outline(.5, .003);
    add('metal', new THREE.OctahedronGeometry(.068), highlight, [keyX, -.705, keyZ], [.75, 1, .46], [0, start + sweep * .5, 0]);
  }
}

function rearGallery(add: IslandAdd, island: MascotIsland) {
  const [start, end] = gallerySweep;
  const position = (t: number, span: number) => {
    const theta = THREE.MathUtils.lerp(start, end, t);
    const edge = courtRadius(island, theta) - .074;
    return shorePoint(theta, THREE.MathUtils.lerp(galleryInner(theta), edge, span));
  };
  // The curved gallery has its own floor and retaining wall, seated on the main court.
  add('painted', panel(32, 4, (t, row) => {
    const [x, z] = position(t, [0, .19, .76, 1][row]);
    return [x, galleryY, z, [ivory, '#ead8bd', island.turf, '#668638'][row]];
  }));
  for (const span of [0, 1]) {
    add('painted', panel(32, 4, (t, row) => {
      const [x, z] = position(t, span + (span ? 1 : -1) * [0, .031, .016, .043][row]);
      return [x, [galleryY, galleryY - .046, galleryY - .118, islandDeckY - .016][row], z,
        [ivory, limestone, island.stone, shade][row]];
    }));
    add('metal', panel(32, 2, (t, row) => {
      const [x, z] = position(t, span + (span ? 1 : -1) * .038);
      return [x, galleryY - [.044, .072][row], z, [highlight, gold][row]];
    }));
  }
  for (const t of [0, 1]) {
    add('painted', panel(1, 2, (span, row) => {
      const [x, z] = position(t, span);
      return [x, row ? islandDeckY : galleryY, z, row ? limestone : ivory];
    }));
  }
}

function ellipse(angle: number, center: number, width: number, depth: number, theta: number): Point {
  const x = width * Math.sin(theta), z = center + depth * Math.cos(theta);
  return [x * Math.cos(angle) + z * Math.sin(angle), z * Math.cos(angle) - x * Math.sin(angle)];
}

function basin(add: IslandAdd, island: MascotIsland, outlet: MascotIsland['spillways'][number]) {
  const { angle, center, width, depth, rim, source } = outletBench(island, outlet);
  const outline = (theta: number, scale: number) => ellipse(angle, center, width * scale, depth * scale, theta);
  const body: Band[] = [
    [basinY - .045, .994, ivory], [basinY - .110, 1.039, limestone], [basinY - .222, .912, island.stone],
    [basinY - .368, .658, shade], [basinY - .468, .452, island.rock[1]],
  ];
  add('painted', courses(body, (theta, row) => outline(theta, body[row][1]), 24));
  const ring: Band[] = [[basinY - .102, 1.041, highlight], [basinY - .128, 1.04, gold], [basinY - .156, 1.014, gold]];
  add('metal', courses(ring, (theta, row) => outline(theta, ring[row][1]), 24, false));
  add('light', courses([[basinY, .947, '#399db9'], [basinY - .048, .947, '#2e8eaa']],
    theta => outline(theta, .947), 24));
  const cut = .60;
  add('painted', panel(23, 4, (t, row) => {
    const [x, z] = outline(cut + t * (2 * Math.PI - 2 * cut), [1.014, 1.001, .917, .913][row]);
    return [x, basinY + [-.042, .038, .039, -.009][row], z, [limestone, ivory, ivory, shade][row]];
  }));
  const channelStart = source - .14, channelEnd = rim + .065;
  const run = channelEnd - channelStart;
  const [x, z] = shorePoint(angle, (channelEnd + channelStart) / 2);
  add('painted', new THREE.BoxGeometry(width * .99, .094, run), ivory, [x, -.208, z], undefined, [0, angle, 0]);
  for (const side of [-1, 1]) {
    const lateral = side * width * .52;
    const at: [number, number, number] = [x + Math.cos(angle) * lateral, -.156, z - Math.sin(angle) * lateral];
    add('painted', new THREE.BoxGeometry(.084, .101, run * .92), limestone, at, undefined, [0, angle, 0]);
    add('metal', new THREE.BoxGeometry(.084, .018, run * .82), highlight, [at[0], -.104, at[2]], undefined, [0, angle, 0]);
  }
}

export function addMascotLandform(add: IslandAdd, island: MascotIsland) {
  const outer = (theta: number) => promenadeRadius(island, theta);
  const promenade = (theta: number) => outer(theta) - .38 * Math.max(0, ...island.spillways.map(outlet =>
    1 - THREE.MathUtils.smoothstep(angularDistance(theta, outlet.angle), .093, .26)));
  const court = (theta: number) => courtRadius(island, theta);
  const shell = (radius: (theta: number) => number, layers: Band[], caps = true) =>
    courses(layers, (theta, row) => shorePoint(theta, radius(theta) * layers[row][1]), 56, caps);
  add('painted', strata(island));
  add('painted', shell(promenade, [
    [promenadeY, .997, '#f5e1c9'], [promenadeY - .040, 1.011, ivory],
    [promenadeY - .144, 1.006, island.stone], [promenadeY - .250, .960, limestone], [promenadeY - .300, .918, shade],
  ]));
  add('metal', shell(promenade, [[-.520, 1.015, highlight], [-.559, 1.014, gold], [-.583, 1.004, gold]], false));
  arcade(add, island, promenade);
  add('painted', shell(court, [
    [islandDeckY, .990, island.stone], [-.039, 1.004, ivory], [-.134, 1.006, limestone],
    [-.227, .995, island.stone], [-.360, .977, limestone], [promenadeY - .016, .968, shade],
  ]));
  add('metal', shell(court, [[-.045, 1.008, highlight], [-.078, 1.009, gold], [-.101, 1.007, gold]], false));
  add('painted', shell(court, [[-.304, .995, ivory], [-.342, .993, shade]], false));
  rearGallery(add, island);
  for (const outlet of island.spillways) basin(add, island, outlet);
}
