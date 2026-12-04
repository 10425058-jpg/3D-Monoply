import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLAND_BOARD_DOCK, ISLAND_BOARD_DOCK_Y } from './playerIslandLayout';

type Point = [x: number, z: number];
type Course = [y: number, width: number, depth: number, corner: number, color: string, centerZ?: number];

export const foundationSides = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
export const arcadeBays = [-8.94, -5.96, -2.98, 0, 2.98, 5.96, 8.94] as const;
export const palaceStone = {
  ivory: '#f2ddba',
  bevel: '#d7b58b',
  wall: '#b89a8b',
  shadow: '#836b73',
  marble: '#fae9cf',
  gold: '#e6af53',
  goldShadow: '#af783d',
  goldLight: '#ffda87',
  blue: '#214d91',
  pool: '#49a8c0',
  poolDeep: '#317c9b',
  grass: '#7d9b55',
} as const;

const p = palaceStone;
export const spillways = [arcadeBays[1], arcadeBays[5]];
const poolY = -2.17;
const poolZ = 12.06;
export const basinWater = { y: poolY, center: poolZ, rim: 13.04 };

/** Trace the four curved corners in order. Long faces get a few broad panels. */
function roundedFootprint(width: number, depth: number, corner: number, samples: number, panels: number) {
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
      contour.push([THREE.MathUtils.lerp(x, nextX, t) + Math.cos(angle + Math.PI / 2) * corner,
        THREE.MathUtils.lerp(z, nextZ, t) + Math.sin(angle + Math.PI / 2) * corner]);
    }
  }
  return contour;
}

/** Indexed, capped masonry. Each horizontal course has the same vertex order. */
function carvedCourses(courses: readonly Course[], samples: number, panels = 1, stoneGrain = 0) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new THREE.Color();
  const count = (samples + panels) * 4;
  courses.forEach(([y, width, depth, corner, tint, centerZ = 0]) => {
    const outline = roundedFootprint(width, depth, corner, samples, panels);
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
  for (const course of [0, courses.length - 1]) {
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
    [-2.29, 11.53, 11.53, 1.35, '#ad9db1'],
    [-2.66, 11.55, 11.55, 1.43, '#a695ac'],
    [-2.97, 11.39, 11.39, 1.66, '#95839f'],
    [-3.03, 11.15, 11.15, 1.78, '#776885'],
    [-3.59, 10.80, 10.80, 2.10, '#9c8cab'],
    [-3.76, 10.54, 10.54, 2.37, '#ad9bb3'],
    [-3.83, 10.25, 10.25, 2.56, '#7b6b8a'],
    [-4.33, 9.26, 9.26, 2.92, '#9a8aaa'],
    [-4.85, 7.37, 7.37, 3.06, '#8e7e9e'],
    [-5.16, 4.13, 4.13, 2.74, '#786889'],
    [-5.21, 2.86, 2.86, 2.47, '#726282'],
  ], 6, 6, .135);
}

function square(courses: readonly [y: number, halfSpan: number, corner: number, color: string][]) {
  return carvedCourses(courses.map(([y, span, corner, color]) => [y, span, span, corner, color]), 6);
}

function sideBand(courses: readonly Course[], x: number, z: number) {
  return carvedCourses(courses, 5).translate(x, 0, z);
}

