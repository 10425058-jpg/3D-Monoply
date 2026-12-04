import * as THREE from 'three';
import { archway, column, crown, finial, flag, lantern, pavilion, pond, turret } from './royalArchitecture';
import { BoardModel, royalStone as s } from './royalBoardKit';
import { islandDeckY, islandShore, type MascotIsland } from './mascotIslandPlan';

type Point = [number, number, number];
const blue = '#204c98';
const blueNight = '#17366e';
const marble = '#fff2dd';
const gold = '#f4c779';
const leaves = ['#426f3a', '#648b3e', '#80a647'];
const up = new THREE.Vector3(0, 1, 0);

function beam(m: BoardModel, from: Point, to: Point, diameter: number, tint: string, gilded = false) {
  const line = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = line.length();
  const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, line.normalize()));
  m.add('column', tint, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
    [diameter, length, diameter], [rotation.x, rotation.y, rotation.z], gilded ? 'gilt' : 'satin');
}

function paving(m: BoardModel) {
  for (let stone = 0; stone < 22; stone++) {
    const theta = stone / 22 * Math.PI * 2;
    m.add('box', '#ccb497', [1.841 * Math.sin(theta), islandDeckY + .002, 1.725 * Math.cos(theta)],
      [.011, .005, .260], [0, theta, 0]);
  }
}

function arrivalSteps(m: BoardModel, island: MascotIsland) {
  const inner = islandShore(island, 0) - .015;
  const treads = 6;
  const width = island.seat === 2 ? 1.28 : 1.04;
  for (let index = 0; index < treads; index++) {
    const t = index / (treads - 1), y = THREE.MathUtils.lerp(islandDeckY + .052, -.352, t);
    const z = THREE.MathUtils.lerp(inner, 3.078, t);
    const depth = (3.078 - inner) / (treads - 1) + .032;
    m.box(index % 2 ? s.ivory : marble, 0, (y - .378) / 2, z, width, y + .378, depth);
    m.box(blue, 0, y + .005, z, width * .63, .015, depth + .004);
    for (const x of [-1, 1]) m.gold('box', [x * width * .31, y + .014, z], [.022, .011, depth]);
  }
  for (const x of [-1, 1]) {
    const span = x * (width * .5 + .10);
    beam(m, [span, .067, inner], [span, -.263, 3.06], .086, s.ivory);
    m.add('plinth', s.ivory, [span, -.261, 3.06], [.133, .21, .133]);
    finial(m, span, -.119, 3.06, .052);
  }
}

function balustrade(m: BoardModel, island: MascotIsland, from: number, to: number, height: number) {
  const steps = 7;
  let previous: Point | undefined;
  for (let index = 0; index <= steps; index++) {
    const theta = THREE.MathUtils.lerp(from, to, index / steps);
    const radius = islandShore(island, theta) - .15;
    const x = Math.sin(theta) * radius, z = Math.cos(theta) * radius;
    const top: Point = [x, islandDeckY + height, z];
    if (index === 0 || index === steps) {
      m.add('plinth', s.ivory, [x, islandDeckY + height * .52, z], [.137, height * 1.065, .137]);
      finial(m, x, top[1] + .034, z, .049);
    } else {
      m.add('column', s.ivory, [x, islandDeckY + height * .5, z], [.058, height + .010, .058]);
    }
    if (previous) {
      beam(m, previous, top, .064, marble);
      beam(m, [previous[0], previous[1] + .029, previous[2]], [x, top[1] + .029, z], .021, gold, true);
    }
    previous = top;
  }
}

function posy(m: BoardModel, x: number, y: number, z: number, radius: number, tint: string, seed: number) {
  for (let petal = 0; petal < 5; petal++) {
    const theta = petal * 2 * Math.PI / 5 + seed;
    m.add('bead', tint, [x + Math.cos(theta) * radius * .57, y, z + Math.sin(theta) * radius * .57],
      [radius * .90, radius * .66, radius * .78]);
  }
  m.add('gem', '#ffe2a3', [x, y + radius * .12, z], [radius * .39, radius * .44, radius * .39]);
}

