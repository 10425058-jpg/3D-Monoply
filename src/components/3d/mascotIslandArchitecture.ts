import * as THREE from 'three';
import {
  carvedColumn, detail, garden, gilt, greens, ivory, lantern, mouldedArch, moulding, navy, portico,
  profile, rail, sapphire, sapphireRoof, stair, turret, type Court,
} from './mascotIslandCraft';
import { buildMonument, heraldry } from './mascotIslandMonument';
import {
  courtRadius, forecourtAngle, galleryY, islandDeckY, islandShore, promenadeRadius, promenadeY, shorePoint,
  type MascotIsland,
} from './mascotIslandPlan';
import type { IslandDetail, IslandVector } from './mascotIslandDetails';
import { finial, flag } from './royalArchitecture';
import { BoardModel, royalStone as s } from './royalBoardKit';
import type { IslandAdd } from './playerIslandGeometry';

const rose = ['#ffc2df', '#f6dde3', '#db93c8', '#fff1cc'];
const pearl = ['#f5e4f3', '#c2d0fd', '#fff2d6', '#b5c9ee'];
const violets = ['#f0a9dd', '#d2b0f4', '#ffffda', '#f2c3e5'];

function plaza(court: Court, island: MascotIsland) {
  const { model: m } = court;
  const stones = ['#f8e7ce', '#f0d8bd', '#faead4', '#efdbc4'];
  const apronStones = ['#f3dfc7', '#eed8be', '#f8e5cb', '#f5dec3'];
  const tiles = 40, arc = 2 * Math.PI / tiles;
  for (const [row, palette] of [stones, apronStones].entries()) {
    for (let index = 0; index < tiles; index++) {
      const start = (index + row * .5) * arc + .004, end = (index + 1 + row * .5) * arc - .004;
      const inner = row ? 2.035 : 1.549;
      const edge = (angle: number) => row ? Math.min(2.77, courtRadius(island, angle) - .07) : 2.019;
      const farA = edge(start), farB = edge(end);
      if (Math.min(farA, farB) - inner < .056) continue;
      const points = [shorePoint(start, inner), shorePoint(start, farA), shorePoint(end, farB), shorePoint(end, inner)];
      const tile = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
      court.add('painted', new THREE.ShapeGeometry(tile), palette[(index * 7 + island.seat) % palette.length],
        [0, islandDeckY + .004, 0], undefined, [-Math.PI / 2, 0, 0]);
    }
  }
  for (const r of [1.784, 2.015]) {
    court.add('painted', new THREE.TorusGeometry(r, .0095, 4, 48), '#bea379',
      [0, islandDeckY + .006, 0], undefined, [Math.PI / 2, 0, 0]);
  }
  const theta = forecourtAngle(island);
  const [footX, footZ] = shorePoint(theta, promenadeRadius(island, theta) - .195);
  const [topX, topZ] = shorePoint(theta, courtRadius(island, theta) + .029);
  stair(court, [footX, promenadeY, footZ], [topX, islandDeckY, topZ], 7,
    island.seat === 2 ? .918 : .75, island.seat !== 1);
  stair(court, [-.03, islandDeckY, -1.414], [-.03, galleryY, -1.921], 6, .646, island.seat !== 1);

  const motifRadius = promenadeRadius(island, theta) - .148;
  const [markX, markZ] = shorePoint(theta, motifRadius);
  m.add('plinth', island.seat === 1 ? '#6b9a61' : navy,
    [markX, promenadeY + .012, markZ], [.50, .021, .188], [0, theta, 0]);
  m.gold('gem', [markX, promenadeY + .034, markZ], [.133, .019, .067], [0, theta, 0]);
  const [crestX, crestZ] = shorePoint(theta, promenadeRadius(island, theta) - .013);
  heraldry(court, island.seat, crestX, -.670, crestZ, .353, theta);

  for (const side of [-1, 1]) {
    const angle = theta + side * .382;
    const [x, z] = shorePoint(angle, promenadeRadius(island, angle) - .268);
    if (island.spillways.every(outlet => Math.abs(outlet.angle - angle) > .15)) {
      garden(court, x, promenadeY, z, .381, .198, island.seat === 1 ? violets : pearl, .8 + side * .21);
    }
  }
}

