import * as THREE from 'three';
import {
  carvedColumn, detail, garden, gilt, ivory, lantern, mouldedArch, moulding, navy, portico,
  profile, rail, sapphire, sapphireRoof, stair, turret, type Court,
} from './mascotIslandCraft';
import { flowerMound, royalGardens } from './mascotIslandGardens';
import { buildMonument, celestialCrest, heraldry } from './mascotIslandMonument';
import {
  courtRadius, forecourtAngle, galleryY, islandDeckY, islandShore, outletBench, promenadeRadius, promenadeY, shorePoint,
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
      const edge = (angle: number) => Math.min(row ? 2.77 : 2.019, courtRadius(island, angle) - .036);
      const farA = edge(start), farB = edge(end);
      if (Math.min(farA, farB) - inner < .056) continue;
      const points = [shorePoint(start, inner), shorePoint(start, farA), shorePoint(end, farB), shorePoint(end, inner)];
      const tile = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
      court.add('painted', new THREE.ShapeGeometry(tile), palette[(index * 7 + island.seat) % palette.length],
        [0, islandDeckY + .004, 0], undefined, [-Math.PI / 2, 0, 0]);
    }
  }
  for (const radius of [1.744, 1.927]) {
    const points = Array.from({ length: 45 }, (_, index) => {
      const theta = index * Math.PI * 2 / 44;
      const [x, z] = shorePoint(theta, Math.min(radius, courtRadius(island, theta) - .075));
      return [x, islandDeckY + .010, z] as IslandVector;
    });
    moulding(court, 'painted', '#d9a963', points, .009);
  }
  const width = [1.085, .901, 1.088, 1.075][island.seat];
  const theta = forecourtAngle(island);
  const [footX, footZ] = shorePoint(theta, promenadeRadius(island, theta) - .195);
  const [topX, topZ] = shorePoint(theta, courtRadius(island, theta) + .029);
  stair(court, [footX, promenadeY, footZ], [topX, islandDeckY, topZ], 7, width, true);
  stair(court, [-.03, islandDeckY, -1.414], [-.03, galleryY, -1.921], 6, .766, true);

  const motifRadius = promenadeRadius(island, theta) - .148;
  const [markX, markZ] = shorePoint(theta, motifRadius);
  m.gold('plinth', [markX, promenadeY + .008, markZ], [width * .88, .020, .223], [0, theta, 0]);
  m.add('plinth', '#1c4699', [markX, promenadeY + .020, markZ], [width * .812, .012, .202], [0, theta, 0]);
  for (const side of [-1, 0, 1]) m.gold('gem', [markX + side * .113 * Math.cos(theta), promenadeY + .033,
    markZ - side * .113 * Math.sin(theta)], [side ? .076 : .123, .014, .054], [0, theta, 0]);
  const [crestX, crestZ] = shorePoint(theta, promenadeRadius(island, theta) - .013);
  heraldry(court, island.seat, crestX, -.690, crestZ, .452, theta);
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
  const columnY = y + .094, crownY = columnY + .649;
  for (const [dx, dz] of [[-.60, -.50], [.60, -.50], [-.60, .50], [.60, .50]]) {
    carvedColumn(court, x + dx * r, columnY, z + dz * r, .646, .117);
  }
  for (const side of [-1, 1]) {
    mouldedArch(court, x, columnY + .486, z + side * r * .52, r * 1.30, .225, .080);
  }
  const rim = dome ? 0 : r * .623;
  profile(court, 'painted', ivory, [x, crownY, z], [[r * .73, -.012], [r * 1.021, .036],
    [r * 1.044, .09], [r * .95, .136], [rim, .136], [rim, .032]], undefined, 24);
  if (dome) sapphireRoof(court, x, crownY + .130, z, r * .96, .423);
  else {
    profile(court, 'metal', gilt, [x, crownY + .133, z],
      [[r * .96, -.016], [r * .967, .010], [r * .947, .022]], undefined, 24);
    heraldry(court, 3, x, crownY + .144, z + r * .92, .209);
    for (const [dx, dz] of [[-.60, -.50], [.60, -.50], [-.60, .50], [.60, .50]]) {
      const px = x + dx * r, pz = z + dz * r;
      m.add('plinth', ivory, [px, crownY + .178, pz], [.102, .096, .103]);
      finial(m, px, crownY + .249, pz, .058);
    }
  }
  const lanternZ = dome ? z : z + r * .64;
  m.gold('column', [x, crownY - .054, lanternZ], [.038, .234, .038]);
  m.light('gem', '#ffe7ad', [x, crownY - .191, lanternZ], [.122, .202, .122]);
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