function plantedBed(m: BoardModel, x: number, z: number, width: number, depth: number, angle: number, lawn: string, colors: string[]) {
  const y = islandDeckY;
  const position = (u: number, v: number, lift: number): Point =>
    [x + u * Math.cos(angle) + v * Math.sin(angle), y + lift, z + v * Math.cos(angle) - u * Math.sin(angle)];
  m.add('plinth', s.limestone, position(0, 0, .044), [width * 2.10, .092, depth * 2.10], [0, angle, 0]);
  m.add('plinth', lawn, position(0, 0, .104), [width * 1.99, .064, depth * 1.92], [0, angle, 0]);
  for (let shrub = 0; shrub < 4; shrub++) {
    const u = (shrub - 1.5) * width * .39, v = Math.sin(shrub * 2.04) * depth * .22;
    const [px, py, pz] = position(u, v, .205);
    m.add('round', leaves[shrub % leaves.length], [px, py, pz], [depth * .90, .187, depth * .94]);
    posy(m, px, py + .105, pz, .062 + .021 * (shrub % 2), colors[shrub % colors.length], shrub);
    posy(m, px + .083, py + .065, pz + .039, .054, colors[(shrub + 1) % colors.length], -shrub);
  }
}

function gardenTree(m: BoardModel, x: number, z: number, scale: number) {
  const y = islandDeckY + .044;
  m.add('plinth', s.limestone, [x, y, z], [.57 * scale, .10, .57 * scale]);
  beam(m, [x, y, z], [x + .12 * scale, y + .64 * scale, z - .044 * scale], .115 * scale, '#936349');
  for (let limb = 0; limb < 5; limb++) {
    const theta = limb * 2.39;
    const px = x + Math.cos(theta) * .35 * scale, pz = z + Math.sin(theta) * .34 * scale;
    const py = y + (.68 + .12 * Math.sin(limb)) * scale;
    beam(m, [x + .08 * scale, y + .37 * scale, z], [px, py, pz], .049 * scale, '#a17156');
    m.add('round', limb % 2 ? '#efa1cb' : '#d988b6', [px, py + .11 * scale, pz], [.55 * scale, .38 * scale, .52 * scale]);
    m.add('round', '#ffcee3', [px + Math.cos(theta) * .083 * scale, py + .23 * scale, pz + .062 * scale],
      [.36 * scale, .25 * scale, .34 * scale]);
    m.add('bead', '#ffe0ef', [px - Math.cos(theta) * .092 * scale, py + .27 * scale, pz - .035 * scale],
      [.186 * scale, .13 * scale, .16 * scale]);
  }
  m.add('round', '#f7b5d6', [x + .03 * scale, y + .98 * scale, z - .09 * scale], [.58 * scale, .32 * scale, .52 * scale]);
}

function observatory(m: BoardModel, x: number, z: number) {
  m.add('plinth', s.limestone, [x, .091, z], [1.07, .154, 1.01]);
  m.add('column', s.ivory, [x, .516, z], [.84, .795, .83]);
  m.add('plinth', marble, [x, .941, z], [1.13, .156, 1.05]);
  m.gold('column', [x, 1.025, z], [1.104, .042, 1.032]);
  for (let cap = 0; cap < 8; cap++) {
    const theta = cap * Math.PI / 4;
    m.add('plinth', s.ivory, [x + .474 * Math.sin(theta), 1.121, z + .443 * Math.cos(theta)], [.176, .161, .165]);
  }
  m.add('door', '#315280', [x, .19, z + .406], [.305, .60, .037]);
  m.gold('banner', [x, .648, z + .444], [.38, .48, .032]);
  m.add('banner', blueNight, [x, .658, z + .464], [.331, .406, .020]);
  crown(m, x, .677, z + .488, .64);
  m.add('column', s.brass, [x, 1.173, z], [.12, .26, .12]);
  const start: Point = [x - .36, 1.24, z + .07], end: Point = [x + .39, 1.59, z - .18];
  beam(m, start, end, .143, blueNight);
  const first: Point = [x - .33, 1.254, z + .062], last: Point = [x + .43, 1.61, z - .192];
  beam(m, start, first, .189, gold, true);
  beam(m, end, last, .207, gold, true);
  m.add('bead', '#86d4e4', [last[0] + .014, last[1] + .005, last[2] - .006], [.086, .116, .112]);
}