function arcRail(court: Court, island: MascotIsland, start: number, end: number, y: number, radius: number) {
  rail(court, Array.from({ length: 9 }, (_, index) => {
    const theta = THREE.MathUtils.lerp(start, end, index / 8);
    const [x, z] = shorePoint(theta, islandShore(island, theta) - radius);
    return [x, y, z];
  }), .218);
}

function rotunda(court: Court, x: number, y: number, z: number, r: number, dome: boolean) {
  const { model: m } = court;
  profile(court, 'painted', '#ead0ae', [x, islandDeckY, z], [[0, -.019], [r * .59, -.019],
    [r * .83, y * .31], [r * .93, y * .81], [r, y - .014]], undefined, 18);
  profile(court, 'painted', s.limestone, [x, y, z], [[0, -.028], [r * 1.06, -.028],
    [r * 1.12, .046], [r * 1.03, .102], [0, .102]], undefined, 20);
  const columnY = y + .094;
  for (const [dx, dz] of [[-.60, -.50], [.60, -.50], [-.60, .50], [.60, .50]]) {
    carvedColumn(court, x + dx * r, columnY, z + dz * r, .572, .113);
  }
  for (const side of [-1, 1]) {
    mouldedArch(court, x, columnY + .442, z + side * r * .52, r * 1.30, .208, .080);
  }
  const rim = dome ? 0 : r * .623;
  profile(court, 'painted', ivory, [x, columnY + .575, z], [[r * .73, -.012], [r * 1.021, .036],
    [r * 1.044, .09], [r * .95, .136], [rim, .136], [rim, .032]], undefined, 24);
  if (dome) sapphireRoof(court, x, columnY + .705, z, r * .96, .342);
  else {
    profile(court, 'metal', gilt, [x, columnY + .708, z],
      [[r * .96, -.016], [r * .967, .010], [r * .947, .022]], undefined, 24);
    heraldry(court, 3, x, columnY + .719, z + r * .92, .172);
    for (const [dx, dz] of [[-.60, -.50], [.60, -.50], [-.60, .50], [.60, .50]]) {
      const px = x + dx * r, pz = z + dz * r;
      m.add('plinth', ivory, [px, columnY + .753, pz], [.102, .096, .103]);
      finial(m, px, columnY + .824, pz, .058);
    }
  }
  const lanternZ = dome ? z : z + r * .64;
  m.gold('column', [x, columnY + .575, lanternZ], [.038, .202, .038]);
  m.light('gem', '#ffe7ad', [x, columnY + .462, lanternZ], [.102, .161, .103]);
}

function drapes(court: Court, x: number, z: number, top: number, width: number) {
  for (const side of [-1, 1]) {
    const positions: number[] = [], indices: number[] = [];
    for (let row = 0; row <= 4; row++) for (let col = 0; col <= 10; col++) {
      const t = col / 10, v = row / 4;
      const dx = .04 + width * t + .12 * v * Math.sin(Math.PI * t * .84);
      const y = top - .28 * t ** 2 - v * (.053 + .52 * t ** 1.42);
      positions.push(x + dx * side, y, z + .028 * Math.sin(t * 16) * v + .042 * Math.sin(t * 3));
      if (row && col) {
        const a = (row - 1) * 11 + col - 1;
        indices.push(a, a + 11, a + 1, a + 1, a + 11, a + 12);
      }
    }
    const cloth = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    cloth.setIndex(indices);
    cloth.computeVertexNormals();
    court.add('painted', cloth, sapphire);
    moulding(court, 'metal', gilt, Array.from({ length: 11 }, (_, i) => positions.slice((44 + i) * 3, (45 + i) * 3) as IslandVector), .011);
  }
}

