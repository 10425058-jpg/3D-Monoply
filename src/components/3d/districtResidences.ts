import type { District } from '../../data/boardData';
import type { ArcadeLevel } from '../../types/game';
import { DevelopmentModel } from './propertyDevelopmentKit';
import {
  balcony, banner, basin, blossom, entry, garden, gardenGlass, honeyGlass, lakeGlass, lanternTower,
  mass, opening, pinnacle, post, roof, roofShadow, sides, sideWindows, stairs, windows, type Block,
} from './propertyDevelopmentDetails';
import { royalStone as s } from './royalBoardKit';

type ResidenceLevel = Exclude<ArcadeLevel, 0>;
const walnut = '#704339';
const jade = '#38745e';
const rosewood = '#aa536b';
const sandstone = '#ddae81';

function timberGable(m: DevelopmentModel, x: number, y: number, z: number, w: number, h: number) {
  m.add('gable', s.ivory, [x, y, z], [w, h, .034]);
  m.add('gable', roofShadow, [x, y + h * .83, z - .018], [w * .29, h * .25, .110]);
  for (const side of sides) m.add('box', walnut, [x + side * w * .215, y + h * .51, z + .023],
    [.028, Math.hypot(w * .44, h * .86), .019], [0, 0, side * Math.atan2(w * .44, h * .86)]);
  m.box(walnut, x, y + h * .27, z + .025, w * .70, .025, .023);
  m.add('diamond', s.gold, [x, y + h * .47, z + .039], [.067, .074, .019]);
}

function chimney(m: DevelopmentModel, x: number, y: number, z: number, height: number) {
  m.box(s.shade, x, y + height / 2, z, .085, height, .093);
  m.box(walnut, x, y + height + .015, z, .110, .039, .112);
  m.gild('box', [x, y + height + .036, z], [.102, .016, .106]);
}

function orchardVilla(m: DevelopmentModel, level: ResidenceLevel) {
  const villa: Block = { x: .07, y: .148, z: -.085, w: [.61, .82, 1.04][level - 1],
    h: [.30, .59, .84][level - 1], d: .43 };
  mass(m, villa);
  roof(m, villa, level === 1 ? 'gable' : 'mansard', level === 3 ? .24 : .19);
  const face = villa.z + villa.d / 2;
  timberGable(m, villa.x + (level === 1 ? -.10 : 0), villa.y + villa.h - .038, face + .050, level === 1 ? .46 : .41, .206);
  chimney(m, villa.x + villa.w * .28, villa.y + villa.h + .028, -.19, .22);
  for (const side of sides) {
    m.box(walnut, villa.x + side * (villa.w / 2 - .024), villa.y + villa.h * .49, face + .015, .044, villa.h, .039);
  }
  entry(m, villa.x - (level === 1 ? .10 : 0), villa.y, face + .008, level === 3 ? .243 : .145, level === 3 ? .32 : .23);
  stairs(m, villa.x - (level === 1 ? .10 : 0), .103, face + .034, level === 3 ? .35 : .23, .124, villa.y - .103);
  windows(m, villa, level === 1 ? [.20] : [-.30, .30], .082, .15, honeyGlass, 'box');
  sideWindows(m, villa, level === 1 ? [.077] : [.11, .38]);
  if (level === 1) {
    garden(m, .455, .105, .214, .23, '#f2bd7d');
    garden(m, -.35, .105, -.07, .16);
    return;
  }
  const upper = level === 2 ? .292 : .40;
  windows(m, villa, [-.245, 0, .245], upper + .015, .175, honeyGlass, 'box');
  balcony(m, villa.x, villa.y + upper, face + .01, level === 2 ? .65 : .69, .097);
  for (const side of sides) timberGable(m, villa.x + side * villa.w * .32, villa.y + villa.h - .014, face + .037, .22, .138);
  if (level === 3) {
    lanternTower(m, -.435, .59, -.11, .255, .46, .215);
    lanternTower(m, .495, .92, -.107, .205, .24, .155);
    banner(m, -.27, .51, face + .034, .115, .235);
    banner(m, .41, .51, face + .034, .115, .235);
    balcony(m, villa.x, .82, face + .009, .51, .066);
  }
  garden(m, -.353, .105, .238, .19, '#f2bd7d');
  garden(m, .443, .105, .238, .22, '#f2bd7d');
}

