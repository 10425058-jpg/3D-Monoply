import * as THREE from 'three';
import { crown, finial, flowerbed, lantern } from './royalArchitecture';
import { BoardModel, royalStone as s } from './royalBoardKit';
import { cornerFacing, palaceStone as p } from './royalFoundationGeometry';
import {
  arcadeBays, aqueducts, basinLip, basins, foundationSides, keelFloor, lowerTerrace, terraceGardens, terraceRim, upperTerrace,
} from './royalFoundationPlan';

type Point = [number, number, number];
const sapphire = '#174f9d';
const greens = ['#416f3c', '#668f3b', '#91b447'];
const blooms = ['#fff5dc', '#eaa4cf', '#bb9be3', '#f7bdcf'];
const up = new THREE.Vector3(0, 1, 0);

function rail(m: BoardModel, from: Point, to: Point, width: number, color: string, gilded = false) {
  const direction = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = direction.length();
  const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
  m.add('box', color, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
    [width, length + .013, width], [rotation.x, rotation.y, rotation.z], gilded ? 'gilt' : 'satin');
}

function pier(m: BoardModel, x: number) {
  const y = upperTerrace.y;
  m.box(p.bevel, x, y + .102, 11.333, .64, .254, .66);
  m.box(p.marble, x, y + .244, 11.465, .56, .105, .53);
  m.gold('box', [x, y + .294, 11.487], [.51, .038, .49]);
  m.add('column', p.ivory, [x, -1.905, 11.544], [.35, 1.068, .34]);
  m.box(p.ivory, x, -1.33, 11.466, .48, .155, .56);
  m.gold('box', [x, -1.238, 11.545], [.505, .051, .46]);
  m.box(p.bevel, x, -.895, 11.367, .244, .51, .335);
  m.add('gem', p.goldLight, [x, -.820, 11.553], [.17, .263, .089], [0, 0, 0], 'gilt');
}

function banner(m: BoardModel, x: number, y: number, z: number, width: number, height: number) {
  const bar = y + height * .49;
  m.gold('box', [x, bar, z - .083], [width * .62, .078, .26]);
  m.gold('box', [x, bar - .01, z + .009], [width + .18, .068, .079]);
  m.add('banner', p.goldLight, [x, y, z], [width, height, .039], [0, 0, 0], 'gilt');
  m.add('banner', sapphire, [x, y + .023, z + .028], [width - .088, height - .113, .023]);
  crown(m, x, y + .045, z + .049, width * 1.84);
  for (const side of [-1, 1]) finial(m, x + side * (width + .156) / 2, bar, z + .008, .068);
}

function aqueductDetails(m: BoardModel) {
  for (const { x, width } of aqueducts) {
    m.add('door', '#695c78', [x, -2.69, 11.041], [1.88, 2.06, .132]);
    m.add('door', '#917a83', [x, -1.008, 11.268], [width + .15, .68, .148]);
    for (const side of [-1, 1]) {
      const edge = x + side * (width * .5 + .08);
      m.box(p.marble, edge, -.872, 11.652, .166, .173, .67);
      m.gold('box', [edge, -.782, 11.653], [.139, .039, .616]);
      m.add('gem', p.goldLight, [edge, -.868, 11.981], [.104, .146, .076], [0, 0, 0], 'gilt');
    }
  }
  for (const basin of basins) for (const side of [-1, 1]) {
    const edge = basin.x + side * (basin.mouth + .037);
    const z = basinLip(basin) - .021;
    m.box(p.ivory, edge, basin.y + .050, z, .122, .149, .404);
    m.gold('box', [edge, basin.y + .128, z - .007], [.131, .037, .36]);
    finial(m, edge, basin.y + .078, z + .184, .061);
  }
}

