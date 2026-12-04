import { DevelopmentModel, type DevelopmentShape } from './propertyDevelopmentKit';
import { royalStone as s } from './royalBoardKit';

export const roofShadow = '#17357b';
export const honeyGlass = '#ffd384';
export const lakeGlass = '#6fc5dc';
export const gardenGlass = '#75bbab';
export const darkDoor = '#3f2a3b';
export const sides = [-1, 1] as const;

export type Block = { x: number; y: number; z: number; w: number; h: number; d: number };
type Roof = Extract<DevelopmentShape, 'gable' | 'swept' | 'butterfly' | 'barrel' | 'hip' | 'mansard'>;
type Opening = Extract<DevelopmentShape, 'box' | 'arch' | 'pointed'>;

export function mass(m: DevelopmentModel, b: Block, color: string = s.ivory) {
  m.box(color, b.x, b.y + b.h / 2, b.z, b.w, b.h, b.d);
  m.box(s.limestone, b.x, b.y + .025, b.z, b.w + .018, .050, b.d + .015);
}

export function roof(m: DevelopmentModel, b: Block, shape: Roof, rise: number, overhang = .042) {
  const top = b.y + b.h;
  m.box(roofShadow, b.x, top - .01, b.z, b.w + overhang * 1.7, .045, b.d + overhang);
  m.gild('box', [b.x, top + .012, b.z], [b.w + overhang * 1.9, .024, b.d + overhang * 1.15]);
  m.add(shape, s.sapphire, [b.x, top + .022, b.z], [b.w + overhang * 2, rise, b.d + overhang * 1.2]);
  if (shape === 'butterfly') {
    m.add('butterflyAttic', s.ivory, [b.x, top + .020, b.z], [b.w, rise * .88, b.d]);
    for (const side of sides) m.box(lakeGlass, b.x + side * b.w * .35, top + .044, b.z + b.d / 2 + .003,
      b.w * .17, .032, .009);
  }
}

export function pinnacle(m: DevelopmentModel, x: number, y: number, z: number, size = .062) {
  m.gild('diamond', [x, y, z], [size, size * 1.7, size]);
}

export function post(m: DevelopmentModel, x: number, y: number, z: number, height: number, width = .040) {
  m.add('drum', s.ivory, [x, y + height / 2, z], [width, height, width]);
  m.box(s.limestone, x, y + .014, z, width * 1.43, .028, width * 1.43);
  m.gild('box', [x, y + height - .012, z], [width * 1.5, .025, width * 1.5]);
}

export function opening(m: DevelopmentModel, x: number, y: number, z: number, w: number, h: number,
  shape: Opening = 'arch', glass: string = honeyGlass, mullions = true) {
  const offset = shape === 'box' ? h / 2 : 0;
  m.gild(shape, [x, y + offset, z], [w + .030, h + .021, .020]);
  m.add(shape, glass, [x, y + offset + .010, z + .011], [w, h - .004, .014], [0, 0, 0], 'glass');
  if (mullions) {
    m.box(darkDoor, x, y + h * .47, z + .021, .011, h * .86, .010);
    m.box(darkDoor, x, y + h * .47, z + .021, w, .011, .010);
  }
}

export function windows(m: DevelopmentModel, b: Block, offsets: number[], floor: number, height = .14,
  glazing: string = honeyGlass, shape: Opening = 'arch') {
  for (const x of offsets) opening(m, b.x + x, b.y + floor, b.z + b.d / 2 + .009, .085, height, shape, glazing);
}

export function sideWindows(m: DevelopmentModel, b: Block, floors: number[], glazing = honeyGlass) {
  const panel = new DevelopmentModel();
  for (const floor of floors) opening(panel, 0, floor, .009, .087, .105, 'arch', glazing, false);
  for (const side of sides) m.place(panel, [b.x + side * b.w / 2, b.y, b.z], side * Math.PI / 2);
}

export function entry(m: DevelopmentModel, x: number, y: number, z: number, width: number, height: number,
  shape: Opening = 'arch') {
  m.add(shape, s.limestone, [x, y, z], [width + .067, height + .045, .038]);
  m.gild(shape, [x, y + .009, z + .020], [width + .032, height + .017, .013]);
  m.add(shape, darkDoor, [x, y + .019, z + .029], [width, height - .016, .013]);
  m.box(null, x, y + height * .42, z + .039, width * .69, height * .46, .008);
  m.box(s.gold, x, y + height * .43, z + .047, .015, height * .48, .009);
  m.add('diamond', s.glint, [x, y + height * .80, z + .040], [width * .27, height * .24, .018]);
  for (const side of sides) m.add('box', honeyGlass, [x + side * (width / 2 + .049), y + height * .63, z + .036],
    [.027, .047, .033], [0, 0, 0], 'glass');
}

