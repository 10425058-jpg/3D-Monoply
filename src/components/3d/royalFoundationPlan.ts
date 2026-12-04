import { MathUtils } from 'three';

export const foundationSides = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
export const arcadeBays = [-8.94, -5.96, -2.98, 0, 2.98, 5.96, 8.94] as const;

export type Terrace = { y: number; span: number; corner: number; swell: number; lower: boolean };
export const upperTerrace: Terrace = { y: -2.72, span: 11.76, corner: 1.47, swell: 2.40, lower: false };
export const lowerTerrace: Terrace = { y: -4.42, span: 11.37, corner: 1.61, swell: 4.03, lower: true };
export const keelFloor = -8.14;

export function bankProfile(edge: number, lower: boolean) {
  const gallery = MathUtils.smoothstep(-edge, lower ? .14 : .02, lower ? .43 : .33) *
    (1 - MathUtils.smoothstep(-edge, .62, 1));
  const annex = MathUtils.smoothstep(edge, lower ? .07 : .13, lower ? .39 : .47) *
    (1 - MathUtils.smoothstep(edge, lower ? .73 : .66, 1));
  return gallery + annex * (lower ? .68 : .65);
}

export function terraceRim(terrace: Terrace, x: number) {
  const run = terrace.span - terrace.corner;
  if (Math.abs(x) <= run) return terrace.span + terrace.swell * bankProfile(x / run, terrace.lower);
  return run + Math.sqrt(Math.max(0, terrace.corner ** 2 - (Math.abs(x) - run) ** 2));
}

export type Basin = { x: number; y: number; z: number; width: number; depth: number; mouth: number };
type Aqueduct = { x: number; width: number };
type Cascade = { upper: Basin; lower: Basin; inlets: readonly Aqueduct[] };

export const cascades: readonly Cascade[] = [
  {
    inlets: [{ x: arcadeBays[1], width: 1.23 }, { x: arcadeBays[2], width: 1.13 }],
    upper: { x: -4.47, y: upperTerrace.y + .026, z: 12.61, width: 2.63, depth: 1.39, mouth: .55 },
    lower: { x: -4.98, y: lowerTerrace.y + .026, z: 14.36, width: 1.66, depth: .88, mouth: .43 },
  },
  {
    inlets: [{ x: arcadeBays[5], width: 1.04 }],
    upper: { x: 5.97, y: upperTerrace.y + .026, z: 12.20, width: 1.40, depth: 1.04, mouth: .43 },
    lower: { x: 6.37, y: lowerTerrace.y + .026, z: 13.26, width: 1.28, depth: .75, mouth: .34 },
  },
];

export const aqueducts = cascades.flatMap(cascade => cascade.inlets);
export const basins = cascades.flatMap(({ upper, lower }) => [upper, lower]);
export const basinLip = (basin: Basin) => basin.z + basin.depth;

// The beds flank the water and stairs, with room for the crowns of miniature trees.
export const terraceGardens = [
  { x: -8.17, z: 12.20, terrace: upperTerrace, width: .96, depth: .43 },
  { x: -1.48, z: 11.96, terrace: upperTerrace, width: .54, depth: .29 },
  { x: 3.90, z: 11.73, terrace: upperTerrace, width: .80, depth: .34 },
  { x: 8.57, z: 11.98, terrace: upperTerrace, width: .92, depth: .43 },
  { x: -6.92, z: 13.45, terrace: lowerTerrace, width: .81, depth: .54 },
  { x: -3.16, z: 13.16, terrace: lowerTerrace, width: .48, depth: .41 },
  { x: 4.37, z: 13.31, terrace: lowerTerrace, width: .75, depth: .53 },
  { x: 7.58, z: 12.36, terrace: lowerTerrace, width: .57, depth: .43 },
] as const;