function lakeHouse(m: DevelopmentModel, level: ResidenceLevel) {
  const lodge: Block = { x: level === 1 ? .025 : -.06, y: .177, z: -.11, w: level === 1 ? .66 : .79,
    h: [.264, .54, .76][level - 1], d: .39 };
  const face = lodge.z + lodge.d / 2;
  basin(m, .20, .102, .244, level === 1 ? .65 : .71, .182);
  m.box(s.limestone, lodge.x, .145, -.045, lodge.w + .06, .063, .49);
  mass(m, lodge);
  roof(m, lodge, 'butterfly', level === 1 ? .20 : .23, .053);
  entry(m, lodge.x - .135, lodge.y, face + .010, .158, .213);
  stairs(m, lodge.x - .135, .106, face + .040, .207, .134, .071);
  opening(m, lodge.x + .147, lodge.y + .058, face + .012, .213, .133, 'box', lakeGlass);
  sideWindows(m, lodge, level === 1 ? [.088] : [.09, .33], lakeGlass);
  const deckY = level === 1 ? .18 : lodge.y + .24;
  balcony(m, lodge.x + .195, deckY, face + .010, .35, .103, .062);
  if (level === 1) {
    for (const x of [-.01, .37]) m.box(s.wood, x, .16, .182, .043, .092, .044);
    garden(m, .397, .107, -.096, .19, s.foam);
    return;
  }
  const wing: Block = { x: .393, y: .145, z: -.101, w: .34, h: level === 2 ? .42 : .62, d: .395 };
  mass(m, wing, s.marble);
  roof(m, wing, 'barrel', level === 2 ? .16 : .22);
  opening(m, wing.x, wing.y + .079, .112, .237, .24, 'arch', lakeGlass);
  windows(m, lodge, [-.20, 0, .20], .285, .169, lakeGlass, 'box');
  balcony(m, lodge.x - .12, lodge.y + .259, face + .010, .36, .101);
  if (level === 3) {
    const head: Block = { x: -.025, y: .135, z: .065, w: .35, h: .78, d: .168 };
    mass(m, head);
    entry(m, head.x, head.y, .153, .23, .40);
    opening(m, head.x, .63, .160, .217, .167, 'arch', lakeGlass);
    roof(m, head, 'barrel', .195, .023);
    lanternTower(m, -.353, .756, -.117, .265, .293, .253, lakeGlass);
    lanternTower(m, .335, .741, -.109, .223, .214, .169, lakeGlass);
    banner(m, -.26, .50, .136, .109, .226);
    stairs(m, head.x, .103, .187, .28, .134, .047);
  }
}

function conservatory(m: DevelopmentModel, b: Block, glass: string, frame: string) {
  const face = b.z + b.d / 2;
  m.box(frame, b.x, b.y + b.h * .36, b.z, b.w, b.h * .72, b.d);
  m.add('barrel', s.sapphire, [b.x, b.y + b.h * .64, b.z], [b.w + .032, b.h * .36, b.d + .024]);
  opening(m, b.x, b.y + .026, face + .012, b.w * .87, b.h * .9, 'arch', glass);
  for (const side of sides) m.box(s.gold, b.x + side * b.w * .23, b.y + b.h * .44, face + .026, .013, b.h * .77, .012);
  m.gild('box', [b.x, b.y + .032, face + .013], [b.w + .028, .029, .056]);
  const sidePanel = new DevelopmentModel();
  for (const side of sides) opening(sidePanel, side * b.d * .214, .032, .009, b.d * .32, b.h * .54, 'box', glass);
  m.place(sidePanel, [b.x + b.w / 2, b.y, b.z], Math.PI / 2);
  m.place(sidePanel, [b.x - b.w / 2, b.y, b.z], -Math.PI / 2);
}