function archWall() {
  const opening = 1.075;
  const spring = -1.222;
  const face = new THREE.Shape().moveTo(-1.493, -.385).lineTo(1.493, -.385).lineTo(1.493, -1.91)
    .lineTo(opening, -1.91).lineTo(opening, spring);
  face.absellipse(0, spring, opening, .67, 0, Math.PI, false, 0);
  face.lineTo(-opening, -1.91).lineTo(-1.493, -1.91).closePath();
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
  return extruded.translate(0, 0, 11.125);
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

function landingPool(stone: THREE.BufferGeometry[], gold: THREE.BufferGeometry[], x: number) {
  stone.push(sideBand([
    [poolY + .055, 1.42, .80, .68, p.marble],
    [poolY - .047, 1.49, 1.01, .71, p.ivory],
    [poolY - .22, 1.45, 1.00, .69, p.ivory],
    [poolY - .39, 1.25, .84, .65, p.bevel],
    [-2.91, 1.02, .73, .57, p.bevel],
    [-3.03, .80, .63, .56, p.wall],
  ], x, poolZ - .035));
  gold.push(sideBand([
    [poolY - .050, 1.452, .996, .68, p.goldLight],
    [poolY - .082, 1.507, 1.012, .69, p.gold],
    [poolY - .112, 1.481, 1.001, .69, p.goldShadow],
  ], x, poolZ - .014));
  const outline = roundedFootprint(1.36, .82, .66, 6, 2);
  const top = carvedCourses([[poolY + .061, 1.36, .82, .66, p.pool], [poolY + .049, 1.36, .82, .66, p.poolDeep]], 6, 2);
  // A pale curved reflected edge and a deeper center, with no coplanar water layers.
  const color = top.getAttribute('color');
  const base = new THREE.Color('#2e91ae'), edge = new THREE.Color('#7bc7cd');
  outline.forEach(([u, v], index) => {
    const tint = base.clone().lerp(edge, .38 + v * .28 - Math.abs(u) * .075);
    color.setXYZ(index, tint.r, tint.g, tint.b);
    color.setXYZ(outline.length * 2 + index, tint.r, tint.g, tint.b);
  });
  color.setXYZ(outline.length * 3, base.r, base.g, base.b);
  stone.push(top.translate(x, 0, poolZ - .005));
}

function gardenBalcony(stone: THREE.BufferGeometry[], gold: THREE.BufferGeometry[], x: number) {
  const z = 11.66;
  stone.push(sideBand([
    [-1.856, 1.16, .69, .54, p.marble],
    [-1.941, 1.22, .77, .58, p.ivory],
    [-2.127, 1.19, .75, .57, p.bevel],
    [-2.27, 1.02, .65, .55, p.ivory],
    [-2.56, .88, .56, .47, p.wall],
  ], x, z));
  gold.push(sideBand([
    [-1.909, 1.211, .761, .57, p.goldLight],
    [-1.936, 1.230, .776, .57, p.gold],
    [-1.969, 1.213, .77, .57, p.goldShadow],
  ], x, z));
  stone.push(sideBand([
    [-1.826, .98, .538, .49, '#82a15b'],
    [-1.865, 1.012, .575, .50, '#677d42'],
  ], x, z + .02));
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
      [-.606, 11.01, 1.28, p.shadow], [-1.97, 11.02, 1.25, p.wall],
    ]),
    square([
      [-1.874, 11.62, 1.36, p.marble], [-1.925, 11.82, 1.44, p.ivory], [-2.018, 11.89, 1.50, p.bevel],
      [-2.089, 11.79, 1.55, p.ivory], [-2.238, 11.73, 1.65, p.ivory], [-2.380, 11.56, 1.64, p.bevel],
      [-2.48, 11.33, 1.62, p.wall],
    ]),
  ];
  const gold = [
    square([
      [-.391, 11.46, 1.0, p.goldLight], [-.421, 11.506, 1.03, p.gold], [-.456, 11.453, 1.06, p.goldShadow],
    ]),
    square([
      [-2.002, 11.864, 1.48, p.goldLight], [-2.028, 11.917, 1.49, p.gold], [-2.061, 11.854, 1.52, p.goldShadow],
    ]),
  ];
  const sideStone: THREE.BufferGeometry[] = [], sideGold: THREE.BufferGeometry[] = [];
  const archive = archWall();
  for (const x of arcadeBays) sideStone.push(archive.clone().translate(x, 0, 0));
  archive.dispose();
  dock(sideStone, sideGold);
  for (const x of spillways) landingPool(sideStone, sideGold, x);
  for (const x of [-9.05, -2.63, 2.63, 9.05]) gardenBalcony(sideStone, sideGold, x);
  const masonrySide = mergeParts(sideStone), gildingSide = mergeParts(sideGold);
  const buttress = carvedCourses([
    [-1.923, .89, .74, .52, p.marble, .075],
    [-2.016, .99, .79, .55, p.ivory, .06],
    [-2.130, .96, .77, .55, p.ivory, .02],
    [-2.399, .83, .71, .55, p.ivory, -.14],
    [-2.673, .64, .65, .55, p.bevel, -.30],
    [-2.967, .42, .46, .39, p.wall, -.53],
    [-3.12, .27, .38, .25, p.shadow, -.72],
  ], 9).translate(0, 0, 15.21);
  const buttressInlay = carvedCourses([
    [-2.081, .981, .801, .554, p.goldLight, .045],
    [-2.12, .985, .799, .554, p.gold, .026],
    [-2.159, .948, .783, .555, p.goldShadow, .001],
  ], 9).translate(0, 0, 15.21);
  for (const yaw of foundationSides) {
    stone.push(masonrySide.clone().rotateY(yaw));
    stone.push(buttress.clone().rotateY(yaw + Math.PI / 4));
    gold.push(gildingSide.clone().rotateY(yaw));
    gold.push(buttressInlay.clone().rotateY(yaw + Math.PI / 4));
  }
  masonrySide.dispose();
  gildingSide.dispose();
  buttress.dispose();
  buttressInlay.dispose();
  return { masonry: mergeParts(stone), gilding: mergeParts(gold) };
}
