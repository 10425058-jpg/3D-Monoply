import * as THREE from 'three';
import { crown, finial, flowerbed, topiary } from './royalArchitecture';
import { BoardModel, royalStone as s } from './royalBoardKit';
import { arcadeBays, basinWater, foundationSides, palaceStone as p, spillways } from './royalFoundationGeometry';

const sapphire = '#164da1';
const foliage = ['#608345', '#80a14c', '#96ac5e'];
const petals = ['#ffefcd', '#e9a3c9', '#c2a2df'];

function archDressing(m: BoardModel, x: number) {
  const spring = -1.222;
  m.add('arch', p.marble, [x, spring, 11.431], [2.48, 1.55, .090]);
  m.add('arch', p.gold, [x, spring, 11.486], [2.35, 1.44, .048], [0, 0, 0], 'gilt');
  m.add('arch', p.ivory, [x, spring, 11.515], [2.16, 1.31, .038]);
  m.add('gem', p.goldLight, [x, -.473, 11.539], [.19, .27, .12], [0, 0, 0], 'gilt');
}

function pier(m: BoardModel, x: number) {
  m.box(p.bevel, x, -1.767, 11.30, .55, .29, .64);
  m.box(p.marble, x, -1.681, 11.39, .53, .092, .54);
  m.add('column', p.ivory, [x, -1.426, 11.49], [.29, .54, .32]);
  m.box(p.marble, x, -1.167, 11.39, .47, .124, .56);
  m.add('box', p.gold, [x, -1.112, 11.565], [.46, .041, .209], [0, 0, 0], 'gilt');
  m.box(p.ivory, x, -.866, 11.346, .22, .51, .325);
  m.add('gem', p.gold, [x, -.808, 11.537], [.13, .20, .055], [0, 0, 0], 'gilt');
}

function pennant(m: BoardModel, x: number) {
  // A short rail goes into the inset panel and carries the pennant's crossbar.
  m.add('door', p.shadow, [x, -1.893, 11.030], [1.23, 1.20, .095]);
  m.add('door', '#a18a86', [x, -1.871, 11.081], [1.08, 1.09, .053]);
  m.add('box', p.goldShadow, [x, -1.078, 11.179], [.63, .071, .217], [0, 0, 0], 'gilt');
  m.add('box', p.gold, [x, -1.101, 11.282], [.873, .045, .074], [0, 0, 0], 'gilt');
  m.add('banner', p.goldLight, [x, -1.430, 11.304], [.71, .685, .036], [0, 0, 0], 'gilt');
  m.add('banner', sapphire, [x, -1.419, 11.330], [.615, .585, .020]);
  crown(m, x, -1.387, 11.349, 1.34);
}

function feedChannel(m: BoardModel, x: number) {
  m.add('door', '#746974', [x, -1.821, 11.028], [1.21, 1.18, .12]);
  m.box(p.bevel, x, -.980, 11.410, 1.25, .19, .917);
  m.box(p.marble, x, -.905, 11.55, 1.17, .104, .625);
  for (const side of [-1, 1]) {
    m.box(p.ivory, x + side * .53, -.838, 11.495, .133, .125, .62);
    m.add('box', p.goldLight, [x + side * .54, -.780, 11.53], [.078, .031, .56], [0, 0, 0], 'gilt');
  }
  m.box(p.bevel, x, basinWater.y - .097, 12.825, 1.00, .164, .487);
  m.box(p.marble, x, basinWater.y + .022, 12.887, .96, .082, .401);
  for (const side of [-1, 1]) {
    m.box(p.ivory, x + side * .444, basinWater.y + .088, 12.93, .123, .12, .37);
    m.add('box', p.gold, [x + side * .442, basinWater.y + .144, 12.93], [.11, .025, .38], [0, 0, 0], 'gilt');
  }
  for (const [offset, depth] of [[-.34, .015], [-.19, .075], [.22, .048], [.34, .016]]) {
    m.light('bead', '#bde9eb', [x + offset, basinWater.y + .067, 12.237 + depth], [.25, .031, .14]);
  }
}

