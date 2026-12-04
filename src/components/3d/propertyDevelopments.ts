import type { District } from '../../data/boardData';
import type { ArcadeLevel } from '../../types/game';
import { districtResidences } from './districtResidences';
import { banner, basin, blossom, entry, flag, garden, gardenGlass, lakeGlass, lanternTower, mass, opening, pinnacle,
  post, roof, sides, windows, type Block } from './propertyDevelopmentDetails';
import { DevelopmentModel } from './propertyDevelopmentKit';
import { royalStone as s } from './royalBoardKit';

export const unassignedDevelopmentColor = '#e9c36d';
export const developmentLevels = [0, 1, 2, 3] as const;
export const classicStages = [1, 2, 3, 4, 5] as const;

const arcadeModels = new Map<string, DevelopmentModel>();

const plotGardens: Record<District, (m: DevelopmentModel) => void> = {
  brown: m => {
    for (const z of [-.193, -.107, -.021]) m.box(s.wood, .333, .120, z, .347, .031, .057);
    garden(m, .356, .104, .148, .267, '#f2bd7d');
  },
  light_blue: m => {
    basin(m, .346, .104, -.092, .374, .19);
    garden(m, .36, .104, .166, .28, s.foam);
  },
  pink: m => {
    blossom(m, .403, .104, -.133, .217);
    garden(m, .339, .104, .141, .29, s.petal);
  },
  orange: m => {
    for (const x of [.244, .374, .487]) m.box(s.wood, x, .150, -.144, .098, .094, .102);
    garden(m, .34, .104, .141, .27, '#f6b069');
  },
  red: m => {
    m.box(s.limestone, .357, .147, -.154, .412, .084, .079);
    for (const x of [.198, .304, .411, .517]) m.box(s.ivory, x, .207, -.153, .063, .055, .080);
    garden(m, .356, .104, .141, .276, '#c78f91');
  },
  yellow: m => {
    m.gild('plinth', [.348, .145, -.107], [.30, .070, .23]);
    pinnacle(m, .348, .241, -.107, .092);
    garden(m, .353, .104, .141, .26, s.glint);
  },
  green: m => {
    garden(m, .338, .104, -.167, .326, '#cbb2f1');
    basin(m, .351, .104, .133, .33, .17);
  },
  dark_blue: m => {
    basin(m, .353, .104, -.058, .367, .254);
    m.gild('drum', [.353, .188, -.058], [.042, .087, .042]);
    m.add('diamond', s.foam, [.353, .261, -.058], [.069, .091, .065]);
    garden(m, .352, .104, .173, .266);
  },
};

export function arcadeDevelopment(district: District, level: ArcadeLevel) {
  const key = `${district}-${level}`;
  const cached = arcadeModels.get(key);
  if (cached) return cached;

  const model = new DevelopmentModel();
  model.add('plinth', s.limestone, [0, .040, 0], [1.46, .080, .74]);
  model.add('plinth', null, [0, .075, 0], [1.428, .036, .713]);
  model.gild('plinth', [0, .092, 0], [1.397, .017, .69]);
  model.add('plinth', level ? s.marble : '#85a05b', [0, .098, 0], [1.30, .014, .61]);
  if (level) districtResidences[district](model, level);
  else {
    for (const z of [-.17, -.038, .094, .226]) model.box(s.marble, .03, .111, z, .21, .016, .091);
    plotGardens[district](model);
    for (const side of sides) model.gild('box', [side * .42, .132, -.258], [.35, .030, .025]);
  }
  flag(model, -.543, .104, .177, level ? .427 : .365);
  arcadeModels.set(key, model);
  return model;
}

type ClassicKind = 'cottage' | 'hotel';
type Roof = Parameters<typeof roof>[2];
type ClassicStyle = {
  roof: Roof;
  width: number;
  height: number;
  rise: number;
  annex: (m: DevelopmentModel, hotel: boolean) => void;
};
const sandstone = '#dfad7b';
const roofCap = '#23468e';

