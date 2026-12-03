import { BoardModel, royalStone as s } from './royalBoardKit';

export function column(m: BoardModel, x: number, y: number, z: number, height: number, width = .13, stone: string = s.ivory) {
  m.box(s.limestone, x, y + .028, z, width * 1.5, .056, width * 1.5);
  m.add('column', stone, [x, y + height / 2, z], [width, height, width]);
  m.box(s.limestone, x, y + height - .028, z, width * 1.35, .056, width * 1.35);
  m.gold('box', [x, y + height, z], [width * 1.55, .035, width * 1.55]);
}

export function finial(m: BoardModel, x: number, y: number, z: number, size = .105) {
  m.gold('gem', [x, y, z], [size, size * 1.6, size]);
}

export function flag(m: BoardModel, x: number, y: number, z: number, color: string = s.sapphire, scale = 1) {
  m.gold('column', [x, y + .35 * scale, z], [.04 * scale, .7 * scale, .04 * scale]);
  m.gold('box', [x, y + .59 * scale, z], [.40 * scale, .025 * scale, .035 * scale]);
  m.gold('banner', [x, y + .36 * scale, z], [.32 * scale, .44 * scale, .026]);
  m.add('banner', color, [x, y + .372 * scale, z + .015], [.272 * scale, .39 * scale, .015]);
  crown(m, x, y + .39 * scale, z + .026, .63 * scale);
  finial(m, x, y + .73 * scale, z, .07 * scale);
}

export function crown(m: BoardModel, x: number, y: number, z: number, scale = 1) {
  m.gold('box', [x, y - .053 * scale, z], [.25 * scale, .031 * scale, .022]);
  for (const i of [-1, 0, 1]) {
    m.gold('gem', [x + i * .082 * scale, y + .005 * scale, z], [.074 * scale, (i ? .09 : .132) * scale, .04],
      [0, 0, -i * .23]);
  }
}

export function lancet(m: BoardModel, x: number, y: number, z: number, w: number, h: number, color: string = s.glass) {
  m.gold('door', [x, y, z], [w + .026, h + .019, .028]);
  if (color === s.lamp) m.light('door', color, [x, y + .01, z + .015], [w, h, .017]);
  else m.add('door', color, [x, y + .01, z + .015], [w, h, .017]);
  m.gold('box', [x, y + h * .39, z + .029], [w, .014, .012]);
  m.gold('box', [x, y + h * .49, z + .028], [.011, h * .89, .012]);
}

export function archway(m: BoardModel, x: number, y: number, z: number, width: number, height: number, depth: number) {
  const jamb = width * .13;
  for (const side of [-1, 1]) column(m, x + side * (width - jamb) / 2, y, z, height, jamb);
  m.add('arch', s.limestone, [x, y + height, z], [width, width, depth]);
  m.gold('arch', [x, y + height + .021, z + depth / 2], [width * .88, width * .91, .043]);
  finial(m, x, y + height + width * .5, z + depth * .5, width * .105);
}

export function turret(m: BoardModel, x: number, y: number, z: number, r: number, height: number, roof: string = s.sapphire) {
  const diameter = 2 * r;
  m.add('column', s.limestone, [x, y + .054, z], [diameter * 1.18, .108, diameter * 1.18]);
  m.add('column', s.ivory, [x, y + height / 2, z], [diameter, height, diameter]);
  lancet(m, x, y + height * .31, z + r * .93, r * .55, height * .37, s.lamp);
  m.add('column', s.shade, [x, y + height - .022, z], [diameter * 1.13, .07, diameter * 1.13]);
  m.gold('column', [x, y + height + .025, z], [diameter * 1.18, .047, diameter * 1.18]);
  m.add('spire', roof, [x, y + height + r * .72, z], [diameter * 1.12, r * 1.55, diameter * 1.12]);
  finial(m, x, y + height + r * 1.53, z, Math.min(.10, r * .62));
}

export function pavilion(m: BoardModel, x: number, y: number, z: number, diameter: number, height: number, roof: string = s.sapphire) {
  m.add('plinth', s.limestone, [x, y + .055, z], [diameter * 1.18, .11, diameter * 1.18]);
  for (const angle of [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4]) {
    column(m, x + Math.cos(angle) * diameter * .39, y + .10, z + Math.sin(angle) * diameter * .39,
      height, diameter * .105);
  }
  const top = y + height + .1;
  m.gold('column', [x, top + .03, z], [diameter, .064, diameter]);
  m.add('dome', roof, [x, top + .06, z], [diameter * .95, diameter * .46, diameter * .95]);
  for (const angle of [0, Math.PI / 2]) {
    m.gold('arch', [x, top + .064, z], [diameter * .957, diameter * .97, .019], [0, angle, 0]);
  }
  finial(m, x, top + diameter * .46 + .09, z, diameter * .11);
}