function blossomTree(court: Court, x: number, y: number, z: number, scale: number) {
  const { model: m } = court;
  m.add('plinth', s.limestone, [x, y + .040, z], [.38 * scale, .086 * scale, .37 * scale]);
  for (let branch = 0; branch < 5; branch++) {
    const theta = branch * 2.39996, height = (.64 + .105 * Math.sin(2.46 * branch)) * scale;
    const px = x + .29 * Math.cos(theta) * scale, pz = z + .26 * Math.sin(theta) * scale;
    moulding(court, 'painted', '#906242', [[x, y + .040, z], [x + .04, y + height * .62, z + .065],
      [px, y + height, pz]], (branch ? .021 : .061) * scale);
    m.add('round', branch % 2 ? '#eba6ca' : '#e196b7', [px, y + height + .112 * scale, pz],
      [.44 * scale, .289 * scale, .43 * scale]);
    for (let blossom = 0; blossom < 4; blossom++) {
      const a = blossom * 2.39996 + theta, r = (.064 + blossom * .042) * scale;
      detail(court, 'bloom', blossom % 2 ? '#fbc4da' : '#ffe5f3',
        [px + Math.cos(a) * r, y + height + (.22 - blossom * .021) * scale, pz + Math.sin(a) * r],
        [.17 * scale, .132 * scale, .17 * scale], [.34, a, .28]);
    }
  }
}

function terraceGarden(court: Court, island: MascotIsland, start: number, end: number, y: number,
  flowers: readonly string[]) {
  const { model: m } = court;
  const outline = (t: number, span: number, lift: number): IslandVector => {
    const a = THREE.MathUtils.lerp(start, end, t);
    const width = .512 * Math.sin(Math.PI * t) ** .67;
    const edge = courtRadius(island, a) - (y === galleryY ? .211 : .135);
    const [x, z] = shorePoint(a, edge - width * span);
    return [x, y + lift, z];
  };
  const edge = Array.from({ length: 12 }, (_, index) => outline(index / 11, 0, .098));
  const inside = Array.from({ length: 12 }, (_, index) => outline(index / 11, 1, .098));
  const bank = new THREE.Shape([...edge, ...inside.slice().reverse()].map(([x, , z]) => new THREE.Vector2(x, -z)));
  const bed = new THREE.ExtrudeGeometry(bank, { depth: .084, bevelEnabled: false, curveSegments: 1, steps: 1 });
  court.add('painted', bed, s.limestone, [0, y - .011, 0], undefined, [-Math.PI / 2, 0, 0]);
  court.add('painted', new THREE.ShapeGeometry(bank), island.turf, [0, y + .081, 0], undefined, [-Math.PI / 2, 0, 0]);
  moulding(court, 'painted', ivory, edge, .033);
  moulding(court, 'metal', gilt, edge.map(([x, h, z]) => [x, h + .026, z]), .011);
  for (let cluster = 0; cluster < 7; cluster++) {
    const t = .123 + cluster * .125, span = .53 + .16 * Math.cos(cluster * 2.81);
    const [x, h, z] = outline(t, span, .141);
    m.add('round', greens[cluster % greens.length], [x, h, z], [.198, .149, .193]);
    for (let leaf = 0; leaf < 3; leaf++) {
      detail(court, 'leaf', greens[(cluster + leaf) % greens.length], [x, h + .045, z], [.143, .187, .129],
        [.92, cluster + leaf * 2.1, 0]);
    }
    detail(court, 'bloom', flowers[cluster % flowers.length], [x, h + .078, z], [.176, .162, .167]);
  }
}

function cypress(court: Court, x: number, y: number, z: number, height: number) {
  const { model: m } = court;
  m.add('plinth', ivory, [x, y + .034, z], [.268, .074, .264]);
  profile(court, 'painted', '#47813f', [x, y + .059, z], [[0, 0], [.088, .007], [.143, .146],
    [.118, .321], [.093, .421], [.052, .61], [.019, .713], [0, .765]], [.86, height, .86], 12);
  profile(court, 'painted', '#65963f', [x + .021, y + .114, z + .025], [[.085, 0], [.113, .096],
    [.061, .236], [.038, .39], [0, .618]], [.87, height, .79], 12);
}