function griffin(m: BoardModel, island: MascotIsland) {
  archway(m, -.64, islandDeckY, -2.07, 1.66, .87, .26);
  turret(m, -1.56, islandDeckY, -2.03, .274, .86, blueNight);
  observatory(m, 1.627, -1.64);
  m.box(s.limestone, -.49, .162, -2.44, 1.47, .296, .265);
  m.gold('box', [-.49, .304, -2.44], [1.49, .043, .28]);
  for (const x of [-1.06, -.68, -.30, .08]) {
    m.box(s.ivory, x, .416, -2.44, .25, .276, .223);
    m.gold('box', [x, .567, -2.44], [.252, .037, .227]);
  }
  m.gold('banner', [-.64, .679, -2.009], [.432, .55, .046]);
  m.add('banner', blueNight, [-.64, .690, -1.976], [.368, .468, .025]);
  crown(m, -.64, .721, -1.946, .78);
  m.gold('banner', [0, -.567, 3.182], [.54, .377, .076]);
  m.add('banner', blueNight, [0, -.551, 3.230], [.431, .286, .031]);
  crown(m, 0, -.525, 3.254, .82);
  lantern(m, -1.73, .026, -.85, .73);
  lantern(m, 1.81, .026, -.55, .70);
  plantedBed(m, 2.38, -.542, .31, .219, 1.34, island.turf, ['#ffebce', '#aebce9']);
  plantedBed(m, -2.30, -1.042, .34, .209, -.99, island.turf, ['#fdf0dc', '#b5c3f5', '#e8aed3']);
  plantedBed(m, .99, 2.30, .49, .221, .48, island.turf, ['#fdf0dc', '#aebce9']);
}

function moonGate(m: BoardModel, x: number, z: number) {
  for (const dx of [-.56, .56]) column(m, x + dx, .041, z, .76, .176);
  m.add('ring', s.ivory, [x, .878, z], [1.61, 1.55, 1.92]);
  m.gold('ring', [x, .881, z + .104], [1.605, 1.552, .36]);
  m.add('pagoda', '#23518d', [x, 1.522, z - .031], [1.69, .345, .481]);
  m.gold('box', [x, 1.377, z + .002], [1.706, .045, .531]);
  finial(m, x, 1.744, z - .036, .082);
  m.add('gem', '#77c4c7', [x, 1.248, z + .054], [.135, .192, .111]);
  m.gold('column', [x, 1.379, z + .044], [.029, .282, .031]);
}

function qilin(m: BoardModel, island: MascotIsland) {
  moonGate(m, .17, -2.01);
  gardenTree(m, -1.69, -1.67, 1.13);
  gardenTree(m, 1.87, -1.68, .78);
  plantedBed(m, -1.56, -1.94, .53, .35, -.28, island.turf, ['#ffe5f3', '#eaa2cf', '#ffefd9']);
  plantedBed(m, 1.44, -1.63, .51, .34, .28, island.turf, ['#e4cbf4', '#fbe7f4', '#fff5ce']);
  pond(m, 2.09, .016, -.97, 1.01, .87);
  for (const dx of [-.32, .25]) {
    m.add('plinth', '#72a24d', [2.09 + dx, .139, -.71], [.183, .020, .147]);
    posy(m, 2.09 + dx, .161, -.711, .063, '#fbb4dc', dx);
  }
  for (let step = 0; step <= 8; step++) {
    const t = step / 8, x = 1.542 + 1.087 * t, y = .11 + .245 * Math.sin(t * Math.PI);
    m.box(marble, x, y, -1.053, .154, .066, .313);
  }
  for (const z of [-1.223, -.884]) {
    m.add('arch', s.ivory, [2.086, .088, z], [1.10, .54, .043]);
    m.gold('arch', [2.086, .115, z + .027], [1.09, .54, .024]);
    for (const x of [1.56, 2.60]) m.box(s.limestone, x, .117, z, .117, .221, .102);
  }
  plantedBed(m, 1.47, 1.87, .37, .224, -.24, island.turf, ['#ffebde', '#e5afd7']);
  plantedBed(m, -2.30, -.95, .41, .22, -.92, island.turf, ['#ffe2f0', '#e1aff0', '#fff6dc']);
  lantern(m, 1.50, .026, -.98, .51);
  balustrade(m, island, 2.06, 2.75, .225);
}

