import * as THREE from 'three';
import { crown, finial, flowerbed, lantern, topiary } from './royalArchitecture';
import { BoardModel, royalStone as s } from './royalBoardKit';
import {
  arcadeBays, basinWater, cornerFacing, foundationSides, lowerBasinWater, lowerTerrace,
  palaceStone as p, spillways, terraceGardens, terraceRim, upperTerrace,
} from './royalFoundationGeometry';

type Point = [number, number, number];
const sapphire = '#194b9c';
const foliage = ['#406e40', '#618f46', '#8ba859'];
const petals = ['#fff4dc', '#efa6c9', '#c4a1e1', '#f3c6df'];
const up = new THREE.Vector3(0, 1, 0);

function rail(m: BoardModel, from: Point, to: Point, width: number, color: string, gilded = false) {
  const direction = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = direction.length();
  const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
  m.add('box', color, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
    [width, length + .012, width], [rotation.x, rotation.y, rotation.z], gilded ? 'gilt' : 'satin');
}

function pier(m: BoardModel, x: number) {
  m.box(p.bevel, x, -2.124, 11.323, .59, .22, .60);
  m.box(p.marble, x, -1.993, 11.467, .50, .105, .47);
  m.add('column', p.ivory, [x, -1.631, 11.535], [.295, .685, .31]);
  m.box(p.ivory, x, -1.264, 11.467, .41, .141, .52);
  m.gold('box', [x, -1.182, 11.552], [.456, .048, .40]);
  m.box(p.bevel, x, -.869, 11.363, .219, .481, .315);
  m.add('gem', p.goldLight, [x, -.818, 11.548], [.17, .23, .073], [0, 0, 0], 'gilt');
}

function pennant(m: BoardModel, x: number) {
  const long = Math.abs(x) < 5;
  const height = long ? .95 : .71, width = long ? .76 : .64;
  m.add('door', '#8c747b', [x, -2.15, 11.056], [1.31, 1.55, .083]);
  m.add('door', '#ad9189', [x, -2.142, 11.102], [1.16, 1.40, .037]);
  m.gold('box', [x, -1.034, 11.216], [.60, .075, .24]);
  m.gold('box', [x, -1.043, 11.342], [width + .15, .046, .079]);
  const y = -1.071 - height * .48;
  m.add('banner', p.goldLight, [x, y, 11.369], [width, height, .037], [0, 0, 0], 'gilt');
  m.add('banner', sapphire, [x, y + .014, 11.393], [width - .069, height - .079, .019]);
  crown(m, x, y + .064, 11.412, long ? 1.42 : 1.17);
  for (const side of [-1, 1]) finial(m, x + side * (width + .12) / 2, -1.04, 11.362, .057);
}

function spillwayHardware(m: BoardModel, x: number) {
  m.add('door', '#71627a', [x, -2.19, 11.045], [1.63, 1.56, .118]);
  m.add('door', '#8d7581', [x, -.997, 11.231], [1.19, .64, .091]);
  for (const direction of [-1, 1]) {
    m.box(p.marble, x + direction * .63, -.879, 11.641, .128, .163, .59);
    m.gold('box', [x + direction * .632, -.797, 11.636], [.115, .038, .55]);
  }
  for (const basin of [basinWater, lowerBasinWater]) {
    const center = x + Math.sign(x) * basin.shift;
    for (const side of [-1, 1]) {
      const railX = center + side * (basin.mouth + .036);
      m.box(p.ivory, railX, basin.y + .043, basin.rim - .011, .119, .132, .39);
      m.gold('box', [railX, basin.y + .115, basin.rim - .012], [.119, .033, .39]);
      m.add('gem', p.goldLight, [railX, basin.y + .073, basin.rim + .195], [.094, .114, .052], [0, 0, 0], 'gilt');
    }
  }
}