function carriage(court: Court, island: MascotIsland) {
  const { model: m } = court;
  portico(court, -.04, galleryY, -2.24, 1.94, .990, .61, .272);
  drapes(court, -.04, -2.083, 1.938, .685);
  heraldry(court, 2, -.04, 2.005, -1.997, .448);
  for (const side of [-1, 1]) {
    turret(court, -.04 + side * 1.105, galleryY, -2.105, .275, 1.391);
    rotunda(court, side * 2.062, galleryY, -1.146, .409, true);
    garden(court, side * 1.766, galleryY, -1.513, .333, .263, rose, 2.2);
    lantern(court, side * .504, .018, -1.671, .565);
    flag(m, side * .717, galleryY, -2.040, sapphire, .87);
  }
  terraceGarden(court, island, 1.172, 1.693, islandDeckY, pearl);
  cypress(court, 2.44, .085, .369, .91);
  cypress(court, -1.57, galleryY, -1.522, .88);
  garden(court, -1.154, .018, 2.035, .298, .213, rose, .63);
  arcRail(court, island, 1.90, 2.27, galleryY, .137);
  arcRail(court, island, 4.03, 4.32, galleryY, .137);
}

function sacredPavilion(court: Court, x: number, z: number) {
  const { model: m } = court;
  m.add('plinth', s.limestone, [x, galleryY + .053, z], [1.51, .113, .746]);
  for (const dx of [-.513, .513]) for (const dz of [-.23, .23]) {
    carvedColumn(court, x + dx, galleryY + .10, z + dz, .832, .152);
  }
  mouldedArch(court, x, galleryY + .709, z + .243, 1.015, .249, .130);
  m.gold('ring', [x, galleryY + .620, z + .32], [.585, .560, .235]);
  m.add('gem', '#8bd3cd', [x, galleryY + .620, z + .337], [.125, .171, .100]);
  m.gold('column', [x, galleryY + .81, z + .335], [.018, .212, .022]);
  for (const [top, size] of [[galleryY + .96, 1.53], [galleryY + 1.28, 1.13]]) {
    m.add('pagoda', sapphire, [x, top + .173, z], [size, .36, size * .514]);
    m.gold('box', [x, top + .018, z], [size * 1.036, .046, size * .543]);
    m.box(navy, x, top + .063, z, size * .93, .053, size * .493);
  }
  finial(m, x, galleryY + 1.69, z, .116);
  heraldry(court, 1, x, galleryY + .976, z + .358, .323);
}

function lotusBridge(court: Court) {
  const { model: m } = court;
  const x = 2.078, z = -.720, y = islandDeckY;
  profile(court, 'painted', ivory, [x, y, z],
    [[0, -.019], [1.02, -.019], [1.022, .072], [.944, .186], [.84, .169], [.82, .112], [0, .112]], [.536, 1, .618], 30);
  profile(court, 'metal', gilt, [x, y, z], [[.965, .139], [.968, .161], [.945, .174]], [.536, 1, .618], 30);
  m.light('column', '#3fabc2', [x, y + .124, z], [.982, .026, 1.133]);
  for (let lily = 0; lily < 4; lily++) {
    const px = x + (lily - 1.5) * .187, pz = z + .338 + (lily % 2) * -.063;
    m.add('plinth', '#78a454', [px, y + .141, pz], [.183, .011, .134]);
    detail(court, 'bloom', lily % 2 ? '#ffdcee' : '#f49dcc', [px, y + .157, pz], [.166, .18, .160], [0, lily, 0]);
  }
  const bridgeZ = z - .147, archRise = .245;
  const points = Array.from({ length: 11 }, (_, step) => {
    const t = step / 10;
    const px = x + (t - .5) * 1.142, top = y + .12 + archRise * Math.sin(Math.PI * t);
    m.box(step % 2 ? s.marble : ivory, px, top - .026, bridgeZ, .116, .057, .283);
    return [px, top, bridgeZ] as IslandVector;
  });
  for (const side of [-1, 1]) {
    const dz = side * .157;
    rail(court, points.map(([px, top, pz]) => [px, top, pz + dz]), .156);
    mouldedArch(court, x, y + .119, bridgeZ + dz, 1.134, archRise, .060);
  }
}