function sakuraMansion(m: DevelopmentModel, level: ResidenceLevel) {
  const home: Block = { x: level === 1 ? .05 : -.13, y: .156, z: -.075, w: level === 1 ? .62 : .63,
    h: [.28, .62, .83][level - 1], d: .42 };
  const face = home.z + home.d / 2;
  mass(m, home);
  roof(m, home, 'swept', level === 1 ? .274 : .237, .063);
  for (const side of sides) {
    pinnacle(m, home.x + side * (home.w / 2 + .035), home.y + home.h + .08, face - .014, .044);
    m.box(rosewood, home.x + side * (home.w / 2 - .024), home.y + home.h / 2, face + .014, .046, home.h, .031);
  }
  entry(m, home.x, home.y, face + .010, level === 3 ? .230 : .152, level === 3 ? .38 : .221);
  stairs(m, home.x, .105, face + .049, level === 3 ? .30 : .22, .123, .055);
  windows(m, home, [-.215, .215], .067, .144, honeyGlass, 'pointed');
  sideWindows(m, home, level === 1 ? [.061] : [.084, .40]);
  blossom(m, .469, .104, .188, level === 1 ? .245 : .173);
  if (level === 1) {
    m.add('swept', s.lapis, [.10, .389, .181], [.41, .112, .151]);
    garden(m, -.32, .105, .17, .19, s.petal);
    return;
  }
  const glasshouse: Block = { x: .365, y: level === 2 ? .162 : .474, z: -.062, w: .381,
    h: level === 2 ? .498 : .57, d: .404 };
  if (level === 3) {
    const salon: Block = { ...glasshouse, y: .158, h: .322, d: .432 };
    mass(m, salon);
    windows(m, salon, [-.104, .104], .067, .167, honeyGlass, 'pointed');
    roof(m, { ...salon, h: .286 }, 'swept', .131, .039);
    lanternTower(m, .09, 1.01, -.125, .239, .200, .185);
    lanternTower(m, -.345, .965, -.104, .182, .243, .153);
    banner(m, .367, .338, .199, .119, .225);
  }
  conservatory(m, glasshouse, '#9accdd', rosewood);
  windows(m, home, [-.197, 0, .197], level === 2 ? .337 : .483, .158, honeyGlass, 'pointed');
  balcony(m, home.x, level === 2 ? .470 : .622, face + .01, .60, .108);
  garden(m, home.x - .19, level === 2 ? .485 : .64, .224, .172, s.petal);
  garden(m, home.x + .19, level === 2 ? .485 : .64, .224, .172, s.bud);
  blossom(m, -.459, .104, -.091, .202);
}

function merchantEstate(m: DevelopmentModel, level: ResidenceLevel) {
  const shop: Block = { x: .07, y: .132, z: -.105, w: [.63, .96, 1.063][level - 1],
    h: [.317, .59, .78][level - 1], d: .423 };
  const face = shop.z + shop.d / 2;
  mass(m, shop, '#fae3c0');
  roof(m, shop, 'mansard', level === 1 ? .159 : .234);
  const porticoY = shop.y + (level === 3 ? .305 : .232);
  for (const x of level === 1 ? [-.19, .23] : [-.442, -.17, .17, .442]) {
    post(m, shop.x + x, shop.y, face + .116, porticoY - shop.y, .040);
  }
  balcony(m, shop.x, porticoY, face + .016, shop.w * .94, .128, level === 1 ? .053 : .076);
  entry(m, shop.x - (level === 1 ? .062 : 0), shop.y, face + .009, level === 3 ? .192 : .137, level === 3 ? .275 : .204);
  for (const side of sides) {
    const bay = shop.x + side * (level === 1 ? .209 : .305);
    opening(m, bay, shop.y + .045, face + .010, .113, .140, 'box');
    m.box(walnut, bay, shop.y + .033, face + .024, .141, .025, .058);
  }
  sideWindows(m, shop, level === 1 ? [.082] : [.09, .40]);
  if (level === 1) {
    garden(m, .49, .104, .154, .14, '#f6b069');
    pinnacle(m, shop.x, .619, -.102, .056);
    return;
  }
  windows(m, shop, [-.30, -.105, .105, .30], porticoY - shop.y + .04, .146, honeyGlass, 'box');
  m.box(sandstone, shop.x, porticoY + .21, face + .019, shop.w, .045, .075);
  const bays = level === 2 ? [-.29] : [-.33, .34];
  for (const x of bays) {
    const tower: Block = { x, y: shop.y + shop.h - .119, z: -.093, w: .253, h: level === 2 ? .247 : .319, d: .267 };
    mass(m, tower, sandstone);
    roof(m, tower, 'mansard', .145, .023);
    windows(m, tower, [0], .126, .106);
    if (level === 3) lanternTower(m, x, tower.y + tower.h + .102, -.093, .153, .106, .120);
  }
  if (level === 3) {
    const portal: Block = { x: .067, y: .138, z: .119, w: .34, h: .641, d: .171 };
    mass(m, portal);
    entry(m, portal.x, portal.y, .210, .203, .377, 'pointed');
    roof(m, portal, 'hip', .185, .026);
    banner(m, portal.x, .659, .222, .136, .258);
    stairs(m, portal.x, .103, .231, .295, .100, .047);
  } else banner(m, .07, .545, .153, .130, .205);
  garden(m, -.374, .104, .257, .20, '#f6b069');
  garden(m, .491, .104, .257, .175, '#f6b069');
}