function garland(m: BoardModel, root: Point, rim: number, length: number, phase: number) {
  const [x, y, z] = root;
  const sway = (t: number) => Math.sin(t * 5.5 + phase) * .15 * Math.sin(t * Math.PI * .88);
  let last = root;
  for (let step = 1; step <= 9; step++) {
    const t = step / 9, across = Math.min(t / .34, 1);
    const hanging = Math.max(0, (t - .34) / .66);
    const next: Point = [x + sway(t), y - .051 * across - length * hanging,
      THREE.MathUtils.lerp(z, rim + .061, across) + .065 * hanging];
    rail(m, last, next, .031 - t * .013, '#486c3b');
    const spread = step % 2 ? .060 : -.059;
    const size = .163 - t * .078;
    m.add('bead', foliage[step % foliage.length], [next[0] + spread, next[1] + .03, next[2] + .025],
      [size, size * 1.48, size * .64], [.19, -.32 * Math.sign(spread), -Math.sign(spread) * .75]);
    if (step === 2 || step === 5) m.add('bead', petals[(step + Math.round(phase)) % petals.length],
      [next[0] - spread * .44, next[1] + .056, next[2] + .057], [.108, .094, .088]);
    last = next;
  }
}

function garden(m: BoardModel, site: typeof terraceGardens[number], index: number, yaw: number) {
  const { x, z, width, depth, terrace } = site;
  const y = terrace.y + .033;
  const height = terrace === upperTerrace ? .87 : .62;
  topiary(m, x - width * .56, y, z - depth * .24, height);
  m.add('leaf', foliage[0], [x + width * .34, y + .11, z - depth * .23], [.55, .31, .48]);
  const variety = index + Math.round(yaw / (Math.PI / 2)) + 2;
  for (let i = 0; i < 5; i++) {
    const dx = (i - 1.75) * width * .27;
    const dz = .062 + Math.sin(i * 1.7 + variety) * depth * .29;
    const lift = .104 + Math.sin(i * 2.3 + index) * .035;
    m.add(i % 2 ? 'bead' : 'round', foliage[(i + index) % foliage.length], [x + dx, y + lift, z + dz], [.35, .29, .35]);
    for (const [offset, high, color] of [[-.083, .10, 0], [.047, .148, 1], [.10, .069, 2]]) {
      const size = .114 + .051 * Math.sin(i * 1.25 + color * 3.9 + variety) ** 2;
      m.add(color === 1 ? 'round' : 'bead', petals[(i + color + variety) % petals.length], [x + dx + offset, y + lift + high, z + dz + .046],
        [size * 1.22, size, size]);
    }
  }
  const vineX = x - Math.sign(x) * width * .62;
  const rootZ = z + depth * .63;
  const rim = terraceRim(terrace, vineX);
  if (rim - rootZ < .85) {
    m.add('leaf', foliage[index % foliage.length], [vineX, y + .061, rootZ], [.27, .153, .31]);
    garland(m, [vineX, y + .076, rootZ], rim, terrace === upperTerrace ? .84 : 1.11, variety);
  }
}

function stair(m: BoardModel) {
  const treads = 9, top = upperTerrace.y + .024, bottom = lowerTerrace.y + .026;
  const point = (t: number): Point => [2.58 + .44 * t, THREE.MathUtils.lerp(top, bottom, t), 12.67 + 1.16 * t];
  for (let step = 0; step <= treads; step++) {
    const [x, y, z] = point(step / treads);
    const base = lowerTerrace.y - .10;
    m.box(step % 2 ? p.ivory : p.marble, x, (y + base) / 2, z, .79, y - base, .185);
    m.box(p.bevel, x, y - .018, z + .092, .81, .033, .045);
  }
  for (const side of [-1, 1]) {
    const [x0, y0, z0] = point(0), [x1, y1, z1] = point(1);
    const dx = side * .42;
    rail(m, [x0 + dx, y0 + .083, z0], [x1 + dx, y1 + .105, z1], .13, p.ivory);
    rail(m, [x0 + dx, y0 + .14, z0], [x1 + dx, y1 + .162, z1], .037, p.goldLight, true);
    m.add('plinth', p.ivory, [x1 + dx, y1 + .14, z1], [.25, .29, .24]);
    finial(m, x1 + dx, y1 + .31, z1, .065);
  }
  for (let slab = 0; slab < 6; slab++) {
    const t = slab / 5;
    m.add('plinth', slab % 2 ? '#ecd7b4' : '#e2caa7', [3.03 + t * 1.22, lowerTerrace.y + .007, 13.93 + Math.sin(t * Math.PI) * .09],
      [.221, .027, .281], [0, Math.PI * (.14 + t * .09), 0]);
  }
  m.add('plinth', p.bevel, [3.70, lowerTerrace.y + .026, 13.47], [.24, .065, .24]);
  lantern(m, 3.70, lowerTerrace.y + .05, 13.47, .52);
}