function garland(m: BoardModel, root: Point, rim: number, length: number, phase: number) {
  const [x, y, z] = root;
  let last = root;
  for (let step = 1; step <= 9; step++) {
    const t = step / 9, across = Math.min(t / .33, 1);
    const fall = Math.max(0, (t - .33) / .67);
    const sway = Math.sin(t * 7.2 + phase) * (.13 + .08 * fall) * Math.sin(t * Math.PI * .87);
    const next: Point = [x + sway, y - .068 * across - length * fall,
      THREE.MathUtils.lerp(z, rim + .068, across) + .111 * fall];
    rail(m, last, next, .028 - t * .012, '#52703a');
    const direction = step % 2 ? 1 : -1;
    const spread = (.099 - t * .038) * direction;
    const size = .188 - t * .088;
    m.add('bead', greens[(step + phase) % greens.length], [next[0] + spread, next[1] + .031, next[2] + .035],
      [size, size * 1.48, size * .57], [.18, -.31 * direction, -.86 * direction]);
    if (step === 4 || step === 7) m.add('bead', '#d3df81', [next[0] - spread * .55, next[1] + .053, next[2] + .061],
      [.103, .130, .068], [.07, .2, direction * .77]);
    last = next;
  }
}

function cypress(m: BoardModel, x: number, y: number, z: number, size: number) {
  m.add('column', '#88634b', [x, y + .135 * size, z], [.110 * size, .30 * size, .107 * size]);
  m.add('round', greens[0], [x, y + .30 * size, z], [.57 * size, .47 * size, .53 * size]);
  m.add('round', '#52883d', [x + .025 * size, y + .54 * size, z], [.46 * size, .46 * size, .43 * size]);
  m.add('round', greens[1], [x, y + .738 * size, z], [.32 * size, .38 * size, .33 * size]);
  m.add('spire', greens[1], [x, y + .925 * size, z], [.20 * size, .29 * size, .20 * size]);
}

function rosette(m: BoardModel, x: number, y: number, z: number, radius: number, color: string, turn: number) {
  for (let petal = 0; petal < 5; petal++) {
    const angle = petal * 2 * Math.PI / 5 + turn;
    m.add('bead', color, [x + Math.cos(angle) * radius * .59, y, z + Math.sin(angle) * radius * .59],
      [radius * .91, radius * .63, radius * .80]);
  }
  m.add('gem', '#ffd475', [x, y + radius * .11, z], [radius * .44, radius * .35, radius * .46]);
}

function garden(m: BoardModel, site: typeof terraceGardens[number], index: number, yaw: number) {
  const { x, z, width, depth, terrace } = site;
  const y = terrace.y + .105;
  const phase = index + Math.round(yaw / (Math.PI / 2)) + 2;
  const main = width > .75;
  cypress(m, x - width * .55, y, z - depth * .23, main ? 1.03 : .68);
  if (main) cypress(m, x + width * .53, y, z - depth * .26, .64);

  for (let shrub = 0; shrub < 4; shrub++) {
    const dx = width * (.59 * shrub / 3 - .13);
    const dz = depth * (.30 + .27 * Math.sin(shrub * 1.73 + phase));
    const lift = .131 + .026 * Math.sin(shrub * 4.3 + phase);
    m.add('round', greens[(shrub + phase) % greens.length], [x + dx, y + lift, z + dz], [.349, .29, .357]);
    rosette(m, x + dx - .050, y + lift + .141, z + dz + .033, .095 + .017 * (shrub % 2),
      blooms[(phase + shrub) % blooms.length], phase + shrub);
    if (main) rosette(m, x + dx + .102, y + lift + .092, z + dz + .119, .068,
      blooms[(phase + shrub + 2) % blooms.length], -phase + shrub);
  }

  for (const side of [-1, 1]) {
    const vineX = x + side * width * .56, rootZ = z + depth * .46;
    const rim = terraceRim(terrace, vineX);
    if (rim >= rootZ && rim - rootZ < .65) {
      m.add('leaf', greens[0], [vineX, y + .056, rootZ], [.30, .167, .33]);
      garland(m, [vineX, y + .078, rootZ], rim, (terrace === upperTerrace ? .86 : 1.25) + side * .10, phase);
    }
  }
  if (index === 0 || index === 6) {
    const lx = x + width * .68, lz = z - depth * .42;
    m.add('plinth', p.bevel, [lx, y + .022, lz], [.25, .069, .25]);
    lantern(m, lx, y + .052, lz, .74);
  }
}