function battlement(m: DevelopmentModel, x: number, y: number, z: number, width: number) {
  m.box(s.limestone, x, y, z, width, .081, .064);
  for (const offset of [-.40, -.20, 0, .20, .40]) m.box(s.ivory, x + offset * width, y + .056, z, width * .116, .059, .068);
}

function fortress(m: DevelopmentModel, level: ResidenceLevel) {
  const tower: Block = { x: level === 2 ? .206 : .05, y: .126, z: -.092, w: [.53, .54, .61][level - 1],
    h: [.33, .81, .998][level - 1], d: .442 };
  mass(m, tower, '#f0dbc2');
  roof(m, tower, level === 3 ? 'mansard' : 'hip', level === 1 ? .21 : .235);
  const face = tower.z + tower.d / 2;
  entry(m, tower.x, tower.y, face + .019, level === 3 ? .282 : .170, level === 3 ? .465 : .237, 'pointed');
  stairs(m, tower.x, .102, face + .056, level === 3 ? .36 : .24, .118, .043);
  for (const side of sides) {
    const x = tower.x + side * tower.w * .475;
    m.add('box', s.limestone, [x, tower.y + tower.h * .36, face + .025], [.075, tower.h * .67, .089], [0, 0, side * .12]);
  }
  sideWindows(m, tower, level === 1 ? [.103] : [.105, .43]);
  if (level === 1) {
    battlement(m, tower.x + .185, .40, .15, .271);
    banner(m, tower.x + .208, .308, .191, .058, .122);
    garden(m, .454, .104, .205, .18, '#c78f91');
    return;
  }
  const towers = level === 2 ? [-.304] : [-.394, .453];
  for (const x of towers) {
    const bastion: Block = { x, y: .126, z: -.021, w: level === 2 ? .365 : .308, h: level === 2 ? .455 : .74, d: .386 };
    mass(m, bastion, s.limestone);
    roof(m, bastion, 'hip', .174, .026);
    battlement(m, x, bastion.y + bastion.h - .016, .177, bastion.w * 1.05);
    opening(m, x, bastion.y + .117, .184, .085, .188, 'pointed');
    banner(m, x, bastion.y + bastion.h - .193, .213, .118, .236);
    if (level === 3) lanternTower(m, x, .902, -.052, .188, .175, .232);
  }
  const bridge = level === 2 ? .597 : .67;
  battlement(m, tower.x, bridge, .196, tower.w * .91);
  windows(m, tower, [-.147, .147], bridge - tower.y + .044, level === 2 ? .107 : .152, honeyGlass, 'pointed');
  if (level === 3) lanternTower(m, .05, 1.17, -.148, .28, .170, .233);
}

