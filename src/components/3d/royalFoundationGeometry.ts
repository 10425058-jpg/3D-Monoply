import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLAND_BOARD_DOCK, ISLAND_BOARD_DOCK_Y } from './playerIslandLayout';

type Point = [x: number, z: number];
type Course = [y: number, width: number, depth: number, corner: number, color: string, centerZ?: number, swell?: number];
type Terrace = { y: number; span: number; corner: number; swell: number };

export const foundationSides = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
export const arcadeBays = [-8.94, -5.96, -2.98, 0, 2.98, 5.96, 8.94] as const;
export const palaceStone = {
  ivory: '#f6dfb7',
  bevel: '#d8b48e',
  wall: '#b69288',
  shadow: '#826977',
  marble: '#fff0d2',
  gold: '#f1b64c',
  goldShadow: '#b87a35',
  goldLight: '#ffe195',
} as const;

const p = palaceStone;
const archSpring = -1.175;
export const spillways = [arcadeBays[1], arcadeBays[5]];
export const upperTerrace: Terrace = { y: -2.22, span: 11.82, corner: 1.43, swell: 1.55 };
export const lowerTerrace: Terrace = { y: -3.78, span: 11.25, corner: 1.67, swell: 3.26 };
export const basinWater = { y: upperTerrace.y + .014, center: 12.12, rim: 13.32, width: 1.62, mouth: .52, shift: 0 };
export const lowerBasinWater = { y: lowerTerrace.y + .014, center: 13.48, rim: 14.46, width: 1.37, mouth: .39, shift: .26 };

function terraceLobes(edge: number) {
  const x = Math.abs(edge);
  const cascade = THREE.MathUtils.smoothstep(x, .12, .42) * (1 - THREE.MathUtils.smoothstep(x, .64, 1));
  const landing = 1 - THREE.MathUtils.smoothstep(Math.abs(x - .26), .05, .26);
  return cascade + .28 * landing;
}

export function terraceRim(terrace: Terrace, x: number) {
  const run = terrace.span - terrace.corner;
  const along = Math.abs(x);
  if (along <= run) return terrace.span + terrace.swell * terraceLobes(along / run);
  return run + Math.sqrt(Math.max(0, terrace.corner ** 2 - (along - run) ** 2));
}

/** Trace the four curved corners in order. Long faces get a few broad panels. */
function roundedFootprint(width: number, depth: number, corner: number, samples: number, panels: number, swell: number) {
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
      const lip = corner + swell * terraceLobes(1 - t * 2);
      contour.push([THREE.MathUtils.lerp(x, nextX, t) + Math.cos(angle + Math.PI / 2) * lip,
        THREE.MathUtils.lerp(z, nextZ, t) + Math.sin(angle + Math.PI / 2) * lip]);
    }
  }
  return contour;
}