function terraceGarden(court: Court, island: MascotIsland, start: number, end: number, y: number,
  flowers: readonly string[]) {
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
    flowerMound(court, [x, h - .046, z], .202 + .034 * Math.sin(cluster * 1.9), flowers, cluster + start);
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
  const gate = { x: -.04, z: -2.24, spring: 1.49, rise: .766 };
  const crest = galleryY + gate.spring + gate.rise + .063;
  portico(court, gate.x, galleryY, gate.z, 2.03, gate.spring, gate.rise, .308);
  drapes(court, gate.x, gate.z + .17, crest - .11, .754);
  heraldry(court, 2, gate.x, crest, gate.z + .210, .620);
  finial(m, gate.x, crest + .30, gate.z + .225, .119);
  m.gold('column', [gate.x, crest - .34, gate.z + .082], [.038, .275, .037]);
  m.light('gem', '#ffe5a1', [gate.x, crest - .49, gate.z + .081], [.157, .226, .155]);
  for (const side of [-1, 1]) {
    const sweep = (dx: number, dy: number): IslandVector => [gate.x + side * dx, crest + dy, gate.z + .198];
    const carving = [sweep(.16, -.022), sweep(.31, -.022), sweep(.52, -.100), sweep(.65, -.086),
      sweep(.69, -.008), sweep(.65, .033), sweep(.596, .019)];
    moulding(court, 'painted', ivory, carving, .057);
    moulding(court, 'metal', gilt, carving.map(([x, y, z]) => [x, y, z + .043]), .020);
    m.gold('bead', sweep(.596, .019), [.070, .067, .112]);
    turret(court, gate.x + side * 1.152, galleryY, -2.101, .280, 2.05);
    rotunda(court, side * 2.062, galleryY, -1.176, .431, true);
    garden(court, side * 1.766, galleryY, -1.513, .333, .263, rose, 2.2);
    lantern(court, side * .504, .018, -1.671, .565);
    flag(m, side * .751, galleryY + .063, -1.983, sapphire, 1.16);
  }
  terraceGarden(court, island, 1.305, 1.693, islandDeckY, pearl);
  cypress(court, 2.44, .085, .369, .91);
  cypress(court, -1.57, galleryY, -1.522, .88);
  garden(court, -1.154, .018, 2.035, .298, .213, rose, .63);
  arcRail(court, island, 1.90, 2.27, galleryY, .137);
  arcRail(court, island, 4.03, 4.32, galleryY, .137);
}

