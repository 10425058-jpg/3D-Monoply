import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLAND_BOARD_DOCK, ISLAND_BOARD_DOCK_Y } from './playerIslandLayout';
import {
  arcadeBays, aqueducts, bankProfile, basinLip, basins, cascades, foundationSides, keelFloor,
  lowerTerrace, terraceGardens, upperTerrace, type Basin, type Terrace,
} from './royalFoundationPlan';

export { foundationSides } from './royalFoundationPlan';

type Point = [x: number, z: number];
type Course = [y: number, width: number, depth: number, corner: number, color: string, centerZ?: number, swell?: number];
export const palaceStone = {
  ivory: '#f7e4c2',
  bevel: '#d6b291',
  wall: '#b49a97',
  shadow: '#8a707e',
  marble: '#fff4df',
  gold: '#f2b646',
  goldShadow: '#ae692f',
  goldLight: '#ffe39c',
} as const;

const p = palaceStone;
const archSpring = -1.289;

/** Trace a continuous footprint, with room for the basins along each side. */
function roundedFootprint(width: number, depth: number, corner: number, samples: number, panels: number, swell: number, lower: boolean) {
  const contour: Point[] = [];
  const corners = [[width - corner, depth - corner], [-width + corner, depth - corner],
    [-width + corner, -depth + corner], [width - corner, -depth + corner]];
  for (let turn = 0; turn < 4; turn++) {
    const [x, z] = corners[turn];
    const angle = turn * Math.PI / 2;
    for (let step = 0; step <= samples; step++) {
      const theta = angle + step / samples * Math.PI / 2;
      contour.push([x + Math.cos(theta) * corner, z + Math.sin(theta) * corner]);
    }
    const [nextX, nextZ] = corners[(turn + 1) % 4];
    for (let step = 1; step < panels; step++) {
      const t = step / panels;
      const lip = corner + swell * bankProfile(1 - t * 2, lower);
      contour.push([THREE.MathUtils.lerp(x, nextX, t) + Math.cos(angle + Math.PI / 2) * lip,
        THREE.MathUtils.lerp(z, nextZ, t) + Math.sin(angle + Math.PI / 2) * lip]);
    }
  }
  return contour;
}