/** Indexed, capped masonry. Each horizontal course has the same vertex order. */
function carvedCourses(courses: readonly Course[], samples: number, panels = 1, stoneGrain = 0, capEnds = true) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new THREE.Color();
  const count = (samples + panels) * 4;
  courses.forEach(([y, width, depth, corner, tint, centerZ = 0, swell = 0]) => {
    const outline = roundedFootprint(width, depth, corner, samples, panels, swell);
    const rounding = Math.min(1, (courses[0][0] - y) / .55, (y - courses[courses.length - 1][0]) / .43);
    outline.forEach(([x, z], index) => {
      // Repeat the broad mineral contours across courses and keep the crown level under the terrace.
      const contour = index * 2 * Math.PI / count;
      const brightness = 1 + stoneGrain * (Math.cos(contour * 4 + .4) + .55 * Math.sin(contour * 7 - .9));
      const weathering = stoneGrain * (Math.sin(contour * 5 + .8) + .45 * Math.cos(contour * 3 - .62));
      const fault = weathering * rounding;
      positions.push(x * (1 + fault * .105), y + fault * .75, z * (1 + fault * .105) + centerZ);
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
    [-2.46, 11.40, 11.40, 1.33, '#ba9eb0'],
    [-2.78, 11.51, 11.51, 1.58, '#a48aa7'],
    [-3.06, 11.28, 11.28, 1.83, '#8b758f'],
    [-3.19, 11.20, 11.20, 1.87, '#ab96b3'],
    [-3.62, 11.12, 11.12, 2.04, '#9e86a5'],
    [-4.03, 10.96, 10.96, 2.16, '#b79eaf'],
    [-4.49, 10.69, 10.69, 2.36, '#97829c'],
    [-4.59, 10.50, 10.50, 2.46, '#7b6887'],
    [-4.91, 10.25, 10.25, 2.68, '#a58bb0'],
    [-5.28, 9.85, 9.85, 2.83, '#957b9f'],
    [-5.43, 9.39, 9.39, 2.94, '#745f84'],
    [-5.79, 8.58, 8.58, 3.08, '#9a83aa'],
    [-6.21, 6.61, 6.61, 3.06, '#877098'],
    [-6.55, 4.33, 4.33, 2.57, '#79648f'],
    [-6.64, 2.91, 2.91, 2.46, '#6e5a82'],
  ], 6, 7, .14);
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

type Basin = typeof basinWater | typeof lowerBasinWater;

function basinFloor(x: number, basin: Basin) {
  const positions = [x, basin.y, basin.center], indices: number[] = [];
  const deep = new THREE.Color('#1688ac'), edge = new THREE.Color('#7acdc5');
  const tint = new THREE.Color();
  const colors = deep.toArray();
  const rings = [.38, .70, 1.016], steps = 30;
  rings.forEach((radius, ring) => {
    const from = 1 + ring * steps;
    for (let step = 0; step < steps; step++) {
      const angle = -step / steps * 2 * Math.PI;
      const u = Math.cos(angle), v = Math.sin(angle);
      positions.push(x + basin.width * radius * u, basin.y, basin.center + (basin.rim - basin.center) * radius * v);
      colors.push(...tint.copy(deep).lerp(edge, radius * radius * (.73 + .16 * v + .07 * Math.sin(angle * 5))).toArray());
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

function basinRim(x: number, basin: Basin, profile: [radius: number, lift: number, color: string][]) {
  const cut = Math.asin(basin.mouth / basin.width);
  return moulding(27, profile.length, (t, band) => {
    const [radius, lift, tint] = profile[band];
    const angle = Math.PI * .5 - cut - t * (2 * Math.PI - 2 * cut);
    return [x + Math.cos(angle) * basin.width * radius, basin.y + lift,
      basin.center + Math.sin(angle) * (basin.rim - basin.center) * radius, tint];
  });
}

function landingPool(stone: THREE.BufferGeometry[], gold: THREE.BufferGeometry[], x: number, basin: Basin) {
  const center = x + Math.sign(x) * basin.shift;
  stone.push(basinFloor(center, basin));
  stone.push(basinRim(center, basin, [[1.078, -.033, p.bevel], [1.077, .040, p.bevel],
    [1.050, .092, p.marble], [.986, .083, p.ivory], [.965, .016, p.bevel]]));
  gold.push(basinRim(center, basin, [[1.075, .046, p.goldShadow], [1.070, .068, p.gold],
    [1.047, .089, p.goldLight]]));
  // The unclosed end of the coping is the mouth of the spillway.
  stone.push(sideBand([[basin.y - .018, basin.mouth + .09, .153, .112, p.marble],
    [basin.y - .079, basin.mouth + .12, .177, .112, p.ivory],
    [basin.y - .186, basin.mouth + .095, .163, .112, p.bevel]], center, basin.rim - .065));
}

export const terraceGardens = [
  { x: -9.01, z: 11.82, terrace: upperTerrace, width: .96, depth: .43 },
  { x: 8.89, z: 11.85, terrace: upperTerrace, width: .96, depth: .45 },
  { x: -2.87, z: 12.16, terrace: upperTerrace, width: .98, depth: .47 },
  { x: 2.80, z: 11.92, terrace: upperTerrace, width: .78, depth: .35 },
  { x: -7.64, z: 12.37, terrace: lowerTerrace, width: .66, depth: .59 },
  { x: 7.64, z: 12.39, terrace: lowerTerrace, width: .66, depth: .58 },
  { x: -3.29, z: 13.02, terrace: lowerTerrace, width: .94, depth: .61 },
  { x: 4.12, z: 13.58, terrace: lowerTerrace, width: .57, depth: .33 },
] as const;

function gardenVerge(stone: THREE.BufferGeometry[], { x, z, terrace, width, depth }: typeof terraceGardens[number]) {
  stone.push(sideBand([
    [terrace.y + .037, width, depth, depth * .82, '#86a650'],
    [terrace.y + .015, width + .04, depth + .025, depth * .83, '#748e46'],
    [terrace.y - .017, width + .052, depth + .028, depth * .83, p.bevel],
  ], x, z));
}

function terraceCourses(terrace: Terrace, profile: [height: number, span: number, flare: number, color: string][], capEnds = true) {
  return carvedCourses(profile.map(([height, span, flare, color]) => [
    terrace.y + height, terrace.span + span, terrace.span + span, terrace.corner, color, 0, terrace.swell * flare,
  ]), 7, 44, 0, capEnds);
}

function landingButtress(stone: THREE.BufferGeometry[], gold: THREE.BufferGeometry[], x: number) {
  stone.push(sideBand([
    [-2.39, .51, .88, .44, p.ivory],
    [-2.62, .47, .76, .41, p.marble],
    [-2.79, .42, .71, .37, p.bevel],
    [-3.43, .38, .69, .32, p.ivory],
    [-3.62, .48, .82, .34, p.marble],
    [-3.92, .56, .77, .38, p.bevel],
  ], x, 11.70));
  gold.push(sideBand([
    [-3.55, .45, .79, .34, p.goldLight],
    [-3.59, .46, .82, .34, p.gold],
    [-3.632, .47, .82, .34, p.goldShadow],
  ], x, 11.71));
}

const cornerCourses: Course[] = [
  [-1.93, .89, .74, .52, p.marble, 15.28],
  [-2.22, 1.13, .95, .59, p.ivory, 15.13],
  [-2.46, 1.32, 1.02, .65, p.marble, 15.06],
  [-2.58, 1.29, .97, .60, p.bevel, 15.06],
  [-2.84, 1.18, .89, .57, p.ivory, 15.02],
  [-3.35, .99, .82, .51, p.ivory, 15.07],
  [-3.83, .75, .72, .43, p.bevel, 14.89],
  [-4.35, .43, .61, .36, p.ivory, 14.54],
  [-4.57, .26, .48, .23, p.bevel, 14.38],
  [-4.72, .13, .34, .12, p.wall, 14.13],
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
  return moulding(18, 3, (t, band) => {
    const x = side * (1.03 * (1 - t) ** .94 + .018) + (band - 1) * .033;
    const y = -2.60 - t * 1.66 - Math.sin(t * Math.PI) * .17;
    // Stand slightly proud of the bevel so the inlay reads across triangulated stone faces.
    return [x, y, cornerFacing(x, y) + (band === 1 ? .055 : .034),
      band === 0 ? p.goldShadow : band === 1 ? p.goldLight : p.gold];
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
      [-.606, 11.01, 1.28, p.shadow], [-2.26, 11.02, 1.25, p.wall],
    ]),
    terraceCourses(upperTerrace, [
      [0, 0, 1, p.marble], [-.080, .061, 1.016, p.ivory], [-.16, .079, 1.02, p.bevel],
      [-.23, .032, 1.00, p.ivory], [-.41, -.11, .88, p.bevel], [-.58, -.29, .68, p.wall],
      [-.78, -.44, .37, p.shadow],
    ]),
    terraceCourses(lowerTerrace, [
      [0, 0, 1, p.marble], [-.079, .07, 1, p.ivory], [-.18, .10, 1.02, p.bevel],
      [-.25, .04, .98, p.ivory], [-.51, -.17, .78, p.bevel], [-.81, -.32, .58, p.wall],
      [-1.12, -.51, .26, p.shadow],
    ]),
  ];
  const gold = [
    square([
      [-.391, 11.46, 1.0, p.goldLight], [-.421, 11.506, 1.03, p.gold], [-.456, 11.453, 1.06, p.goldShadow],
    ]),
    terraceCourses(upperTerrace, [
      [-.101, .075, 1.024, p.goldLight], [-.136, .095, 1.024, p.gold], [-.170, .074, 1.022, p.goldShadow],
    ], false),
    terraceCourses(lowerTerrace, [
      [-.102, .082, 1.012, p.goldLight], [-.152, .112, 1.019, p.gold], [-.192, .095, 1.017, p.goldShadow],
    ], false),
    terraceCourses(lowerTerrace, [
      [-.284, .017, .952, p.goldLight], [-.321, -.008, .93, p.gold], [-.349, -.052, .905, p.goldShadow],
    ], false),
  ];
  const sideStone: THREE.BufferGeometry[] = [], sideGold: THREE.BufferGeometry[] = [];
  const wall = archWall({ span: 1.493, opening: 1.075, rise: .67, spring: archSpring, crown: -.385, foot: -2.236, back: 11.125 });
  const trim = archTrim([
    [1.294, .800, 11.409, p.bevel], [1.288, .796, 11.477, p.marble],
    [1.199, .751, 11.477, p.ivory], [1.148, .724, 11.512, p.bevel],
    [1.056, .665, 11.520, p.marble], [1.012, .635, 11.456, p.bevel],
  ]);
  const archGold = archTrim([
    [1.229, .767, 11.483, p.goldShadow], [1.205, .757, 11.495, p.goldLight],
    [1.159, .732, 11.512, p.gold],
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
    [-1.63, .58, .77, .46, p.ivory], [-2.21, .73, .87, .54, p.bevel],
    [-2.48, .90, .91, .55, p.marble], [-2.63, .82, .89, .47, p.ivory],
    [-3.27, .65, .75, .44, p.bevel], [-3.64, .49, .66, .41, p.ivory],
    [-3.88, .60, .67, .43, p.wall], [-4.21, .38, .50, .32, p.shadow],
  ], 0, 11.49));
  const lowerSpring = -3.36;
  const lowerWall = archWall({ span: 1.78, opening: 1.38, rise: .49, spring: lowerSpring, crown: -2.57, foot: -3.83, back: 11.90 });
  const lowerTrim = archTrim([
    [1.61, .653, 12.184, p.bevel], [1.62, .656, 12.241, p.marble],
    [1.53, .574, 12.256, p.ivory], [1.35, .474, 12.263, p.marble], [1.31, .449, 12.193, p.bevel],
  ], lowerSpring);
  const lowerGold = archTrim([
    [1.562, .601, 12.254, p.goldShadow], [1.524, .571, 12.279, p.goldLight], [1.484, .544, 12.272, p.gold],
  ], lowerSpring);
  for (const x of spillways) {
    landingPool(sideStone, sideGold, x, basinWater);
    landingPool(sideStone, sideGold, x, lowerBasinWater);
    sideStone.push(sideBand([
      [-.873, .66, .42, .24, p.marble], [-.976, .76, .47, .30, p.ivory],
      [-1.070, .70, .43, .25, p.bevel], [-1.27, .55, .43, .31, p.wall],
    ], x, 11.47));
    sideStone.push(lowerWall.clone().translate(x, 0, 0), lowerTrim.clone().translate(x, 0, 0));
    sideGold.push(lowerGold.clone().translate(x, 0, 0));
  }
  lowerWall.dispose();
  lowerTrim.dispose();
  lowerGold.dispose();
  for (const x of [-7.72, -4.22, 4.22, 7.72]) landingButtress(sideStone, sideGold, x);
  for (const garden of terraceGardens) gardenVerge(sideStone, garden);
  const masonrySide = mergeParts(sideStone), gildingSide = mergeParts(sideGold);
  const buttress = carvedCourses(cornerCourses, 7);
  const collar = carvedCourses([
    [-2.463, 1.32, 1.025, .65, p.goldLight, 15.066],
    [-2.502, 1.35, 1.032, .64, p.gold, 15.070],
    [-2.541, 1.31, 1.01, .64, p.goldShadow, 15.066],
  ], 7);
  const fillets = mergeParts([collar, cornerFillet(-1), cornerFillet(1)]);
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