function ribbonVine(m: BoardModel, x: number, y: number, z: number, length: number, side: number) {
  for (let step = 0; step < 6; step++) {
    const t = step / 6;
    const sway = Math.sin(t * 4.7) * .15 * side;
    const next = Math.sin((step + 1) / 6 * 4.7) * .15 * side;
    const height = length / 6;
    const lean = next - sway;
    m.add('box', '#54753e', [x + sway + lean / 2, y - (step + .5) * height, z + .021],
      [.036, Math.hypot(height, lean) + .018, .035], [0, 0, Math.atan2(lean, height)]);
    const spread = step % 2 ? -.060 : .060;
    const size = .154 - t * .056;
    m.add('bead', foliage[step % foliage.length], [x + sway + spread, y - (step + .18) * height, z + .042],
      [size, size * 1.65, size * .56], [.08, .48 * side, (step % 2 ? -.76 : .76) * side]);
    if (step === 2) m.add('bead', '#f6d5c8', [x + sway + .062, y - (step + .2) * height, z + .074], [.092, .086, .068]);
  }
}

function garden(m: BoardModel, x: number, side: number) {
  const y = -1.827;
  topiary(m, x - side * .51, y, 11.63, .60);
  topiary(m, x + side * .52, y, 11.51, .38);
  for (let i = 0; i < 5; i++) {
    const dx = (i - 2) * .17;
    const z = 11.88 + (Math.sin(i * 1.65) + 1) * .075;
    m.add('bead', foliage[i % foliage.length], [x + dx + side * .21, y + .086, z], [.28, .20, .24]);
    for (const [shift, lift, shade] of [[-.077, .173, 0], [.055, .211, 1], [.107, .164, 2]]) {
      m.add('bead', petals[(i + shade + (side > 0 ? 2 : 0)) % petals.length], [x + dx + side * .21 + shift, y + lift, z + .033],
        [.131, .121, .126]);
    }
  }
  const root = x + side * .6;
  m.add('leaf', foliage[0], [root, y + .045, 12.22], [.29, .14, .36]);
  ribbonVine(m, root, y + .071, 12.401, 1.08, side);
}

function upperIvy(m: BoardModel, x: number, side: number) {
  // A planted trough rests on the exterior frieze, below the gameplay deck.
  m.box(p.bevel, x, -.519, 11.541, .62, .129, .324);
  m.add('box', p.gold, [x, -.461, 11.628], [.65, .041, .183], [0, 0, 0], 'gilt');
  flowerbed(m, x, -.461, 11.574, .54, side > 0 ? '#efb8d9' : '#f7e4b1');
  m.add('leaf', foliage[0], [x + side * .109, -.403, 11.741], [.24, .16, .24]);
  ribbonVine(m, x + side * .10, -.398, 11.784, .75, side);
}

function cornerPier() {
  const m = new BoardModel();
  m.add('plinth', p.bevel, [0, -1.965, -.055], [1.89, .229, 1.89]);
  m.add('plinth', p.marble, [0, -1.826, -.03], [1.75, .127, 1.75]);
  m.add('column', p.ivory, [0, -1.1, 0], [1.47, 1.45, 1.47]);
  m.add('plinth', p.marble, [0, -.363, 0], [1.66, .21, 1.66]);
  for (const y of [-1.774, -.429, -.318]) {
    m.add('plinth', p.gold, [0, y, 0], [1.667, .051, 1.667], [0, 0, 0], 'gilt');
  }
  m.add('door', p.bevel, [0, -1.70, .67], [.57, 1.0, .090]);
  m.add('door', p.ivory, [0, -1.67, .722], [.43, .879, .037]);
  m.add('gem', p.gold, [0, -1.169, .755], [.14, .24, .068], [0, 0, 0], 'gilt');
  finial(m, 0, -1.45, .755, .061);
  m.add('gem', p.goldLight, [0, -2.433, .386], [.25, .348, .121], [0, 0, 0], 'gilt');
  m.add('gem', '#55aace', [0, -2.424, .439], [.135, .217, .059]);
  return m;
}

export function addFoundationArchitecture(board: BoardModel) {
  const side = new BoardModel();
  for (const x of arcadeBays) {
    archDressing(side, x);
    if (spillways.some(at => at === x)) feedChannel(side, x);
    else if (x !== 0) pennant(side, x);
  }
  for (const x of [-10.43, -7.45, -4.47, -1.49, 1.49, 4.47, 7.45, 10.43]) pier(side, x);
  for (const x of [-9.05, -2.63, 2.63, 9.05]) garden(side, x, Math.sign(x));
  upperIvy(side, -4.47, -1);
  upperIvy(side, 7.45, 1);
  const corner = cornerPier();
  for (const yaw of foundationSides) {
    board.place(side, [0, 0, 0], yaw);
    const position = new THREE.Vector3(10.89, 0, 10.89).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    board.place(corner, position.toArray(), yaw + Math.PI / 4);
  }
}