function qilin(court: Court, island: MascotIsland) {
  const { model: m } = court;
  sacredPavilion(court, -.261, -2.169);
  blossomTree(court, -1.757, galleryY, -1.512, 1.08);
  blossomTree(court, 1.50, galleryY, -1.747, .84);
  lotusBridge(court);
  garden(court, -2.416, .018, -.952, .413, .248, violets, 1.56);
  garden(court, -.986, galleryY, -2.42, .365, .278, pearl, .69);
  garden(court, 1.226, galleryY, -2.053, .420, .264, rose, .37);
  terraceGarden(court, island, 1.30, 1.65, islandDeckY, violets);
  terraceGarden(court, island, 3.76, 4.33, galleryY, rose);
  cypress(court, -2.03, galleryY, -1.249, .74);
  lantern(court, -1.386, .018, -1.607, .553);
  for (const side of [-1, 1]) {
    const x = side * 1.32, z = -1.127;
    m.add('round', ivory, [x, .147, z], [.382, .257, .278]);
    m.add('round', ivory, [x + side * .176, .093, z + .041], [.365, .155, .238]);
    moulding(court, 'metal', gilt, Array.from({ length: 10 }, (_, point) => {
      const t = point / 9, a = t * 2.3 * Math.PI;
      return [x + Math.sin(a) * .12 * t, .15 + Math.cos(a) * .12 * t, z + .147];
    }), .011);
  }
  arcRail(court, island, 2.67, 3.15, galleryY, .128);
  arcRail(court, island, 3.56, 3.92, galleryY, .16);
}

function pegasus(court: Court, island: MascotIsland) {
  const { model: m } = court;
  portico(court, 0, galleryY, -2.23, 1.27, .851, .475, .210);
  heraldry(court, 3, 0, 1.693, -2.066, .380);
  m.gold('column', [0, 1.400, -2.04], [.028, .301, .028]);
  for (const roll of [0, .83, -.83]) {
    m.gold('ring', [0, 1.148, -2.040], [.319, .316, .165], [0, roll, roll * .63]);
  }
  m.light('gem', '#bbeaf9', [0, 1.145, -2.036], [.094, .136, .082]);
  for (const side of [-1, 1]) {
    portico(court, side * 1.021, galleryY, -1.969, .979, .641, .29, .171, side * -.437);
    rotunda(court, side * 2.163, galleryY, -1.031, .415, false);
    garden(court, side * 1.536, galleryY, -1.61, .413, .277, pearl, .34 + side * .18);
    lantern(court, side * 1.639, .018, -.901, .543);
    for (let feather = 0; feather < 4; feather++) {
      const x = side * (1.07 + feather * .164), z = 1.50 - feather * .17;
      m.gold('gem', [x, .023, z], [.226, .011, .066], [0, side * (.68 + feather * .13), 0]);
    }
  }
  garden(court, 1.275, .018, 1.823, .329, .256, pearl, 2.2);
  terraceGarden(court, island, 1.177, 1.674, islandDeckY, pearl);
  terraceGarden(court, island, 4.031, 4.37, galleryY, pearl);
  arcRail(court, island, 2.05, 2.37, galleryY, .130);
  arcRail(court, island, 3.94, 4.32, galleryY, .140);
}

