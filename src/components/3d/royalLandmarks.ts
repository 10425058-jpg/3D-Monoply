import { BoardModel, royalStone as s } from './royalBoardKit';
import { archway, carriage, column, crown, finial, flag, flowerbed, fountain, lancet, lantern, pavilion, pond, stair, topiary, turret } from './royalArchitecture';
import { civicHall } from './royalDistricts';

const violet = '#6c4dbf';
const ruby = '#ac3854';

function court(m: BoardModel, width: number, depth: number) {
  m.add('plinth', s.limestone, [0, .035, 0], [width, .13, depth]);
  m.gold('plinth', [0, .113, 0], [width * .97, .043, depth * .97]);
  m.add('plinth', s.marble, [0, .136, 0], [width * .94, .032, depth * .93]);
}

function cornerGarden(m: BoardModel) {
  court(m, 2.58, 1.59);
  for (const side of [-1, 1]) {
    topiary(m, side * 1.00, .14, -.36, .98, true);
    flowerbed(m, side * .79, .13, .53, .48);
    lantern(m, side * 1.02, .14, .51, .56);
  }
}

function gateway(m: BoardModel) {
  cornerGarden(m);
  archway(m, 0, .19, -.12, 1.63, .82, .28);
  for (const side of [-1, 1]) {
    turret(m, side * .77, .16, -.20, .19, 1.29);
    flag(m, side * .84, .17, .22, s.sapphire, .94);
  }
  stair(m, 0, .14, .60, .93, .62, .19);
  m.add('banner', s.sapphire, [0, 1.68, .062], [.35, .34, .043]);
  crown(m, 0, 1.71, .093, 1);
  finial(m, 0, 1.92, -.03, .15);
}

function dungeon(m: BoardModel) {
  cornerGarden(m);
  m.box(s.limestone, -.29, .65, -.13, 1.12, 1.0, .79);
  m.box(s.ivory, -.29, 1.18, -.13, 1.22, .18, .84);
  for (const y of [.38, .61, .83, 1.05]) {
    m.box(s.ivory, -.29, y, -.13, 1.149, .032, .814);
  }
  for (const x of [-.62, .01]) {
    const backWindow = new BoardModel();
    lancet(backWindow, 0, 0, 0, .125, .30, s.glass);
    m.place(backWindow, [x, .66, -.537], Math.PI);
  }
  for (const x of [-.78, -.49, -.12, .185]) m.box(s.marble, x, 1.31, .25, .13, .16, .14);
  for (const x of [-.84, .22]) turret(m, x, .14, -.28, .19, 1.31);
  lancet(m, -.29, .16, .28, .55, .75, '#48445d');
  for (const x of [-.48, -.355, -.23, -.105]) m.gold('box', [x, .472, .322], [.023, .55, .018]);
  m.add('banner', s.sapphire, [-.29, .99, .306], [.36, .35, .032]);
  crown(m, -.29, 1.03, .327, .74);
  pavilion(m, .76, .14, -.01, .64, .48);
  m.box(s.limestone, .76, .23, .45, .48, .17, .13);
}

function plaza(m: BoardModel) {
  cornerGarden(m);
  pavilion(m, -.66, .13, -.25, .73, .55);
  archway(m, .53, .15, -.37, 1.03, .57, .145);
  fountain(m, .58, .15, .36, .73, .47);
  carriage(m, -.50, .15, .45, .97);
  flag(m, .98, .15, -.07, s.sapphire, .92);
}

function sentence(m: BoardModel) {
  cornerGarden(m);
  m.add('door', '#493c7d', [0, .17, -.19], [1.18, 1.40, .17]);
  archway(m, 0, .15, -.06, 1.61, .89, .27);
  m.gold('box', [0, .85, .135], [.13, .47, .04], [0, 0, -.64]);
  m.gold('box', [0, 1.00, .135], [.48, .18, .04], [0, 0, -.64]);
  finial(m, 0, 1.85, -.03, .18);
  m.light('ring', '#f6c979', [0, .172, .42], [.81, .71, .81], [-Math.PI / 2, 0, 0]);
  m.light('ring', '#fee99e', [0, .176, .42], [.62, .55, .62], [-Math.PI / 2, 0, 0]);
  for (const x of [-.94, .94]) flag(m, x, .18, .22, '#6a497f', 1.13);
}