// Classic houses still fit side by side at the original four house centers.
// Each district gets its own cottage silhouette and a compact hotel façade.
const classicStyles: Record<District, ClassicStyle> = {
  brown: { roof: 'gable', width: .223, height: .209, rise: .182, annex(m, hotel) {
    const face = hotel ? .149 : .099;
    const x = hotel ? .183 : .075;
    const y = hotel ? .372 : .213;
    m.box(s.wood, x, y + .085, -.058, .043, .17, .048);
    m.gild('box', [x, y + .170, -.058], [.053, .020, .060]);
    const beam = hotel ? .161 : .074;
    for (const side of sides) m.add('box', s.wood, [side * x, y + .038, face], [.022, beam, .020], [0, 0, side * .48]);
  } },
  light_blue: { roof: 'butterfly', width: .249, height: .238, rise: .165, annex(m, hotel) {
    const scale = hotel ? 2 : 1;
    basin(m, .023, .007, .123 * scale, .163 * scale, .066);
    opening(m, .048 * scale, .111 * scale, .087 * scale, .085 * scale, .066 * scale, 'box', lakeGlass, false);
  } },
  pink: { roof: 'swept', width: .222, height: .200, rise: .213, annex(m, hotel) {
    const scale = hotel ? 2.1 : 1;
    m.add('swept', s.lapis, [0, .171 * scale, .107 * scale], [.171 * scale, .075 * scale, .065]);
    for (const side of sides) garden(m, side * .092 * scale, .01, .099 * scale, .07 * scale, s.petal);
  } },
  orange: { roof: 'mansard', width: .243, height: .224, rise: .155, annex(m, hotel) {
    const scale = hotel ? 1.95 : 1;
    const z = .070 * scale;
    m.box(sandstone, -.103 * scale, .154 * scale, z, .073 * scale, .26 * scale, .13);
    m.add('gable', s.sapphire, [-.103 * scale, .28 * scale, z], [.100 * scale, .068 * scale, .143]);
    m.box(null, -.103 * scale, .157 * scale, z + .069, .049 * scale, .063 * scale, .012);
  } },
  red: { roof: 'hip', width: .211, height: .242, rise: .174, annex(m, hotel) {
    const scale = hotel ? 2 : 1;
    m.box(s.limestone, .091 * scale, .131 * scale, .075 * scale, .087 * scale, .247 * scale, .101);
    m.box(roofCap, .091 * scale, .244 * scale, .075 * scale, .101 * scale, .036, .114);
    for (const index of [-1, 0, 1]) m.box(s.ivory, (.091 + index * .025) * scale, .267 * scale, .075 * scale + .045,
      .018 * scale, .04, .023);
  } },
  yellow: { roof: 'hip', width: .234, height: .223, rise: .158, annex(m, hotel) {
    const scale = hotel ? 1.85 : 1;
    for (const side of sides) post(m, side * .079 * scale, .011, .116 * scale, .174 * scale, .026 * scale);
    m.add('gable', s.ivory, [0, .181 * scale, .103 * scale], [.219 * scale, .070 * scale, .060]);
    pinnacle(m, 0, .222 * scale, .139 * scale, .040 * scale);
  } },
  green: { roof: 'barrel', width: .212, height: .235, rise: .177, annex(m, hotel) {
    const scale = hotel ? 2.1 : 1;
    const x = -.087 * scale;
    m.add('barrel', s.lapis, [x, .177 * scale, .012], [.128 * scale, .103 * scale, .17 * scale]);
    opening(m, x, .043, .091 * scale, .094 * scale, .188 * scale, 'arch', gardenGlass, false);
    garden(m, x, .012, .107 * scale, .109 * scale, '#ab9ad1');
  } },
  dark_blue: { roof: 'mansard', width: .251, height: .219, rise: .211, annex(m, hotel) {
    const scale = hotel ? 1.85 : 1;
    for (const side of sides) {
      m.add('drum', s.marble, [side * .098 * scale, .157 * scale, .062 * scale], [.091 * scale, .273 * scale, .100 * scale]);
      m.add('dome', s.sapphire, [side * .098 * scale, .294 * scale, .062 * scale], [.096 * scale, .068 * scale, .104 * scale]);
      pinnacle(m, side * .098 * scale, .371 * scale, .062 * scale, .026 * scale);
    }
  } },
};

const classicModels = new Map<string, DevelopmentModel>();

export function classicDevelopment(district: District, kind: ClassicKind) {
  const key = `${district}-${kind}`;
  const cached = classicModels.get(key);
  if (cached) return cached;

  const model = new DevelopmentModel();
  const style = classicStyles[district];
  const hotel = kind === 'hotel';
  const b: Block = { x: 0, y: .026, z: hotel ? -.033 : -.014, w: hotel ? style.width * 2.15 : style.width,
    h: hotel ? .429 : style.height, d: hotel ? .36 : .175 };
  const face = b.z + b.d / 2;
  model.box(s.limestone, 0, .015, 0, hotel ? .62 : .309, .030, hotel ? .51 : .307);
  model.box(null, 0, .025, hotel ? .24 : .146, hotel ? .583 : .274, .023, .019);
  mass(model, b);
  roof(model, b, style.roof, hotel ? .172 : style.rise, hotel ? .046 : .019);
  entry(model, 0, b.y, face + .005, hotel ? .181 : .067, hotel ? .246 : .137);
  if (hotel) {
    windows(model, b, [-.167, .167], .070, .118);
    banner(model, 0, .360, face + .030, .120, .145);
    const x = district === 'orange' ? .169 : -.13;
    lanternTower(model, x, .472, -.104, .161, .134, .128);
  } else banner(model, 0, b.y + b.h - .023, face + .018, .061, .081);
  style.annex(model, hotel);
  classicModels.set(key, model);
  return model;
}

export function classicBuildingPositions(houses: number, depth: number): [number, number, number][] {
  const z = -depth / 2 + .34;
  if (houses === 5) return [[0, .19, z]];
  const spacing = .38;
  const first = -((houses - 1) * spacing) / 2;
  return Array.from({ length: houses }, (_, index) => [first + index * spacing, .13, z]);
}