function carriageCourt(m: BoardModel, island: MascotIsland) {
  archway(m, -.109, islandDeckY, -2.08, 2.10, 1.02, .238);
  for (const side of [-1, 1]) {
    turret(m, -.109 + side * 1.21, islandDeckY, -1.956, .243, 1.16, blue);
    pavilion(m, side * 2.10, islandDeckY, side < 0 ? -1.09 : -.72, .71, .63, blue);
    plantedBed(m, side * 1.19, -1.36, .37, .249, side * .19, island.turf, ['#fff0e1', '#b2c4f1', '#ffccdf']);
    lantern(m, side * 1.46, .026, -1.053, .68);
    flag(m, -.109 + side * .755, .041, -1.938, blue, .90);
  }
  plantedBed(m, -1.04, 2.33, .43, .205, -.43, island.turf, ['#fff2d7', '#e9aad0']);
  plantedBed(m, 2.49, .35, .385, .21, 1.44, island.turf, ['#fff2d7', '#adbdf0', '#e9aad0']);
  m.gold('column', [-.109, 1.973, -1.941], [.427, .050, .407], [Math.PI / 2, 0, 0]);
  m.add('column', blueNight, [-.109, 1.973, -1.904], [.343, .029, .343], [Math.PI / 2, 0, 0]);
  crown(m, -.109, 1.997, -1.875, .80);
  balustrade(m, island, -2.58, -1.77, .261);
  arrivalSteps(m, island);
}

function windShrine(m: BoardModel, x: number, z: number) {
  m.add('plinth', s.limestone, [x, .077, z], [.85, .121, .77]);
  m.add('plinth', marble, [x, .165, z], [.64, .103, .567]);
  archway(m, x, .155, z, .654, .435, .125);
  m.gold('ring', [x, .548, z + .036], [.257, .257, .28]);
  m.gold('column', [x, .662, z + .036], [.023, .073, .023]);
  m.add('gem', '#8cdfe9', [x, .544, z + .046], [.095, .127, .072]);
  for (const side of [-1, 1]) {
    m.add('gem', gold, [x + side * .107, .548, z + .041], [.152, .031, .042], [0, 0, side * .33], 'gilt');
  }
}

function pegasus(m: BoardModel, island: MascotIsland) {
  for (const x of [-1.02, 0, 1.02]) archway(m, x, .029, -2.055, 1.047, .789, .166);
  m.gold('ring', [0, 1.117, -1.934], [.554, .554, .31]);
  m.add('gem', '#76c9e8', [0, 1.128, -1.932], [.206, .224, .077]);
  for (const side of [-1, 1]) {
    windShrine(m, side * 2.105, side < 0 ? -1.18 : -.907);
    plantedBed(m, side * 1.75, -1.66, .42, .247, side * .42, island.turf, ['#d0dcff', '#fbf3da', '#eebcd7']);
    plantedBed(m, side * .98, 2.24, .42, .216, side * .48, island.turf, ['#e6f6ff', '#c1c8f1']);
    lantern(m, side * 1.44, .023, -1.224, .53);
    for (let feather = 0; feather < 3; feather++) {
      m.add('gem', gold, [side * (.43 + feather * .167), islandDeckY + .008, 1.912 + feather * .087],
        [.24, .027, .067], [0, -side * (.42 + feather * .17), 0], 'gilt');
    }
  }
  balustrade(m, island, 1.75, 2.48, .247);
  arrivalSteps(m, island);
}

function vines(m: BoardModel, island: MascotIsland) {
  for (const outlet of island.spillways) {
    const angle = outlet.angle + (island.seat === 1 ? -.27 : .25);
    const rim = islandShore(island, angle);
    for (const side of [-1, 1]) {
      const theta = angle + side * .063;
      const root = (y: number, r: number): Point => [Math.sin(theta) * r, y, Math.cos(theta) * r];
      const [x, y, z] = root(islandDeckY + .055, rim - .144);
      m.add('round', leaves[0], [x, y, z], [.29, .16, .245]);
      let previous: Point = [x, y, z];
      for (let leaf = 1; leaf <= 7; leaf++) {
        const t = leaf / 7, r = rim - .132 + Math.min(t * .92, .161);
        const next = root(.075 - t * (side < 0 ? 1.12 : .83), r);
        next[0] += Math.cos(theta) * Math.sin(t * 6.67 + side) * .077;
        next[2] -= Math.sin(theta) * Math.sin(t * 6.67 + side) * .077;
        beam(m, previous, next, .013, '#52743c');
        const spread = leaf % 2 ? -.038 : .038;
        m.add('bead', leaves[leaf % leaves.length], [next[0] + spread * Math.cos(theta), next[1], next[2] - spread * Math.sin(theta)],
          [.113 - t * .034, .155 - t * .054, .066], [0, theta, spread > 0 ? -.52 : .52]);
        previous = next;
      }
    }
  }
}

const courts = [griffin, qilin, carriageCourt, pegasus];
export function mascotCourt(island: MascotIsland) {
  const model = new BoardModel();
  paving(model);
  courts[island.seat](model, island);
  vines(model, island);
  return model;
}