function griffin(court: Court, island: MascotIsland) {
  const { model: m } = court;
  turret(court, -1.125, galleryY, -2.063, .365, 1.397);
  const x = 1.35, z = -1.78, top = galleryY + 1.108;
  turret(court, x, galleryY, z, .427, 1.108, false);
  for (let corner = 0; corner < 8; corner++) {
    const theta = corner * Math.PI / 4;
    const [dx, dz] = shorePoint(theta, .432);
    m.add('plinth', ivory, [x + dx, top + .058, z + dz], [.177, .122, .16], [0, theta, 0]);
    m.gold('box', [x + dx, top + .117, z + dz], [.162, .030, .152], [0, theta, 0]);
  }
  m.add('column', s.brass, [x, top + .116, z], [.122, .223, .122]);
  const lens: IslandVector[] = [[x - .30, top + .211, z + .081], [x + .415, top + .478, z - .193]];
  moulding(court, 'painted', navy, lens, .079);
  moulding(court, 'metal', gilt, [lens[0], [x - .198, top + .249, z + .042]], .091);
  moulding(court, 'metal', gilt, [[x + .307, top + .437, z - .149], lens[1]], .109);
  m.light('bead', '#85c9dc', [x + .420, top + .491, z - .197], [.131, .120, .131]);
  heraldry(court, 0, x, galleryY + .63, z + .412, .509);
  portico(court, -.176, galleryY, -2.212, 1.516, .831, .489, .238);
  heraldry(court, 0, -.176, 1.741, -2.032, .436);
  for (const side of [-1, 1]) {
    const px = -.172 + side * .762, wallZ = -2.473;
    m.box(s.limestone, px, galleryY + .198, wallZ, .448, .411, .242);
    m.gold('box', [px, galleryY + .389, wallZ], [.468, .038, .232]);
    for (const dx of [-.128, .127]) m.box(ivory, px + dx, galleryY + .476, wallZ, .128, .186, .213);
    flag(m, side * .491 - .170, galleryY + .033, -2.016, navy, 1.01);
  }
  garden(court, 2.267, .018, -.689, .407, .339, pearl, .74);
  garden(court, -2.260, .018, -.951, .382, .269, rose, .39);
  terraceGarden(court, island, 1.178, 1.664, islandDeckY, pearl);
  cypress(court, -1.73, galleryY, -1.46, .855);
  cypress(court, 2.16, galleryY, -1.214, 1.08);
  lantern(court, 2.184, .018, -.122, .619);
  arcRail(court, island, 1.82, 2.15, galleryY, .14);
}

function trailingPlants(court: Court, island: MascotIsland) {
  for (const [index, outlet] of island.spillways.entries()) {
    const angle = outlet.angle + (index % 2 ? -.235 : .235);
    for (const side of [-1, 1]) {
      const theta = angle + side * .036;
      const rim = promenadeRadius(island, theta);
      const path = Array.from({ length: 8 }, (_, step) => {
        const t = step / 7;
        const a = theta + .029 * Math.sin(t * 5 + side);
        const [x, z] = shorePoint(a, rim - .116 + Math.min(t * .49, .155));
        return [x, promenadeY + .045 - t * (side > 0 ? 1.03 : .76), z] as IslandVector;
      });
      moulding(court, 'painted', '#548045', path, .014);
      for (const [step, [x, y, z]] of path.entries()) {
        for (const direction of [-1, 1]) detail(court, 'leaf', greens[(step + index + (direction > 0 ? 1 : 0)) % greens.length],
          [x + direction * .062 * Math.cos(theta), y + .030, z - direction * .062 * Math.sin(theta)],
          [.136, .193 - step * .010, .105], [.30, theta, direction * .65]);
      }
      const [x, y, z] = path[0];
      detail(court, 'bloom', rose[2 + index % 2], [x, y + .040, z], [.108, .098, .108]);
    }
  }
}

const courts = [griffin, qilin, carriage, pegasus];

export function buildMascotCourt(add: IslandAdd, island: MascotIsland, details: IslandDetail[]) {
  const court: Court = { add, model: new BoardModel(), details };
  plaza(court, island);
  buildMonument(court, island.seat);
  courts[island.seat](court, island);
  trailingPlants(court, island);
  return court.model;
}