export function pond(m: BoardModel, x: number, y: number, z: number, width: number, depth: number) {
  m.add('plinth', s.limestone, [x, y + .047, z], [width, .094, depth]);
  m.gold('plinth', [x, y + .096, z], [width * .96, .029, depth * .96]);
  m.light('plinth', s.water, [x, y + .113, z], [width * .87, .016, depth * .87]);
  for (const side of [-1, 1]) {
    m.light('box', s.foam, [x + side * width * .18, y + .126, z - side * depth * .06], [width * .22, .008, .013]);
  }
}

export function fountain(m: BoardModel, x: number, y: number, z: number, diameter: number, height: number) {
  pond(m, x, y, z, diameter, diameter * .8);
  m.add('column', s.ivory, [x, y + height * .49, z], [diameter * .18, height, diameter * .18]);
  for (const [tier, size] of [[.57, .57], [.90, .34]]) {
    m.add('plinth', s.ivory, [x, y + height * tier, z], [diameter * size, .075, diameter * size]);
    m.light('plinth', '#63cde9', [x, y + height * tier + .045, z], [diameter * size * .83, .021, diameter * size * .83]);
    for (const side of [-1, 1]) {
      m.light('box', s.water, [x + side * diameter * size * .38, y + height * (tier - .13), z],
        [.019, height * .33, .020], [0, 0, side * .19]);
    }
  }
  m.light('gem', s.foam, [x, y + height * 1.11, z], [.076, .13, .076]);
}

export function topiary(m: BoardModel, x: number, y: number, z: number, scale = 1, bloom = false) {
  m.add('plinth', s.limestone, [x, y + .036 * scale, z], [.33 * scale, .072 * scale, .33 * scale]);
  m.add('column', s.wood, [x, y + .20 * scale, z], [.06 * scale, .33 * scale, .06 * scale]);
  if (bloom) {
    m.add('leaf', s.bud, [x, y + .45 * scale, z], [.46 * scale, .32 * scale, .37 * scale]);
    for (const side of [-1, 1]) {
      m.add('leaf', s.petal, [x + side * .13 * scale, y + (.47 + side * .045) * scale, z + .06 * scale],
        [.29 * scale, .22 * scale, .31 * scale]);
    }
  } else {
    m.add('spire', s.leaf, [x, y + .32 * scale, z], [.33 * scale, .48 * scale, .33 * scale]);
    m.add('spire', s.moss, [x, y + .44 * scale, z], [.24 * scale, .40 * scale, .24 * scale]);
  }
}

export function flowerbed(m: BoardModel, x: number, y: number, z: number, width: number, flowers: string = s.petal) {
  m.add('plinth', s.limestone, [x, y + .043, z], [width, .086, .28]);
  m.add('leaf', s.leaf, [x, y + .099, z], [width * .96, .17, .27]);
  for (const i of [-1, 0, 1]) {
    m.add('leaf', flowers, [x + i * width * .27, y + .154, z + Math.abs(i) * .032], [.13, .097, .11]);
  }
}

export function lantern(m: BoardModel, x: number, y: number, z: number, height = .47) {
  m.gold('column', [x, y + height * .44, z], [.04, height * .88, .04]);
  m.gold('plinth', [x, y + height * .79, z], [.15, .035, .15]);
  m.light('column', s.lamp, [x, y + height * .89, z], [.10, .09, .10]);
  m.gold('spire', [x, y + height + .025, z], [.16, .10, .16]);
}

export function stair(m: BoardModel, x: number, y: number, z: number, width: number, depth: number, rise = .17) {
  for (const i of [1, 2, 3]) {
    const height = rise * i / 3;
    m.box(i === 3 ? s.ivory : s.limestone, x, y + height / 2, z - i * depth / 6, width, height, depth * (4 - i) / 3);
  }
}

export function carriage(m: BoardModel, x: number, y: number, z: number, scale: number) {
  m.gold('plinth', [x, y + .205 * scale, z], [.79 * scale, .17 * scale, .40 * scale]);
  m.box(s.sapphire, x, y + .35 * scale, z, .60 * scale, .22 * scale, .34 * scale);
  m.add('dome', s.lapis, [x, y + .46 * scale, z], [.66 * scale, .19 * scale, .41 * scale]);
  m.gold('box', [x, y + .45 * scale, z], [.67 * scale, .025, .38 * scale]);
  m.light('box', s.lamp, [x, y + .35 * scale, z + .175 * scale], [.24 * scale, .115 * scale, .012]);
  for (const side of [-1, 1]) for (const axle of [-1, 1]) {
    m.gold('ring', [x + axle * .25 * scale, y + .13 * scale, z + side * .22 * scale], [.26 * scale, .26 * scale, .19 * scale]);
    m.gold('gem', [x + axle * .25 * scale, y + .13 * scale, z + side * .223 * scale], [.055 * scale, .055 * scale, .055 * scale]);
  }
}
