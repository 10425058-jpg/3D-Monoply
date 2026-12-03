import { type District } from '../../data/boardData';
import type { ArcadeLevel } from '../../types/game';
import { BoardModel, royalStone as s } from './royalBoardKit';
import { archway, column, finial, flag, flowerbed, fountain, lancet, lantern, pavilion, pond, stair, topiary, turret } from './royalArchitecture';

const orchard = '#86a051';
const cerulean = '#377fae';
const rosewood = '#a64358';
const crimson = '#a42a47';
const evergreen = '#276a58';
const bronze = '#a76542';
const grape = '#6555ac';

function cottage(m: BoardModel, w: number, h: number, d: number, roof: string = s.sapphire) {
  m.box(s.limestone, 0, .065, 0, w * 1.08, .13, d * 1.08);
  m.box(s.ivory, 0, h / 2, 0, w, h, d);
  m.add('roof', roof, [0, h + .14, 0], [w * 1.14, .30, d * 1.18]);
  m.box(s.wood, 0, h + .015, 0, w * 1.15, .043, d * 1.17);
  for (const side of [-1, 1]) {
    m.box(s.wood, side * (w / 2 - .037), h / 2, d / 2 + .011, .057, h, .03);
    m.box(s.wood, side * w * .28, h + .045, d / 2 + .032, .037, w * .29, .025);
    lancet(m, side * w * .27, h * .40, d / 2 + .015, w * .13, h * .25, s.lamp);
  }
  lancet(m, 0, .08, d / 2 + .016, w * .16, h * .65);
  m.box(s.limestone, w * .27, h + .24, -.11, .133, .30, .13);
  m.box(s.shade, w * .27, h + .39, -.11, .16, .04, .16);
}

function pagoda(m: BoardModel, width: number, tiers: number, depth = width * .6) {
  m.box(s.limestone, 0, .06, 0, width * 1.13, .12, depth * 1.2);
  for (let tier = 0; tier < tiers; tier++) {
    const size = 1 - tier * .25;
    const y = .12 + tier * .32;
    m.box(s.ivory, 0, y + .11, 0, width * size * .80, .26, depth * size * .82);
    for (const side of [-1, 1]) {
      m.box(rosewood, side * width * size * .36, y + .11, depth * size * .43, .07, .25, .075);
      m.light('box', '#fbd79c', [side * width * size * .22, y + .10, depth * size * .423], [.075, .13, .028]);
    }
    m.gold('box', [0, y + .25, 0], [width * size, .032, depth * size]);
    m.add('pagoda', tier % 2 ? s.lapis : s.sapphire, [0, y + .34, 0], [width * size * 1.1, .19, depth * size * 1.13]);
    m.box(grape, 0, y + .265, depth * size * .45, width * size, .026, .064);
  }
  finial(m, 0, tiers * .32 + .24, 0, .09);
}

function stall(m: BoardModel, width: number, height: number, depth: number, stripe = rosewood) {
  m.box(s.wood, 0, .16, 0, width * .89, .32, depth * .73);
  m.box(s.gold, 0, .34, .04, width * .96, .048, depth * .87);
  for (const side of [-1, 1]) column(m, side * width * .43, .33, depth * .26, height - .33, .061, s.wood);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * width / 7;
    const color = i % 2 ? s.ivory : stripe;
    m.add('box', color, [x, height + .06, 0], [width / 7 + .003, .035, depth], [.23, 0, 0]);
    m.add('banner', color, [x, height - .013, depth * .49], [width / 7, .118, .023]);
    m.add('round', i % 2 ? '#d78f40' : '#ad4d58', [x * .79, .405, depth * .28], [.09, .082, .09]);
  }
}

function keep(m: BoardModel, w: number, h: number, d: number, roof = crimson, spires = false) {
  m.box(s.limestone, 0, .055, 0, w * 1.13, .11, d * 1.09);
  m.box(s.ivory, 0, h / 2 + .06, 0, w * .73, h, d);
  lancet(m, 0, .08, d / 2 + .015, w * .21, h * .71, s.lamp);
  m.gold('banner', [0, h - .04, d / 2 + .03], [w * .25, .21, .024]);
  m.add('banner', roof, [0, h - .03, d / 2 + .047], [w * .20, .17, .018]);
  for (const side of [-1, 1]) {
    const x = side * w * .39;
    if (spires) turret(m, x, .04, d * .06, w * .127, h * 1.02, roof);
    else {
      m.box(s.limestone, x, h * .58, 0, w * .24, h * 1.16, d * 1.02);
      m.box(s.ivory, x, h * 1.13, 0, w * .29, .102, d * 1.1);
      for (const edge of [-1, 1]) m.box(s.ivory, x + edge * w * .098, h * 1.15 + .065, d * .35, w * .072, .12, .105);
      lancet(m, x, h * .53, d / 2 + .015, .068, .13);
    }
  }
  m.box(s.shade, 0, h + .066, 0, w * .75, .035, d * 1.05);
  for (const i of [-1, 0, 1]) {
    m.box(s.ivory, w * i * .19, h + .13, d * .45, w * .095, .112, .09);
  }
}