/** Indexed, capped masonry. Each horizontal course has the same vertex order. */
function carvedCourses(courses: readonly Course[], samples: number, panels = 1, stoneGrain = 0, capEnds = true, lower = false) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new THREE.Color();
  const count = (samples + panels) * 4;
  courses.forEach(([y, width, depth, corner, tint, centerZ = 0, swell = 0]) => {
    const outline = roundedFootprint(width, depth, corner, samples, panels, swell, lower);
    const rounding = Math.min(1, (courses[0][0] - y) / .55, (y - courses[courses.length - 1][0]) / .43);
    outline.forEach(([x, z], index) => {
      // Repeat the broad mineral contours across courses and keep the crown level under the terrace.
      const contour = index * 2 * Math.PI / count;
      const brightness = 1 + stoneGrain * (Math.cos(contour * 4 + .4) + .55 * Math.sin(contour * 7 - .9));
      const weathering = stoneGrain * (Math.sin(contour * 5 + .8) + .45 * Math.cos(contour * 3 - .62));
      const fault = weathering * rounding;
      const seam = stoneGrain * rounding * Math.cos(contour * 4 + y * .29);
      const shard = stoneGrain * rounding * Math.sin(contour * 9 - y * .35);
      const scale = 1 + fault * .105 + shard * .139;
      positions.push(x * scale, y + fault * .88 + seam * 1.09, z * scale + centerZ);
      colors.push(...color.set(tint).multiplyScalar(brightness).toArray());
    });
  });
  for (let course = 1; course < courses.length; course++) {
    const upper = (course - 1) * count, lower = course * count;
    for (let step = 0; step < count; step++) {
      const next = (step + 1) % count;
      indices.push(upper + step, lower + next, lower + step, upper + step, upper + next, lower + next);
    }
  }
  for (const course of capEnds ? [0, courses.length - 1] : []) {
    const [y, , , , , centerZ = 0] = courses[course];
    const rim = course * count, cap = positions.length / 3;
    positions.push(...positions.slice(rim * 3, (rim + count) * 3), 0, y, centerZ);
    colors.push(...colors.slice(rim * 3, (rim + count) * 3), ...colors.slice(rim * 3, rim * 3 + 3));
    for (let step = 0; step < count; step++) {
      const next = (step + 1) % count;
      if (course === 0) indices.push(cap + count, cap + next, cap + step);
      else indices.push(cap + count, cap + step, cap + next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createFoundationBedrock() {
  return carvedCourses([
    [-2.91, 11.36, 11.36, 1.41, '#b7a2b5'],
    [-3.27, 11.44, 11.44, 1.36, '#9d88a2', 0, .38],
    [-3.64, 11.47, 11.47, 1.47, '#806d91', 0, .47],
    [-3.78, 11.30, 11.30, 1.52, '#b8a1b5', 0, .42],
    [-4.29, 11.22, 11.22, 1.72, '#9f8cac', 0, .54],
    [-4.62, 11.20, 11.20, 1.73, '#d3b6bd', 0, 1.69],
    [-5.08, 11.37, 11.37, 1.75, '#b199b1', 0, 2.76],
    [-5.33, 11.43, 11.43, 1.83, '#947f9c', 0, 2.32],
    [-5.62, 11.19, 11.19, 2.02, '#79678b', 0, 2.17],
    [-5.74, 11.12, 11.12, 2.08, '#bda6ba', 0, 1.85],
    [-6.33, 10.83, 10.83, 2.39, '#a08bab', 0, 1.40],
    [-6.68, 10.09, 10.09, 2.43, '#897394', 0, 1.02],
    [-7.36, 8.68, 8.68, 2.71, '#a391b3', 0, .49],
    [-7.85, 6.52, 6.52, 2.83, '#8c799b'],
    [keelFloor, 3.02, 3.02, 2.51, '#756285'],
  ], 4, 9, .205, true, true);
}

function square(courses: readonly [y: number, halfSpan: number, corner: number, color: string][]) {
  return carvedCourses(courses.map(([y, span, corner, color]) => [y, span, span, corner, color]), 6);
}

function sideBand(courses: readonly Course[], x: number, z: number) {
  return carvedCourses(courses, 5).translate(x, 0, z);
}

type ArcadeWall = { span: number; opening: number; rise: number; spring: number; crown: number; foot: number; back: number };

function archWall({ span, opening, rise, spring, crown, foot, back }: ArcadeWall) {
  const face = new THREE.Shape().moveTo(-span, crown).lineTo(span, crown).lineTo(span, foot)
    .lineTo(opening, foot).lineTo(opening, spring);
  face.absellipse(0, spring, opening, rise, 0, Math.PI, false, 0);
  face.lineTo(-opening, foot).lineTo(-span, foot).closePath();
  const extruded = new THREE.ExtrudeGeometry(face, { depth: .30, bevelEnabled: false, curveSegments: 6 });
  const near = new THREE.Color(p.ivory), inset = new THREE.Color(p.bevel);
  const vertices = extruded.getAttribute('position');
  const normals = extruded.getAttribute('normal');
  const colors: number[] = [];
  for (let vertex = 0; vertex < vertices.count; vertex++) {
    colors.push(...(normals.getZ(vertex) > .3 ? near : inset).toArray());
  }
  extruded.deleteAttribute('uv');
  extruded.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const indices = Array.from({ length: vertices.count }, (_, index) => index);
  extruded.setIndex(indices);
  extruded.clearGroups();
  return extruded.translate(0, 0, back);
}

function dock(stone: THREE.BufferGeometry[], gold: THREE.BufferGeometry[]) {
  const z = ISLAND_BOARD_DOCK - .55;
  const y = ISLAND_BOARD_DOCK_Y;
  stone.push(sideBand([
    [y + .31, .88, .72, .50, p.marble],
    [y + .25, .96, .74, .48, p.ivory],
    [y + .15, .93, .71, .47, p.ivory],
    [y - .16, .84, .62, .41, p.bevel],
    [y - .31, .70, .43, .32, p.ivory],
    [-1.34, .61, .38, .30, p.bevel],
    [-1.89, .53, .31, .25, p.wall],
  ], 0, z - .04));
  // The corbel reaches from the chain plate back through the arcade's terrace.
  stone.push(sideBand([
    [y + .18, .71, .87, .42, p.ivory],
    [y - .09, .74, .82, .43, p.bevel],
    [-1.25, .59, .72, .53, p.wall],
    [-1.98, .48, .62, .43, p.ivory],
  ], 0, z - .55));
  gold.push(sideBand([
    [y + .214, .953, .705, .48, p.goldLight],
    [y + .175, .955, .705, .48, p.gold],
    [y + .142, .920, .68, .46, p.goldShadow],
  ], 0, z - .013));
}

/** A strip swept along the profile, with shared vertices and color per moulding course. */
function moulding(steps: number, bands: number, point: (t: number, band: number) => [number, number, number, string]) {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new THREE.Color();
  for (let step = 0; step <= steps; step++) for (let band = 0; band < bands; band++) {
    const [x, y, z, color] = point(step / steps, band);
    vertices.push(x, y, z);
    colors.push(...tint.set(color).toArray());
    if (step && band) {
      const a = (step - 1) * bands + band - 1, b = a + bands;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

type ArchBand = [width: number, rise: number, z: number, tint: string];

function archTrim(profile: ArchBand[], spring = archSpring) {
  return moulding(16, profile.length, (t, band) => {
    const [width, rise, z, tint] = profile[band];
    const angle = t * Math.PI;
    const arch = Math.sin(angle);
    return [Math.cos(angle) * width, spring + arch * rise, z, tint];
  });
}

function basinFloor(basin: Basin) {
  const positions = [basin.x, basin.y, basin.z], indices: number[] = [];
  const deep = new THREE.Color('#14799e'), edge = new THREE.Color('#83dcd0');
  const color = new THREE.Color(), colors = deep.toArray();
  const rings = [.40, .72, 1.012], steps = 36;
  rings.forEach((radius, ring) => {
    const from = 1 + ring * steps;
    for (let step = 0; step < steps; step++) {
      const angle = -step / steps * 2 * Math.PI;
      const u = Math.cos(angle), v = Math.sin(angle);
      positions.push(basin.x + basin.width * radius * u, basin.y, basin.z + basin.depth * radius * v);
      colors.push(...color.copy(deep).lerp(edge, radius * radius * (.72 + .14 * v + .09 * Math.sin(angle * 4))).toArray());
      const a = from + step, b = from + (step + 1) % steps;
      if (ring === 0) indices.push(0, a, b);
      else indices.push(a - steps, a, b - steps, b - steps, a, b);
    }
  });
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  water.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  water.setIndex(indices);
  water.computeVertexNormals();
  return water;
}

function basinRim(basin: Basin, profile: [radius: number, lift: number, color: string][]) {
  const cut = Math.asin(basin.mouth / basin.width);
  return moulding(32, profile.length, (t, band) => {
    const [radius, lift, tint] = profile[band];
    const angle = Math.PI * .5 - cut - t * (2 * Math.PI - 2 * cut);
    return [basin.x + Math.cos(angle) * basin.width * radius, basin.y + lift,
      basin.z + Math.sin(angle) * basin.depth * radius, tint];
  });
}

function landingPool(stone: THREE.BufferGeometry[], gold: THREE.BufferGeometry[], basin: Basin) {
  stone.push(basinFloor(basin));
  stone.push(basinRim(basin, [[1.071, -.064, p.bevel], [1.070, .033, p.ivory], [1.046, .101, p.marble],
    [.997, .091, p.ivory], [.970, .062, '#b69781'], [.966, .010, '#a18b78']]));
  gold.push(basinRim(basin, [[1.065, .056, p.goldShadow], [1.060, .073, p.gold], [1.035, .093, p.goldLight]]));
  // The low sill supports the sheet of water across the open end of the coping.
  stone.push(sideBand([
    [basin.y - .017, basin.mouth + .108, .17, .09, p.marble],
    [basin.y - .072, basin.mouth + .122, .186, .10, p.ivory],
    [basin.y - .192, basin.mouth + .091, .166, .09, p.bevel],
  ], basin.x, basinLip(basin) - .055));
}

function gardenVerge(stone: THREE.BufferGeometry[], { x, z, terrace, width, depth }: typeof terraceGardens[number]) {
  const y = terrace.y, corner = Math.min(width * .75, depth * .84);
  stone.push(sideBand([
    [y + .111, width, depth, corner, '#80a64e'],
    [y + .074, width + .033, depth + .043, corner, '#5f8645'],
    [y + .055, width + .068, depth + .065, corner + .027, p.marble],
    [y + .003, width + .077, depth + .075, corner + .028, '#cbae85'],
    [y - .058, width + .024, depth + .024, corner, p.bevel],
  ], x, z));
}

function terraceCourses(terrace: Terrace, profile: [height: number, span: number, flare: number, color: string][], capEnds = true) {
  return carvedCourses(profile.map(([height, span, flare, color]) => [
    terrace.y + height, terrace.span + span, terrace.span + span, terrace.corner, color, 0, terrace.swell * flare,
  ]), 6, 38, 0, capEnds, terrace.lower);
}

function landingButtress(stone: THREE.BufferGeometry[], gold: THREE.BufferGeometry[], x: number) {
  stone.push(sideBand([
    [-2.87, .61, .90, .48, p.ivory],
    [-3.14, .57, .85, .45, p.marble],
    [-3.24, .48, .77, .40, p.bevel],
    [-3.96, .45, .77, .36, p.ivory],
    [-4.15, .55, .83, .39, p.marble],
    [-4.58, .67, .86, .44, p.bevel],
    [-4.90, .58, .68, .42, p.wall],
  ], x, 11.84));
  gold.push(sideBand([
    [-4.04, .49, .805, .37, p.goldLight],
    [-4.10, .54, .843, .38, p.gold],
    [-4.153, .552, .843, .39, p.goldShadow],
  ], x, 11.85));
}

const cornerCourses: Course[] = [
  [-1.88, .91, .77, .53, p.marble, 15.23],
  [-2.21, 1.16, .90, .55, p.ivory, 15.20],
  [-2.64, 1.40, 1.07, .57, p.marble, 15.08],
  [-2.77, 1.44, 1.09, .58, p.bevel, 15.08],
  [-3.12, 1.28, 1.17, .57, p.ivory, 15.00],
  [-3.68, 1.13, 1.34, .52, p.ivory, 14.98],
  [-4.19, 1.01, 1.39, .51, p.marble, 14.87],
  [-4.36, .998, 1.38, .50, p.bevel, 14.80],
  [-4.81, .91, 1.38, .46, p.ivory, 14.60],
  [-5.38, .69, 1.30, .40, p.ivory, 14.32],
  [-5.99, .44, 1.22, .34, p.bevel, 13.89],
  [-6.46, .22, 1.11, .20, p.ivory, 13.48],
  [-6.70, .115, .80, .105, p.wall, 13.25],
];

export function cornerFacing(x: number, y: number) {
  const depthAt = ([, width, depth, radius, , center = 0]: Course) =>
    center + depth - radius + Math.sqrt(Math.max(0, radius ** 2 - Math.max(0, Math.abs(x) - width + radius) ** 2));
  const lower = cornerCourses.findIndex(course => course[0] < y);
  if (lower < 0) return depthAt(cornerCourses[cornerCourses.length - 1]);
  if (lower === 0) return depthAt(cornerCourses[0]);
  const high = cornerCourses[lower - 1], low = cornerCourses[lower];
  return THREE.MathUtils.lerp(depthAt(high), depthAt(low), (high[0] - y) / (high[0] - low[0]));
}

function cornerFillet(side: number) {
  return moulding(20, 3, (t, band) => {
    const x = side * (.877 * (1 - t) ** .82 + .026) + (band - 1) * .045;
    const y = -4.27 - t * 2.07 - Math.sin(t * Math.PI) * .15;
    return [x, y, cornerFacing(x, y) + (band === 1 ? .062 : .041),
      band === 0 ? p.goldShadow : band === 1 ? p.goldLight : p.gold];
  });
}

function cornerCartouche() {
  const profile = [[.412, .614, .028, p.goldShadow], [.376, .565, .062, p.goldLight], [.337, .517, .045, p.gold]] as const;
  return moulding(30, profile.length, (t, band) => {
    const angle = t * 2 * Math.PI;
    const [width, rise, lift, tint] = profile[band];
    const x = Math.cos(angle) * width * (.74 + .26 * Math.abs(Math.cos(angle)));
    const y = -3.486 + Math.sin(angle) * rise;
    return [x, y, cornerFacing(x, y) + lift, tint];
  });
}

function mergeParts(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return merged;
}

export function createFoundationMasonry() {
  const stone = [
    square([
      [-.344, 11.44, .98, p.marble], [-.398, 11.48, 1.01, p.ivory], [-.50, 11.42, 1.16, p.bevel],
      [-.606, 11.01, 1.28, p.shadow], [-2.75, 11.04, 1.25, p.wall],
    ]),
    terraceCourses(upperTerrace, [
      [0, 0, 1, p.marble], [-.075, .061, 1.012, p.ivory], [-.155, .070, 1.015, p.bevel],
      [-.221, .036, .998, p.ivory], [-.339, -.076, .946, p.ivory], [-.507, -.20, .83, p.bevel],
      [-.74, -.40, .56, p.shadow],
    ]),
    terraceCourses(lowerTerrace, [
      [0, 0, 1, p.marble], [-.08, .068, 1.007, p.ivory], [-.156, .09, 1.015, p.bevel],
      [-.233, .045, .995, p.ivory], [-.41, -.12, .930, p.ivory], [-.66, -.25, .813, p.bevel],
      [-.98, -.45, .556, p.wall],
    ]),
  ];
  const gold = [
    square([
      [-.391, 11.46, 1.0, p.goldLight], [-.421, 11.506, 1.03, p.gold], [-.456, 11.453, 1.06, p.goldShadow],
    ]),
    terraceCourses(upperTerrace, [
      [-.085, .072, 1.018, p.goldLight], [-.132, .097, 1.022, p.gold], [-.175, .068, 1.018, p.goldShadow],
    ], false),
    terraceCourses(lowerTerrace, [
      [-.089, .083, 1.015, p.goldLight], [-.139, .121, 1.022, p.gold], [-.191, .080, 1.013, p.goldShadow],
    ], false),
    terraceCourses(lowerTerrace, [
      [-.272, .028, .99, p.goldLight], [-.308, -.006, .968, p.gold], [-.343, -.039, .952, p.goldShadow],
    ], false),
  ];
  const sideStone: THREE.BufferGeometry[] = [], sideGold: THREE.BufferGeometry[] = [];
  const wall = archWall({ span: 1.49, opening: 1.087, rise: .769, spring: archSpring, crown: -.39, foot: -2.76, back: 11.115 });
  const trim = archTrim([
    [1.307, .873, 11.403, p.bevel], [1.298, .867, 11.477, p.marble],
    [1.230, .838, 11.480, p.ivory], [1.143, .789, 11.530, p.bevel],
    [1.042, .722, 11.539, p.marble], [1.013, .702, 11.455, p.bevel],
  ]);
  const archGold = archTrim([
    [1.257, .851, 11.487, p.goldShadow], [1.227, .833, 11.510, p.goldLight],
    [1.172, .807, 11.536, p.gold],
  ]);
  for (const x of arcadeBays) {
    sideStone.push(wall.clone().translate(x, 0, 0), trim.clone().translate(x, 0, 0));
    sideGold.push(archGold.clone().translate(x, 0, 0));
  }
  wall.dispose();
  trim.dispose();
  archGold.dispose();

  dock(sideStone, sideGold);
  sideStone.push(sideBand([
    [-1.66, .62, .77, .46, p.ivory], [-2.24, .66, .89, .51, p.bevel],
    [-2.69, .78, .91, .55, p.marble], [-2.91, .78, .88, .47, p.ivory],
    [-3.49, .61, .75, .44, p.bevel], [-4.08, .51, .64, .41, p.ivory],
    [-4.48, .72, .71, .43, p.wall], [-4.87, .38, .52, .32, p.shadow],
  ], 0, 11.49));
  for (const basin of basins) landingPool(sideStone, sideGold, basin);
  for (const { x, width } of aqueducts) {
    const half = width * .5;
    sideStone.push(sideBand([
      [-.913, half + .12, .46, .21, p.marble], [-.991, half + .18, .52, .32, p.ivory],
      [-1.100, half + .124, .49, .27, p.bevel], [-1.35, half - .04, .43, .25, p.wall],
    ], x, 11.47));
  }

  for (const { upper } of cascades) {
    const spring = -3.92, opening = upper.width * .82;
    sideStone.push(archWall({
      span: upper.width + .26, opening, rise: .59, spring, crown: -2.99, foot: -4.47, back: 11.84,
    }).translate(upper.x, 0, 0));
    sideStone.push(archTrim([
      [opening + .25, .76, 12.13, p.bevel], [opening + .27, .77, 12.22, p.marble],
      [opening + .16, .68, 12.24, p.ivory], [opening - .04, .57, 12.26, p.marble], [opening - .08, .54, 12.13, p.bevel],
    ], spring).translate(upper.x, 0, 0));
    sideGold.push(archTrim([
      [opening + .20, .72, 12.234, p.goldShadow], [opening + .16, .68, 12.258, p.goldLight],
      [opening + .095, .65, 12.266, p.gold],
    ], spring).translate(upper.x, 0, 0));
    for (const delta of [-1, 1]) landingButtress(sideStone, sideGold, upper.x + delta * (opening + .28));
  }
  for (const garden of terraceGardens) gardenVerge(sideStone, garden);
  const masonrySide = mergeParts(sideStone), gildingSide = mergeParts(sideGold);

  const buttress = carvedCourses(cornerCourses, 7);
  const fillets = mergeParts([
    carvedCourses([
      [-2.642, 1.408, 1.082, .58, p.goldLight, 15.085],
      [-2.701, 1.453, 1.108, .59, p.gold, 15.084],
      [-2.767, 1.435, 1.091, .57, p.goldShadow, 15.081],
    ], 7, 1, 0, false),
    carvedCourses([
      [-4.209, 1.017, 1.398, .51, p.goldLight, 14.871],
      [-4.252, 1.028, 1.409, .51, p.gold, 14.868],
      [-4.312, 1.009, 1.388, .50, p.goldShadow, 14.832],
    ], 7, 1, 0, false),
    cornerFillet(-1), cornerFillet(1), cornerCartouche(),
  ]);
  for (const yaw of foundationSides) {
    stone.push(masonrySide.clone().rotateY(yaw), buttress.clone().rotateY(yaw + Math.PI / 4));
    gold.push(gildingSide.clone().rotateY(yaw), fillets.clone().rotateY(yaw + Math.PI / 4));
  }
  masonrySide.dispose();
  gildingSide.dispose();
  buttress.dispose();
  fillets.dispose();
  return { masonry: mergeParts(stone), gilding: mergeParts(gold) };
}