function sweptRoof(court: Court, x: number, y: number, z: number, width: number, rise: number) {
  const depth = width * .521;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  const { model: m } = court;
  const rows = 5, columns = 8;
  for (const [side, [ax, az]] of corners.entries()) {
    const [bx, bz] = corners[(side + 1) % corners.length];
    const point = (t: number, slope: number): IslandVector => {
      const spread = THREE.MathUtils.lerp(1, .27, slope);
      const cornerLift = .123 * Math.abs(t * 2 - 1) ** 3 * (1 - slope) ** 2;
      return [x + THREE.MathUtils.lerp(ax, bx, t) * width * spread / 2,
        y + rise * slope ** 1.68 + cornerLift,
        z + THREE.MathUtils.lerp(az, bz, t) * depth * spread / 2];
    };
    const positions: number[] = [], indices: number[] = [], colors: number[] = [];
    const tint = new THREE.Color(sapphire), shade = new THREE.Color();
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
      positions.push(...point(column / columns, row / rows));
      colors.push(...shade.copy(tint).multiplyScalar(.79 + .32 * row / rows + (column % 2) * .10).toArray());
      if (row && column) {
        const index = row * (columns + 1) + column;
        indices.push(index - columns - 2, index - 1, index, index - columns - 2, index, index - columns - 1);
      }
    }
    const roof = new THREE.BufferGeometry();
    roof.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roof.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    roof.setIndex(indices);
    roof.computeVertexNormals();
    court.add('painted', roof);
    moulding(court, 'metal', gilt, Array.from({ length: columns + 1 }, (_, index) => point(index / columns, 0)), .025);
    moulding(court, 'metal', gilt, Array.from({ length: rows + 1 }, (_, index) => point(0, index / rows)), .015);
  }
  m.add('plinth', navy, [x, y - .021, z], [width * .794, .088, depth * .812]);
  m.add('plinth', sapphire, [x, y + rise - .021, z], [width * .306, .076, depth * .306]);
}

function sacredPavilion(court: Court, x: number, z: number) {
  const { model: m } = court;
  m.add('plinth', s.limestone, [x, galleryY + .053, z], [1.51, .113, .746]);
  for (const dx of [-.513, .513]) for (const dz of [-.23, .23]) {
    carvedColumn(court, x + dx, galleryY + .10, z + dz, 1.034, .162);
  }
  mouldedArch(court, x, galleryY + .841, z + .243, 1.211, .293, .150);
  m.gold('ring', [x, galleryY + .787, z + .32], [.646, .628, .246]);
  m.add('gem', '#82d4d2', [x, galleryY + .787, z + .337], [.163, .211, .113]);
  m.gold('column', [x, galleryY + 1.01, z + .335], [.019, .259, .026]);
  sweptRoof(court, x, galleryY + 1.17, z, 1.64, .354);
  sweptRoof(court, x, galleryY + 1.53, z, 1.218, .413);
  m.gold('spire', [x, galleryY + 1.968, z], [.199, .104, .191]);
  finial(m, x, galleryY + 2.044, z, .135);
  heraldry(court, 1, x, galleryY + 1.188, z + .407, .388);
}