export function civicHall(m: BoardModel, w: number, h: number, d: number, roof: string = s.lapis, columns = 4) {
  m.box(s.limestone, 0, .047, 0, w * 1.10, .096, d * 1.08);
  m.box(s.shade, 0, h * .5 + .04, -d * .14, w * .92, h, d * .68);
  lancet(m, 0, .11, d * .21, w * .21, h * .67, s.lamp);
  for (let i = 0; i < columns; i++) column(m, (i / (columns - 1) - .5) * w * .84, .09, d * .39, h * .93, .083);
  m.gold('box', [0, h + .10, 0], [w * 1.12, .036, d * 1.03]);
  m.add('roof', roof, [0, h + .22, 0], [w * 1.13, .22, d * 1.12]);
  m.add('roof', s.ivory, [0, h + .202, d * .572], [w * 1.08, .19, .04]);
  finial(m, 0, h + .217, d * .60, .087);
}

function palace(m: BoardModel, w: number, h: number, d: number, towers = true) {
  civicHall(m, w * .71, h * .82, d * .90, s.sapphire, 2);
  m.add('pagoda', s.sapphire, [0, h + .235, -.018], [w * .70, .30, d]);
  m.gold('box', [0, h + .35, -.015], [w * .26, .026, d * .31]);
  finial(m, 0, h + .44, 0, .11);
  for (const side of [-1, 1]) {
    if (towers) turret(m, side * w * .396, .015, .09, w * .133, h * .85);
    else topiary(m, side * w * .44, 0, .16, .54, true);
  }
}

function windmill(m: BoardModel) {
  m.add('column', s.ivory, [0, .37, -.04], [.38, .70, .38]);
  m.gold('column', [0, .72, -.04], [.42, .048, .42]);
  m.add('spire', s.sapphire, [0, .84, -.04], [.48, .29, .48]);
  lancet(m, 0, .09, .145, .095, .22);
  const center = .64;
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI * (.22 + i * .5);
    const x = Math.sin(angle) * .27, y = center + Math.cos(angle) * .27;
    m.add('box', s.wood, [x, y, .215], [.048, .49, .041], [0, 0, -angle]);
    m.add('box', '#f9de9b', [x * 1.41, center + (y - center) * 1.41, .225], [.133, .24, .049], [0, 0, -angle]);
  }
  m.gold('gem', [0, center, .257], [.13, .13, .075]);
}