function terminal(m: BoardModel) {
  court(m, 1.65, 1.06);
  for (const x of [-.60, .60]) turret(m, x, .14, -.16, .167, .86);
  m.add('door', s.sapphire, [0, .15, -.27], [1.02, 1.09, .20]);
  archway(m, 0, .14, -.12, 1.13, .62, .16);
  lancet(m, 0, .20, .02, .47, .57, s.lamp);
  for (const x of [-.16, .16]) m.gold('box', [x, .17, .32], [.037, .035, .52]);
  for (const z of [.10, .23, .36, .49]) m.box(s.wood, 0, .158, z, .43, .027, .048);
}

function harbor(m: BoardModel) {
  court(m, 1.62, 1.02);
  turret(m, -.55, .13, -.09, .17, .70);
  archway(m, 0, .14, .05, .77, .44, .13);
  m.add('round', s.sapphire, [.14, 1.19, -.11], [1.40, .50, .54]);
  for (const x of [-.29, .14, .53]) {
    m.gold('ring', [x, 1.19, -.11], [.56, .49, .56], [0, Math.PI / 2, 0]);
  }
  m.gold('round', [.79, 1.19, -.11], [.26, .23, .24]);
  m.gold('plinth', [.19, .851, -.13], [.65, .17, .27]);
  m.box(s.wood, .18, .918, -.135, .61, .083, .21);
  for (const side of [-1, 1]) {
    m.gold('box', [.19 + side * .18, .98, -.13], [.027, .29, .027], [0, 0, side * .13]);
    m.box(s.wood, .55 + side * .112, .23, .32, .18, .16, .18);
  }
}

function carriageStation(m: BoardModel) {
  court(m, 1.65, 1.14);
  for (const x of [-.63, .63]) turret(m, x, .13, -.25, .139, .68);
  archway(m, 0, .14, -.15, 1.34, .51, .24);
  m.add('dome', s.sapphire, [0, .70, -.28], [1.23, .48, .52]);
  carriage(m, 0, .155, .35, 1.12);
  flag(m, .63, .12, .31, s.sapphire, .66);
}

function transit(m: BoardModel) {
  court(m, 1.65, 1.14);
  pavilion(m, 0, .13, -.09, 1.21, .58);
  pond(m, 0, .15, .13, .87, .72);
  m.light('gem', '#a0e8ff', [0, .53, .18], [.31, .48, .25]);
  m.gold('ring', [0, .53, .18], [.72, .57, .60], [.41, -.25, .50]);
  m.light('ring', '#6bc9ed', [0, .53, .18], [.60, .60, .61], [-.41, .38, -.38]);
}

function powerworks(m: BoardModel) {
  court(m, 1.64, 1.04);
  for (const x of [-.58, .58]) turret(m, x, .13, -.06, .148, .57);
  m.add('column', s.limestone, [0, .49, -.13], [.63, .71, .63]);
  m.gold('column', [0, .82, -.13], [.70, .093, .70]);
  m.light('gem', '#9a7fff', [0, 1.05, -.13], [.44, .90, .39]);
  m.light('gem', '#d8c0ff', [.12, 1.06, .039], [.19, .63, .14], [0, 0, -.18]);
  for (const y of [.95, 1.17]) m.gold('ring', [0, y, -.13], [.59, .60, .55], [1.05, 0, y * .52]);
  m.gold('column', [0, .41, .33], [.32, .79, .32], [0, 0, Math.PI / 2]);
  m.light('column', '#b48df0', [0, .41, .34], [.28, .41, .28], [0, 0, Math.PI / 2]);
}