function stair(m: BoardModel) {
  const treads = 12, top = upperTerrace.y + .027, bottom = lowerTerrace.y + .030;
  const point = (t: number): Point => [2.60 + .43 * t + .58 * t * t, THREE.MathUtils.lerp(top, bottom, t), 12.17 + 1.22 * t];
  for (let step = 0; step <= treads; step++) {
    const t = step / treads;
    const [x, y, z] = point(t);
    const base = lowerTerrace.y - .12;
    const turn = Math.atan2(.43 + 1.16 * t, 1.22);
    m.add('box', step % 2 ? p.ivory : p.marble, [x, (y + base) / 2, z], [.89, y - base, .236], [0, turn, 0]);
    m.add('box', p.bevel, [x + .111 * Math.sin(turn), y - .022, z + .111 * Math.cos(turn)],
      [.899, .039, .041], [0, turn, 0]);
  }
  for (const side of [-1, 1]) {
    const parapet = (t: number): Point => {
      const [x, y, z] = point(t);
      const turn = Math.atan2(.43 + 1.16 * t, 1.22);
      return [x + side * .456 * Math.cos(turn), y + .106, z - side * .456 * Math.sin(turn)];
    };
    for (let step = 0; step < 5; step++) {
      const from = parapet(step / 5), to = parapet((step + 1) / 5);
      rail(m, from, to, .154, p.ivory);
      rail(m, [from[0], from[1] + .074, from[2]], [to[0], to[1] + .074, to[2]], .036, p.goldLight, true);
    }
    const [x, y, z] = parapet(1);
    m.add('plinth', p.ivory, [x, y + .040, z], [.253, .301, .261]);
    finial(m, x, y + .211, z, .083);
  }
  for (let slab = 0; slab < 6; slab++) {
    const t = slab / 5;
    m.add('plinth', slab % 2 ? '#ebd6b6' : '#dfc6a3',
      [3.72 + t * .72, lowerTerrace.y + .009, 13.51 + Math.sin(t * Math.PI) * .075], [.19, .026, .252], [0, .55, 0]);
  }
}

function upperIvy(m: BoardModel, x: number, side: number) {
  m.box(p.bevel, x, -.531, 11.543, .64, .135, .34);
  m.gold('box', [x, -.478, 11.639], [.68, .043, .18]);
  flowerbed(m, x, -.466, 11.581, .54, side > 0 ? '#eeb9d8' : '#fff0c6');
  m.add('leaf', greens[0], [x + side * .11, -.397, 11.747], [.24, .15, .24]);
  garland(m, [x + side * .11, -.385, 11.762], 11.829, .61, side + 1);
}