type Landmark = (m: BoardModel) => void;
export const districtLandmarks: Record<number, Landmark> = {
  1: m => {
    windmill(m);
    for (const x of [-.57, .55]) {
      m.box(orchard, x, .033, .09, .30, .066, .63);
      for (const offset of [-.095, 0, .095]) m.box('#d4af53', x + offset, .106, .06, .047, .13, .48);
    }
  },
  3: m => {
    cottage(m, .70, .44, .62);
    topiary(m, -.54, 0, -.16, .85);
    topiary(m, .56, 0, -.20, .69, true);
    for (const z of [-.10, .13, .34]) m.box(s.wood, .50, .082, z, .27, .164, .17);
  },
  6: m => {
    pond(m, 0, 0, .04, 1.46, .86);
    m.light('gem', '#99e5ff', [-.30, .29, 0], [.20, .39, .17], [0, 0, .23]);
    m.light('gem', '#6bccf4', [-.08, .22, .14], [.13, .27, .14], [0, 0, -.24]);
    pavilion(m, .43, .055, -.18, .48, .27, cerulean);
  },
  8: m => {
    pavilion(m, 0, .05, -.10, .84, .38, cerulean);
    for (const x of [-.53, .55]) {
      pond(m, x, 0, .18, .43, .37);
      m.add('leaf', s.leaf, [x, .14, .20], [.24, .038, .22]);
      for (const side of [-1, 1]) m.add('gem', s.petal, [x + side * .048, .195, .21], [.091, .105, .075], [0, 0, side * -.5]);
    }
  },
  9: m => {
    archway(m, 0, .06, -.03, .93, .39, .18);
    m.add('leaf', '#96b8f0', [0, .68, -.04], [1.02, .16, .34]);
    flowerbed(m, -.50, 0, .28, .40, '#99bff0');
    flowerbed(m, .50, 0, .28, .40, '#84aaf1');
    pond(m, 0, .01, .24, .60, .36);
  },
  11: m => {
    m.box(s.marble, 0, .042, .03, .34, .084, .88);
    for (const side of [-1, 1]) {
      topiary(m, side * .43, 0, -.20, 1.10, true);
      lantern(m, side * .38, 0, .26, .36);
    }
    m.box(rosewood, 0, .18, .28, .62, .09, .24);
    m.add('arch', '#d36871', [0, .14, .343], [.69, .36, .045]);
  },
  13: m => {
    pagoda(m, .77, 2);
    for (const x of [-.51, .51]) topiary(m, x, 0, -.19, .79, true);
    m.box(rosewood, 0, .44, .40, .67, .067, .07);
    m.box('#6a354a', 0, .51, .40, .79, .059, .106);
    for (const x of [-.25, .25]) m.box(rosewood, x, .24, .40, .067, .48, .067);
  },
  14: m => {
    pagoda(m, 1.29, 3);
    stair(m, 0, 0, .53, .53, .28);
    flowerbed(m, -.55, 0, .34, .42);
    flowerbed(m, .55, 0, .34, .42);
  },
  16: m => {
    cottage(m, .79, .43, .58, bronze);
    m.add('column', s.limestone, [.53, .18, .13], [.22, .36, .22]);
    m.box('#615161', .53, .42, .13, .30, .12, .14);
    m.add('roof', '#645566', [.53, .47, .13], [.37, .13, .14], [0, 0, Math.PI]);
    lantern(m, -.55, 0, .18, .44);
  },
  18: m => {
    fountain(m, 0, 0, .14, .60, .31);
    for (const side of [-1, 1]) {
      flag(m, side * .58, 0, -.18, side < 0 ? rosewood : s.sapphire, .85);
      m.add('banner', '#f0b467', [side * .23, .54, -.16], [.15, .18, .022], [0, 0, side * .22]);
    }
    pavilion(m, 0, .01, -.28, .48, .24, rosewood);
  },
  19: m => {
    stall(m, 1.34, .55, .73, '#c05074');
    for (const x of [-.57, .57]) m.box(bronze, x, .09, .42, .26, .18, .19);
  },
  21: m => {
    keep(m, 1.12, .42, .54);
    for (const x of [-.53, .53]) {
      m.add('gem', crimson, [x, .34, .39], [.19, .24, .052]);
      m.gold('box', [x, .34, .428], [.12, .031, .014], [0, 0, Math.PI / 4]);
    }
  },
  23: m => {
    keep(m, 1.18, .61, .62, crimson, true);
    stair(m, 0, 0, .45, .47, .25);
    flag(m, -.61, 0, .24, crimson, .64);
  },
  24: m => {
    keep(m, 1.30, .76, .66, '#862941', true);
    m.add('banner', crimson, [0, .91, .351], [.34, .30, .03]);
    m.gold('gem', [0, .93, .38], [.125, .20, .049], [0, 0, -.16]);
    for (const side of [-1, 1]) m.gold('roof', [side * .116, .98, .385], [.21, .15, .04], [0, 0, side * -.62]);
  },
  26: m => {
    civicHall(m, 1.18, .48, .62);
    m.add('plinth', s.limestone, [0, .14, .42], [.45, .28, .25]);
    for (const side of [-1, 1]) m.add('box', s.ivory, [side * .104, .325, .42], [.21, .027, .18], [-.2, 0, side * .19]);
  },
  27: m => {
    m.add('plinth', s.limestone, [0, .17, -.06], [1.35, .34, .74]);
    m.add('dome', '#cb963f', [0, .33, -.09], [1.06, .32, .68]);
    for (const x of [-.42, -.14, .14, .42]) lancet(m, x, .12, .27, .14, .26, s.lamp);
    m.gold('box', [0, .38, .259], [1.17, .05, .08]);
    stair(m, 0, 0, .50, .62, .29);
  },
  29: m => {
    civicHall(m, 1, .51, .59, '#bd8332');
    for (const side of [-1, 1]) column(m, side * .64, 0, .16, .52, .113);
    finial(m, 0, .95, 0, .13);
  },
  31: m => {
    m.add('plinth', orchard, [0, .042, 0], [1.44, .08, .79]);
    topiary(m, 0, 0, -.17, 1.18);
    topiary(m, -.49, 0, .14, .79);
    topiary(m, .44, 0, .13, .92);
    flowerbed(m, 0, 0, .28, .52, '#f9ecac');
  },
  32: m => {
    pavilion(m, 0, 0, -.06, .92, .42, evergreen);
    for (const x of [-.55, .55]) {
      topiary(m, x, 0, -.13, .78, true);
      m.light('gem', '#a2f6bf', [x, .24, .30], [.12, .24, .12]);
    }
  },
  34: m => {
    pond(m, 0, 0, .11, 1.38, .76);
    archway(m, 0, .08, -.20, 1.11, .33, .12);
    m.gold('ring', [0, .53, .23], [.40, .40, .40], [.18, -.3, .35]);
    m.light('gem', '#bfefff', [0, .53, .232], [.17, .26, .13]);
    flowerbed(m, .49, .03, .31, .35, '#d3acf5');
  },
  37: m => {
    palace(m, 1.14, .61, .63, false);
    fountain(m, 0, 0, .42, .39, .25);
  },
  39: m => {
    palace(m, 1.36, .84, .67);
    stair(m, 0, 0, .51, .57, .27);
    flag(m, -.68, .01, .31, s.sapphire, .67);
    flag(m, .68, .01, .31, s.sapphire, .67);
  },
};