export function stairs(m: DevelopmentModel, x: number, ground: number, front: number, w: number, depth: number, rise: number) {
  for (let step = 1; step <= 3; step++) {
    const height = rise * step / 3;
    const length = depth * (4 - step) / 3;
    m.box(step === 3 ? s.ivory : s.limestone, x, ground + height / 2, front + length / 2, w, height, length);
    m.box(null, x, ground + height + .002, front + length / 2, w * .41, .004, length + .001);
  }
}

export function balcony(m: DevelopmentModel, x: number, y: number, z: number, w: number, depth: number, height = .085) {
  m.box(s.limestone, x, y, z + depth / 2, w, .037, depth);
  m.gild('box', [x, y + height, z + depth], [w, .019, .028]);
  m.box(null, x, y + .032, z + depth, w, .020, .026);
  for (const spacing of [-.46, -.23, 0, .23, .46]) m.box(s.ivory, x + w * spacing, y + height / 2, z + depth, .020, height, .022);
  for (const side of sides) m.gild('box', [x + side * (w / 2 - .012), y + height, z + depth / 2], [.022, .018, depth]);
}

export function banner(m: DevelopmentModel, x: number, y: number, z: number, width: number, height: number) {
  m.gild('box', [x, y + height / 2, z], [width * 1.26, .019, .031]);
  m.gild('banner', [x, y, z], [width, height, .019]);
  m.add('banner', null, [x, y + .003, z + .013], [width * .84, height * .88, .011]);
  m.gild('diamond', [x, y + height * .062, z + .023], [width * .37, height * .29, .013]);
}

export function flag(m: DevelopmentModel, x: number, y: number, z: number, height: number) {
  m.gild('drum', [x, y + height * .5, z], [.028, height, .028]);
  m.gild('drum', [x, y + .012, z], [.078, .025, .075]);
  pinnacle(m, x, y + height + .016, z, .043);
  banner(m, x + height * .17, y + height * .71, z + .004, height * .31, height * .43);
}

export function garden(m: DevelopmentModel, x: number, y: number, z: number, w: number, flowers: string = s.glint) {
  m.box(s.limestone, x, y + .020, z, w, .040, .107);
  m.add('shrub', s.leaf, [x, y + .058, z], [w * 1.08, .10, .103]);
  for (const i of [-1, 0, 1]) m.add('shrub', flowers, [x + i * w * .28, y + .098, z + .010], [.044, .047, .046]);
}

export function blossom(m: DevelopmentModel, x: number, y: number, z: number, size: number) {
  m.add('drum', s.wood, [x, y + size * .38, z], [.029, size * .76, .029], [0, 0, -.16]);
  m.add('shrub', s.bud, [x + .010, y + size * .81, z], [size * .84, size * .71, size * .66]);
  for (const side of sides) m.add('shrub', s.petal, [x + side * size * .25, y + size * (1 + .15 * side), z + .030],
    [size * .50, size * .42, size * .46]);
}

export function basin(m: DevelopmentModel, x: number, y: number, z: number, w: number, d: number) {
  m.add('plinth', s.limestone, [x, y + .020, z], [w, .040, d]);
  m.add('plinth', s.water, [x, y + .042, z], [w * .87, .014, d * .78], [0, 0, 0], 'glass');
  m.box(s.foam, x + w * .12, y + .051, z, w * .31, .004, .010);
}

export function lanternTower(m: DevelopmentModel, x: number, y: number, z: number, width: number, height: number,
  domeHeight: number, glazing: string = honeyGlass) {
  m.add('drum', s.ivory, [x, y + height / 2, z], [width, height, width]);
  const band = new DevelopmentModel();
  opening(band, 0, height * .17, .006, width * .31, height * .69, 'arch', glazing, false);
  for (const angle of [-Math.PI / 2, -Math.PI / 4, 0, Math.PI / 4, Math.PI / 2]) {
    const offset = width * .462;
    m.place(band, [x + Math.sin(angle) * offset, y, z + Math.cos(angle) * offset], angle);
  }
  m.gild('drum', [x, y + height, z], [width * 1.09, .035, width * 1.09]);
  m.add('dome', s.sapphire, [x, y + height + .014, z], [width * 1.05, domeHeight, width * 1.05]);
  if (width >= .24) m.gild('domeRibs', [x, y + height + .014, z], [width * 1.05, domeHeight, width * 1.05]);
  pinnacle(m, x, y + height + domeHeight + .027, z, width * .21);
}