function fountainworks(m: BoardModel) {
  court(m, 1.68, 1.10);
  fountain(m, 0, .15, .29, 1.03, .63);
  archway(m, -.46, .14, -.29, .58, .38, .13);
  archway(m, .23, .14, -.29, .72, .38, .13);
  m.light('box', s.water, [-.46, .40, -.27], [.33, .49, .037]);
  m.gold('ring', [.61, .43, -.11], [.60, .60, .54], [0, .33, 0]);
  for (const angle of [0, Math.PI / 3, Math.PI * 2 / 3]) {
    m.gold('box', [.61, .43, -.108], [.043, .53, .036], [0, .33, angle]);
  }
}

function fate(m: BoardModel, variant: number) {
  court(m, 1.46, .93);
  m.add('door', violet, [0, .15, -.11], [.76, .80, .088]);
  archway(m, 0, .14, -.02, .99, .45, .15);
  m.light('ring', '#d8b3ff', [0, .57, .102], [.57, .57, .5]);
  m.gold('ring', [0, .57, .117], [.38, .38, .38], [0, variant * .24, 0]);
  for (let i = 0; i < 6; i++) m.gold('box', [0, .57, .12], [.019, .34, .021], [0, 0, i * Math.PI / 6 + variant * .1]);
  m.light('gem', '#fff3bd', [0, .57, .145], [.13, .14, .064]);
  flowerbed(m, -.53, .13, .24, .38, '#bea2ee');
  lantern(m, .55, .13, .22, .45);
}

function treasury(m: BoardModel, variant: number) {
  court(m, 1.54, .95);
  archway(m, 0, .13, -.23, 1.12, .40, .145);
  m.gold('box', [0, .30, .16], [.76, .29, .51]);
  m.box(s.sapphire, 0, .326, .158, .69, .26, .45);
  m.add('dome', s.sapphire, [0, .475, .15], [.70, .246, .46]);
  for (const x of [-.25, .25]) m.gold('arch', [x, .472, .15], [.448, .50, .037], [0, Math.PI / 2, 0]);
  m.gold('box', [0, .446, .16], [.77, .048, .51]);
  m.gold('gem', [0, .405, .415], [.12, .147, .046]);
  for (const x of [-.53, .54]) {
    m.gold('column', [x, .20 + variant * .023, .31], [.21, .10 + variant * .045, .21]);
    m.light('gem', '#d9b4ff', [x, .26 + variant * .042, -.011], [.10, .18, .09]);
  }
}

function tribute(m: BoardModel, noble: boolean) {
  court(m, 1.52, .99);
  civicHall(m, .93, .47, .58, noble ? '#87639c' : ruby, 3);
  m.add('banner', ruby, [0, .48, .35], [.28, .23, .046]);
  crown(m, 0, .49, .38, .75);
  m.gold('column', [.55, .37, .27], [.045, .47, .045]);
  m.gold('box', [.55, .57, .27], [.41, .026, .036], [0, 0, noble ? .10 : -.11]);
  for (const x of [.39, .71]) {
    m.gold('column', [x, .48, .27], [.018, .19, .018]);
    m.gold('plinth', [x, .36, .27], [.19, .047, .16]);
  }
  m.gold('column', [-.50, .21, .35], [.25, .15, .23]);
}

export const cornerLandmarks: Record<number, (model: BoardModel) => void> = {
  0: gateway, 10: dungeon, 20: plaza, 30: sentence,
};

export const specialLandmarks: Record<number, (model: BoardModel) => void> = {
  2: m => treasury(m, 0), 4: m => tribute(m, false), 5: terminal, 7: m => fate(m, 0),
  12: powerworks, 15: harbor, 17: m => treasury(m, 1), 22: m => fate(m, 1),
  25: carriageStation, 28: fountainworks, 33: m => treasury(m, 2),
  35: transit, 36: m => fate(m, 2), 38: m => tribute(m, true),
};