const districtRoof: Record<District, string> = {
  brown: '#37598f', light_blue: cerulean, pink: grape, orange: '#bf7646',
  red: crimson, yellow: '#c08d38', green: evergreen, dark_blue: s.sapphire,
};

export function districtRoofColor(district: District) {
  return districtRoof[district];
}

const residences: Record<District, (m: BoardModel, level: Exclude<ArcadeLevel, 0>) => void> = {
  brown: (m, level) => {
    const height = .26 + level * .16;
    cottage(m, .58 + level * .15, height, .49, districtRoof.brown);
    if (level > 1) lancet(m, 0, height + .04, .292, .122, .147, s.lamp);
    if (level === 3) {
      m.box(s.ivory, -.36, height + .14, -.13, .13, .30, .151);
      m.box(s.wood, -.36, height + .30, -.13, .18, .049, .181);
    }
  },
  light_blue: (m, level) => {
    pond(m, 0, 0, .19, .91, .58);
    pavilion(m, 0, .12, -.09, .47 + level * .16, .15 + level * .13, cerulean);
    if (level === 3) fountain(m, .43, 0, .255, .35, .30);
  },
  pink: (m, level) => pagoda(m, .76 + level * .14, level, .59),
  orange: (m, level) => {
    if (level > 1) civicHall(m, .70 + level * .15, .24 + level * .16, .60, bronze, level + 1);
    const awning = new BoardModel();
    stall(awning, .77 + level * .14, .41 + level * .054, .42, rosewood);
    m.place(awning, [0, 0, level > 1 ? .25 : .02]);
  },
  red: (m, level) => keep(m, .60 + level * .20, .22 + level * .18, .57, crimson, level === 3),
  yellow: (m, level) => {
    const height = .22 + level * .17;
    civicHall(m, .62 + level * .20, height, .56, districtRoof.yellow, level + 1);
    if (level === 3) {
      m.add('dome', s.sapphire, [0, height + .21, -.018], [.55, .43, .53]);
      finial(m, 0, height + .68, -.018, .111);
    }
  },
  green: (m, level) => {
    pavilion(m, 0, .02, 0, .48 + level * .17, .15 + level * .13, evergreen);
    if (level > 1) m.light('gem', '#b8ffb7', [0, .25, .14], [.12, .32, .13]);
    if (level === 3) for (const side of [-1, 1]) topiary(m, side * .53, 0, .19, .77, true);
  },
  dark_blue: (m, level) => {
    palace(m, .67 + level * .18, .26 + level * .18, .58, level > 1);
    if (level === 3) turret(m, 0, .93, -.09, .149, .36);
  },
};

export function districtDevelopment(district: District, level: ArcadeLevel, owner: string) {
  const m = new BoardModel();
  m.add('plinth', s.limestone, [0, .040, 0], [1.46, .080, .74]);
  m.gold('plinth', [0, .078, 0], [1.37, .023, .68]);
  m.add('plinth', level ? s.marble : orchard, [0, .091, 0], [1.30, .025, .61]);
  if (level) {
    const house = new BoardModel();
    residences[district](house, level);
    m.place(house, [.09, .101, -.035], 0, [.82, .81, .70]);
  } else {
    for (const z of [-.18, -.032, .115, .232]) m.box(s.marble, .20, .112, z, .30, .024, .117);
    flowerbed(m, .30, .102, -.19, .44, district === 'pink' ? s.petal : '#f1d08b');
    topiary(m, .53, .10, .11, .61, district === 'pink' || district === 'green');
  }
  flag(m, -.55, .104, .18, owner, .58);
  return m;
}