function lotusBridge(court: Court, island: MascotIsland) {
  const { model: m } = court;
  const lotus = island.spillways.find(outlet => outlet.head === 'pond')!;
  const { angle, rim, headY } = outletBench(island, lotus);
  const radius = rim - .547;
  const at = (u: number, y: number, r: number): IslandVector =>
    [Math.sin(angle) * r + Math.cos(angle) * u, y, Math.cos(angle) * r - Math.sin(angle) * u];
  for (const [u, radial, tone] of [
    [-.38, .209, '#f5aada'], [-.16, .283, '#ffd0e4'], [.31, .232, '#f69ed2'], [.418, -.227, '#ffc9e5'],
    [-.337, -.275, '#ffc5e4'],
  ] as const) {
    m.add('plinth', '#6d9d4b', at(u, headY + .003, radius + radial), [.178, .013, .141], [0, u * 3, 0]);
    detail(court, 'bloom', tone, at(u, headY + .032, radius + radial), [.167, .189, .161], [0, u * 2, 0]);
  }
  const rise = .266, spring = headY + .023, center = radius - .066, width = 1.246;
  const planks = Array.from({ length: 13 }, (_, step) => {
    const t = step / 12;
    const u = (t - .5) * width, deck = spring + rise * Math.sin(Math.PI * t);
    m.add('box', step % 2 ? s.marble : ivory, at(u, deck - .029, center), [.105, .060, .254], [0, angle, 0]);
    return { u, deck };
  });
  for (const side of [-1, 1]) {
    const [x, y, z] = at(0, spring, center + side * .126);
    rail(court, planks.map(({ u, deck }) => at(u, deck, center + side * .131)), .186);
    mouldedArch(court, x, y, z, width, rise, .058, angle);
    m.add('plinth', s.limestone, at(side * (width / 2 + .078), .065, center), [.243, .155, .328], [0, angle, 0]);
  }
}
function qilin(court: Court, island: MascotIsland) {
  const { model: m } = court;
  sacredPavilion(court, -.261, -2.169);
  lotusBridge(court, island);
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
  portico(court, -.048, galleryY, -2.19, 1.484, 1.267, .654, .244);
  celestialCrest(court, -.048, 2.419, -2.015);
  m.gold('column', [-.048, 1.999, -2.066], [.030, .427, .030]);
  for (const roll of [0, .83, -.83]) {
    m.gold('ring', [-.048, 1.706, -2.066], [.415, .409, .174], [0, roll, roll * .63]);
  }
  m.light('gem', '#cff7ff', [-.048, 1.706, -2.062], [.117, .168, .102]);
  for (const side of [-1, 1]) {
    portico(court, side * 1.123, galleryY, -1.992, 1.01, .826, .336, .171, side * -.448);
    rotunda(court, side * 2.139, galleryY, -1.088, .431, side < 0);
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
  turret(court, -1.128, galleryY, -2.043, .352, 1.826);
  const x = 1.316, z = -1.82, wall = 1.432, top = galleryY + wall;
  turret(court, x, galleryY, z, .439, wall, false);
  const drum = (y: number) => profile(court, 'painted', '#e6c6a4', [x, y, z], [[.423, -.019], [.44, 0],
    [.43, .026], [.419, .032]], undefined, 12);
  drum(galleryY + .441);
  drum(top - .232);
  for (let corner = 0; corner < 8; corner++) {
    const theta = corner * Math.PI / 4;
    const [dx, dz] = shorePoint(theta, .432);
    m.add('plinth', ivory, [x + dx, top + .058, z + dz], [.177, .122, .16], [0, theta, 0]);
    m.gold('box', [x + dx, top + .117, z + dz], [.162, .030, .152], [0, theta, 0]);
  }
  m.add('column', s.brass, [x, top + .116, z], [.122, .223, .122]);
  const lens: IslandVector[] = [[x - .355, top + .212, z + .089], [x + .522, top + .518, z - .244]];
  moulding(court, 'painted', navy, lens, .079);
  moulding(court, 'metal', gilt, [lens[0], [x - .198, top + .249, z + .042]], .091);
  moulding(court, 'metal', gilt, [[x + .385, top + .469, z - .190], lens[1]], .115);
  m.light('bead', '#85c9dc', [x + .527, top + .527, z - .248], [.135, .125, .135]);
  heraldry(court, 0, x, galleryY + .84, z + .429, .537);
  portico(court, -.176, galleryY, -2.212, 1.672, 1.198, .609, .268);
  heraldry(court, 0, -.176, 2.286, -2.012, .543);
  for (const side of [-1, 1]) {
    const px = -.122 + side * .993, wallZ = -2.473;
    m.box(s.limestone, px, galleryY + .239, wallZ, .722, .491, .242);
    m.gold('box', [px, galleryY + .482, wallZ], [.725, .038, .246]);
    for (const dx of [-.264, 0, .264]) m.box(ivory, px + dx, galleryY + .572, wallZ, .148, .182, .213);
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

const courts = [griffin, qilin, carriage, pegasus];

export function buildMascotCourt(add: IslandAdd, island: MascotIsland, details: IslandDetail[]) {
  const court: Court = { add, model: new BoardModel(), details };
  plaza(court, island);
  buildMonument(court, island.seat);
  courts[island.seat](court, island);
  royalGardens(court, island);
  return court.model;
}