function civicResidence(m: DevelopmentModel, level: ResidenceLevel) {
  const hall: Block = { x: .067, y: .155, z: -.107, w: [.64, .97, 1.117][level - 1], h: [.267, .60, .812][level - 1], d: .415 };
  const face = hall.z + hall.d / 2;
  mass(m, hall, '#fff1d2');
  roof(m, hall, 'hip', level === 1 ? .153 : .222);
  const main = level === 1 ? .35 : level === 2 ? .47 : .56;
  const templeHeight = level === 3 ? .56 : .30;
  const podium = .195;
  const end = face + .126;
  for (const offset of [-.44, -.147, .147, .44]) post(m, hall.x + main * offset, podium, end, templeHeight, level === 3 ? .049 : .036);
  m.box(s.marble, hall.x, .158, face + .058, main, .077, .17);
  m.gild('box', [hall.x, podium + templeHeight, face + .056], [main * 1.16, .039, .188]);
  m.add('gable', s.ivory, [hall.x, podium + templeHeight + .010, face + .069], [main * 1.13, main * .27, .173]);
  m.add('gable', s.sapphire, [hall.x, podium + templeHeight + .105, face + .030], [main * .62, main * .22, .19]);
  pinnacle(m, hall.x, podium + templeHeight + .061, end + .038, .080);
  entry(m, hall.x, podium, face + .011, level === 3 ? .233 : .141, level === 3 ? .412 : .237);
  stairs(m, hall.x, .103, end + .033, main * .87, .075, .078);
  for (const side of sides) windows(m, hall, [side * hall.w * .402], .07, .167);
  sideWindows(m, hall, level === 1 ? [.085] : [.074, .385]);
  if (level === 1) {
    garden(m, .484, .104, .188, .173, s.glint);
    return;
  }
  const drumWidth = level === 2 ? .424 : .482;
  lanternTower(m, hall.x, level === 2 ? .638 : .934, -.083, drumWidth, level === 2 ? .228 : .263, level === 2 ? .205 : .285);
  for (const side of sides) {
    const x = hall.x + side * hall.w * .322;
    const balconyY = level === 3 ? .481 : .442;
    balcony(m, x, balconyY, face + .009, .248, .105);
    opening(m, x, balconyY + .020, face + .013, .137, .171);
    if (level === 3) {
      lanternTower(m, x + side * .085, .922, -.079, .222, .203, .170);
      banner(m, x, .317, face + .035, .16, .225);
    }
    garden(m, hall.x + side * (main * .62), .104, .257, .184, s.glint);
  }
}

function gardenEstate(m: DevelopmentModel, level: ResidenceLevel) {
  const gardenRoom: Block = { x: level === 1 ? .215 : -.125, y: .164, z: -.088, w: level === 1 ? .439 : .65,
    h: [.296, .526, .739][level - 1], d: .415 };
  const face = gardenRoom.z + gardenRoom.d / 2;
  mass(m, gardenRoom, s.marble);
  roof(m, gardenRoom, level === 1 ? 'hip' : 'barrel', level === 1 ? .196 : .214);
  entry(m, gardenRoom.x, gardenRoom.y, face + .010, level === 3 ? .220 : .150, level === 3 ? .352 : .244, 'pointed');
  stairs(m, gardenRoom.x, .103, face + .052, .239, .131, .061);
  sideWindows(m, gardenRoom, level === 1 ? [.089] : [.135, .37], gardenGlass);
  if (level === 1) {
    const orangery: Block = { x: -.216, y: .128, z: -.074, w: .381, h: .363, d: .394 };
    conservatory(m, orangery, gardenGlass, jade);
    garden(m, orangery.x, .105, .197, .284, '#ae94dd');
    garden(m, .487, .105, .166, .173, s.glint);
    return;
  }
  const orangery: Block = { x: .356, y: level === 2 ? .130 : .308, z: -.070, w: .418, h: level === 2 ? .521 : .715, d: .419 };
  conservatory(m, orangery, gardenGlass, jade);
  const terrace = level === 2 ? .456 : .569;
  balcony(m, gardenRoom.x, terrace, face + .030, .675, .14, .069);
  windows(m, gardenRoom, [-.188, 0, .188], terrace - gardenRoom.y + .017, .144, gardenGlass, 'pointed');
  garden(m, gardenRoom.x - .226, terrace + .019, .212, .179, '#cfb1f4');
  garden(m, gardenRoom.x + .226, terrace + .019, .212, .179, '#cfb1f4');
  basin(m, .331, .103, .249, .422, .169);
  if (level === 3) {
    m.box(s.limestone, orangery.x, .21, orangery.z, .452, .214, .421);
    balcony(m, orangery.x, .33, .141, .451, .118, .071);
    lanternTower(m, -.284, .822, -.115, .291, .272, .210, gardenGlass);
    lanternTower(m, .25, .979, -.119, .211, .256, .250, gardenGlass);
    banner(m, -.329, .399, .207, .105, .221);
  } else lanternTower(m, -.182, .681, -.088, .267, .218, .183, gardenGlass);
}