function upperIvy(m: BoardModel, x: number, side: number) {
  m.box(p.bevel, x, -.53, 11.539, .63, .13, .33);
  m.gold('box', [x, -.477, 11.627], [.67, .039, .166]);
  flowerbed(m, x, -.469, 11.574, .54, side > 0 ? '#e8ace0' : '#fff0c6');
  m.add('leaf', foliage[0], [x + side * .11, -.40, 11.739], [.24, .15, .24]);
  garland(m, [x + side * .11, -.385, 11.762], 11.827, .68, side + 1);
}

function cornerPier() {
  const m = new BoardModel();
  m.add('plinth', p.bevel, [0, -1.985, -.055], [1.92, .264, 1.92]);
  m.add('plinth', p.marble, [0, -1.836, -.03], [1.81, .138, 1.81]);
  m.add('column', p.ivory, [0, -1.095, 0], [1.49, 1.46, 1.49]);
  m.add('plinth', p.marble, [0, -.365, 0], [1.66, .212, 1.66]);
  for (const y of [-1.961, -1.776, -.429, -.319]) {
    m.add('plinth', p.gold, [0, y, 0], [1.68, .052, 1.68], [0, 0, 0], 'gilt');
  }
  m.add('door', p.goldShadow, [0, -1.744, .686], [.66, 1.021, .076], [0, 0, 0], 'gilt');
  m.add('door', p.marble, [0, -1.691, .731], [.48, .884, .040]);
  m.add('gem', p.goldLight, [0, -1.175, .771], [.177, .284, .079], [0, 0, 0], 'gilt');
  finial(m, 0, -1.474, .771, .11);

  const y = -4.132, r = cornerFacing(0, y) - Math.hypot(10.89, 10.89);
  m.add('gem', p.goldLight, [0, y, r + .034], [.38, .49, .165], [.56, 0, 0], 'gilt');
  m.add('gem', '#51acd6', [0, y - .003, r + .106], [.231, .326, .12], [.56, 0, 0]);
  return m;
}

function keel(m: BoardModel) {
  m.add('plinth', '#887492', [0, -6.64, 0], [4.38, .17, 4.38]);
  m.gold('plinth', [0, -6.716, 0], [3.93, .065, 3.93]);
  m.add('plinth', '#686393', [0, -6.757, 0], [3.65, .070, 3.65]);
  m.gold('ring', [0, -6.798, 0], [3.57, 3.57, .32], [Math.PI / 2, 0, 0]);
  for (let point = 0; point < 8; point++) {
    const angle = point * Math.PI / 4;
    m.gold('gem', [Math.cos(angle) * .90, -6.796, Math.sin(angle) * .90], [.77, .082, .162], [0, -angle, 0]);
  }
  m.add('gem', '#52a6c9', [0, -6.812, 0], [.56, .196, .56]);
}

function keystone(m: BoardModel, x: number) {
  m.add('gem', p.goldLight, [x, -.454, 11.529], [.23, .29, .13], [0, 0, 0], 'gilt');
  m.add('gem', s.sapphire, [x, -.46, 11.605], [.065, .105, .045]);
}

export function addFoundationArchitecture(board: BoardModel) {
  const side = new BoardModel();
  for (const x of arcadeBays) {
    keystone(side, x);
    if (spillways.some(at => at === x)) spillwayHardware(side, x);
    else if (x) pennant(side, x);
  }
  for (const x of [-10.43, -7.45, -4.47, -1.49, 1.49, 4.47, 7.45, 10.43]) pier(side, x);
  upperIvy(side, -4.47, -1);
  upperIvy(side, 7.45, 1);
  side.add('banner', p.goldLight, [0, -2.93, 12.333], [.714, 1.03, .105], [.206, 0, 0], 'gilt');
  side.add('banner', sapphire, [0, -2.922, 12.396], [.570, .873, .045], [.206, 0, 0]);
  crown(side, 0, -2.88, 12.446, 1.35);
  stair(side);
  const corner = cornerPier();
  for (const yaw of foundationSides) {
    const greenery = new BoardModel();
    terraceGardens.forEach((site, index) => garden(greenery, site, index, yaw));
    board.place(greenery, [0, 0, 0], yaw);
    board.place(side, [0, 0, 0], yaw);
    const position = new THREE.Vector3(10.89, 0, 10.89).applyAxisAngle(up, yaw);
    board.place(corner, position.toArray(), yaw + Math.PI / 4);
  }
  keel(board);
}