const cornerOffset = 10.89;
function cornerPier() {
  const m = new BoardModel();
  m.add('plinth', p.bevel, [0, -1.985, -.055], [1.96, .265, 1.96]);
  m.add('plinth', p.marble, [0, -1.836, -.03], [1.82, .143, 1.82]);
  m.add('column', p.ivory, [0, -1.089, 0], [1.48, 1.45, 1.48]);
  m.add('plinth', p.marble, [0, -.365, 0], [1.66, .212, 1.66]);
  for (const y of [-1.961, -1.776, -.429, -.319]) {
    m.add('plinth', p.gold, [0, y, 0], [1.68, .054, 1.68], [0, 0, 0], 'gilt');
  }
  m.add('door', p.goldShadow, [0, -1.748, .699], [.67, 1.027, .083], [0, 0, 0], 'gilt');
  m.add('door', p.marble, [0, -1.696, .752], [.481, .897, .045]);
  m.add('gem', p.goldLight, [0, -1.168, .800], [.182, .295, .072], [0, 0, 0], 'gilt');
  finial(m, 0, -1.487, .796, .109);

  const badgeY = -3.473, badgeZ = cornerFacing(0, badgeY) - Math.SQRT2 * cornerOffset;
  m.add('gem', p.goldShadow, [0, badgeY, badgeZ + .026], [.333, .598, .112], [.21, 0, 0], 'gilt');
  m.add('gem', p.goldLight, [0, badgeY, badgeZ + .090], [.242, .454, .078], [.21, 0, 0], 'gilt');
  for (const side of [-1, 1]) finial(m, side * .176, badgeY - .028, badgeZ + .049, .074);

  const y = -6.13, z = cornerFacing(0, y) - Math.SQRT2 * cornerOffset;
  m.add('gem', p.goldLight, [0, y, z + .046], [.49, .661, .19], [.64, 0, 0], 'gilt');
  m.add('gem', '#3cbcdc', [0, y - .006, z + .142], [.315, .464, .14], [.64, 0, 0]);
  return m;
}

function keel(m: BoardModel) {
  m.add('plinth', '#a28ba2', [0, keelFloor, 0], [4.90, .223, 4.90]);
  m.gold('plinth', [0, keelFloor - .103, 0], [4.40, .077, 4.40]);
  m.add('plinth', '#3e5d88', [0, keelFloor - .159, 0], [4.07, .081, 4.07]);
  m.gold('ring', [0, keelFloor - .203, 0], [4.13, 4.13, .35], [Math.PI / 2, 0, 0]);
  for (let point = 0; point < 8; point++) {
    const angle = point * Math.PI / 4;
    m.gold('gem', [Math.cos(angle) * 1.02, keelFloor - .202, Math.sin(angle) * 1.02],
      [point % 2 ? .80 : 1.01, .093, .202], [0, -angle, 0]);
  }
  m.add('gem', '#57aabb', [0, keelFloor - .237, 0], [.61, .267, .61]);
}

export function addFoundationArchitecture(board: BoardModel) {
  const side = new BoardModel();
  for (const x of arcadeBays) {
    side.add('gem', p.goldLight, [x, -.438, 11.541], [.254, .315, .139], [0, 0, 0], 'gilt');
    side.add('gem', s.sapphire, [x, -.450, 11.623], [.071, .107, .043]);
    if (x && !aqueducts.some(inlet => inlet.x === x)) {
      side.add('door', '#8d7680', [x, -2.70, 11.07], [1.33, 1.96, .096]);
      banner(side, x, -1.752, 11.38, .72, 1.205);
    }
  }
  for (const x of [-10.43, -7.45, -4.47, -1.49, 1.49, 4.47, 7.45, 10.43]) pier(side, x);
  banner(side, -4.47, -1.724, 11.763, .796, 1.49);
  side.add('banner', p.goldLight, [0, -3.28, 12.335], [.698, 1.18, .103], [.19, 0, 0], 'gilt');
  side.add('banner', sapphire, [0, -3.257, 12.398], [.555, 1.016, .043], [.19, 0, 0]);
  crown(side, 0, -3.205, 12.448, 1.37);
  aqueductDetails(side);
  upperIvy(side, -7.45, -1);
  upperIvy(side, 7.45, 1);
  stair(side);
  const corner = cornerPier();
  for (const yaw of foundationSides) {
    const greenery = new BoardModel();
    terraceGardens.forEach((site, index) => garden(greenery, site, index, yaw));
    board.place(greenery, [0, 0, 0], yaw);
    board.place(side, [0, 0, 0], yaw);
    const position = new THREE.Vector3(cornerOffset, 0, cornerOffset).applyAxisAngle(up, yaw);
    board.place(corner, position.toArray(), yaw + Math.PI / 4);
  }
  keel(board);
}