function royalPalace(m: DevelopmentModel, level: ResidenceLevel) {
  const house: Block = { x: .060, y: .16, z: -.106, w: [.64, .87, 1.055][level - 1], h: [.277, .578, .790][level - 1], d: .393 };
  const face = house.z + house.d / 2;
  mass(m, house);
  roof(m, house, 'mansard', level === 1 ? .224 : level === 2 ? .26 : .202, .054);
  entry(m, house.x, house.y, face + .019, level === 3 ? .304 : .161, level === 3 ? .445 : .250);
  stairs(m, house.x, .104, face + .074, level === 3 ? .41 : .254, .152, .079);
  windows(m, house, [-house.w * .34, house.w * .34], .097, .144);
  sideWindows(m, house, level === 1 ? [.079] : [.11, .34]);
  for (const side of sides) post(m, house.x + side * (level === 3 ? .237 : .129), house.y + .02, face + .078,
    level === 3 ? .53 : .27, level === 3 ? .062 : .041);
  balcony(m, house.x, house.y + (level === 3 ? .566 : .30), face + .016, level === 3 ? .51 : .342, .098);
  if (level === 1) {
    const dormer: Block = { x: house.x - .21, y: .435, z: .016, w: .166, h: .127, d: .118 };
    mass(m, dormer);
    roof(m, dormer, 'gable', .067, .016);
    windows(m, dormer, [0], .025, .080);
  } else {
    const lowerHeight = level === 3 ? .555 : .47;
    for (const side of sides) {
      const wing: Block = { x: house.x + side * (level === 3 ? .401 : .353), y: .142, z: -.036 + side * .030,
        w: level === 3 ? .322 : .263, h: lowerHeight + side * .027, d: .335 };
      mass(m, wing, s.marble);
      roof(m, wing, 'mansard', level === 3 ? .276 : .201, .031);
      windows(m, wing, [0], .101, .17);
      balcony(m, wing.x, wing.y + .286, wing.z + wing.d / 2 + .010, wing.w * .91, .075);
      windows(m, wing, [0], .309, .124);
      banner(m, wing.x, wing.y + .222, wing.z + wing.d / 2 + .058, .104, .178);
      if (level === 3) lanternTower(m, wing.x + side * .020, wing.y + wing.h + .196, wing.z - .052, .200, .170, .146);
    }
    lanternTower(m, house.x, level === 3 ? 1.055 : .778, -.103, level === 3 ? .444 : .264,
      level === 3 ? .276 : .171, level === 3 ? .245 : .185);
    if (level === 3) {
      const portico: Block = { x: house.x, y: .168, z: .134, w: .516, h: .554, d: .103 };
      m.gild('box', [portico.x, portico.y + portico.h, portico.z], [.525, .045, .171]);
      m.add('gable', s.ivory, [portico.x, portico.y + portico.h, portico.z + .048], [.522, .194, .100]);
      pinnacle(m, portico.x, .82, portico.z + .102, .109);
      banner(m, house.x, .607, .220, .144, .201);
    }
  }
  for (const side of sides) garden(m, house.x + side * .364, .104, .251, .159, side < 0 ? s.foam : s.glint);
}

export const districtResidences: Record<District, (model: DevelopmentModel, level: ResidenceLevel) => void> = {
  brown: orchardVilla,
  light_blue: lakeHouse,
  pink: sakuraMansion,
  orange: merchantEstate,
  red: fortress,
  yellow: civicResidence,
  green: gardenEstate,
  dark_blue: royalPalace,
};
